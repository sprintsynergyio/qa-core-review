// Ruby: what one example, hook or helper method checks and does (SPEC.md Sections 8.1 and 9.4).
// Assertions (RSpec expectations, Capybara matchers and assertions, helpers), waits, selectors,
// rspec-mocks, resources, HTTP calls and rescue blocks.
import { clipText } from '../../model/build.js';
import type { AssertionKind, NAssertion, NDataOp, NExpr, NMock, NResource, NSelector, NTryBlock, NWait } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { callOf, descendants, exprOf, hasAncestor, stringValue, type Call } from './syntax.js';
import {
  ANY_METHOD, ASSERTION_FAILURES, BARE_RESCUE, BE_OPERATORS, CALLS_ORIGINAL, CAPYBARA_ASSERTIONS, CAPYBARA_FAILURES, CAPYBARA_FINDERS,
  CAPYBARA_MATCHERS, COUNT_METHODS, DOUBLES, ENV_CONSTANT, EXPECT_METHODS, HTTP_WRITES, IMPLICIT_SUBJECT, IMPLICIT_WAIT_SETTER, ITERATORS, MATCHERS,
  NEGATED_PREFIXES, NEGATIVE, NETWORK_STUB, POSITIVE, RELEASE_METHODS, REPLIES, RESOURCES, RESPONSE_NAMES, RETHROWS, SELECTOR_TYPES, SELENIUM_FINDERS,
  SIGN_MATCHERS, SLEEP_METHODS, STATUS_READERS, STATUS_SYMBOLS, STOPS, STUB_ROOTS, SUBJECT_REFERENCES, TIME_RELEASE,
} from './vocab.js';

/** What the example group around a body tells about its names. */
export interface BodyContext {
  isHelper(name: string): boolean;
  /** The class under test: the constant of the outermost `describe`. */
  subjectConst: string | null;
  /** `subject(:cart)`, and `let(:cart) { described_class.new }`: names that hold the object under test. */
  subjectNames: ReadonlySet<string>;
  /** `let(:gateway) { instance_double(...) }`: names that hold a double. */
  mockNames: ReadonlySet<string>;
  /** In an after hook, setting ENV gives the old value back. */
  restores: boolean;
  acquiredIn: NResource['acquiredIn'];
}

/** A resource with the name that gives it back: the variable that holds it, `ENV[KEY]`, or `Timecop`. */
export interface Held { resource: NResource; token: string | null }

export interface BodyFacts {
  assertions: NAssertion[];
  expectsException: boolean;
  waits: NWait[];
  selectors: NSelector[];
  tryBlocks: NTryBlock[];
  mocks: NMock[];
  held: Held[];
  releases: string[];
  data: NDataOp[];
}

const has = (list: readonly string[], name: string | null | undefined): boolean => name != null && list.includes(name);
/** A table entry, never a property of Object such as `constructor`. */
export const own = <T>(table: Readonly<Record<string, T>>, key: string): T | undefined => (Object.hasOwn(table, key) ? table[key] : undefined);
const CONTAINERS = ['body_statement', 'block_body', 'then', 'else', 'begin', 'ensure', 'do', 'parenthesized_statements', 'program'];
const BRANCHES = ['if', 'unless', 'while', 'until', 'for', 'case', 'conditional', 'if_modifier', 'unless_modifier', 'while_modifier', 'until_modifier', 'rescue'];
const SHORT_CIRCUIT = ['&&', '||', 'and', 'or'];

/** A statement after which nothing in the same list runs: `return`, `next`, a bare `raise`. */
function isStop(node: SyntaxNode): boolean {
  if (has(STOPS, node.type)) return true;
  const call = callOf(node);
  return call !== null && call.receiver === null && has(STOPS, call.method);
}

/** Inside a condition, a loop, a rescue clause or the block of an iterator: it may run zero times. */
const isGuarded = (node: SyntaxNode, top: SyntaxNode): boolean => hasAncestor(node, top, (at, child) =>
  BRANCHES.includes(at.type)
  || (at.type === 'binary' && SHORT_CIRCUIT.includes(at.childForFieldName('operator')?.text ?? '') && child.id === at.childForFieldName('right')?.id)
  || ((at.type === 'block' || at.type === 'do_block') && has(ITERATORS, callOf(at.parent)?.method)));

const isReachable = (node: SyntaxNode, top: SyntaxNode): boolean => !hasAncestor(node, top, (at, child) =>
  CONTAINERS.includes(at.type) && at.namedChildren.some((sibling) => sibling.endIndex <= child.startIndex && isStop(sibling)));

/** The first call of a chain: `receive(:pay)` in `receive(:pay).with(1).and_return(2)`, with every method name of the chain. */
function chainRoot(node: SyntaxNode): { root: SyntaxNode; names: string[] } {
  const names: string[] = [];
  let root = node;
  for (let call = callOf(root); call?.receiver && ['call', 'identifier'].includes(call.receiver.type); call = callOf(root)) {
    names.push(call.method);
    root = call.receiver;
  }
  const first = callOf(root);
  return { root, names: first ? [first.method, ...names] : names };
}

/** Capybara and Selenium finders, and what they select. Strings only: `items.find { ... }` and `rows.first(2)` are Ruby. */
function selectorOf(call: Call): Omit<NSelector, 'span' | 'text'> | null {
  const [first, second] = call.args;
  if (has(SELENIUM_FINDERS, call.method)) {
    const type = first?.type === 'simple_symbol' ? stringValue(first) : first?.type === 'pair' ? stringValue(first.childForFieldName('key')) : null;
    const value = first?.type === 'pair' ? first.childForFieldName('value') : second;
    return type === null ? null : { api: call.method, strategy: own(SELECTOR_TYPES, type) ?? 'other', value: stringValue(value) };
  }
  if (!has(CAPYBARA_FINDERS, call.method)) return null;
  const typed = first?.type === 'simple_symbol';
  const value = typed ? second : first;
  if (value?.type !== 'string') return null;
  const fallback = call.method.includes('xpath') ? 'xpath' : 'css';
  return { api: call.method, strategy: typed ? own(SELECTOR_TYPES, stringValue(first)!) ?? 'other' : fallback, value: stringValue(value) };
}

export function readBody(body: SyntaxNode, ctx: BodyContext): BodyFacts {
  const facts: BodyFacts = { assertions: [], expectsException: false, waits: [], selectors: [], tryBlocks: [], mocks: [], held: [], releases: [], data: [] };
  const used = new Set<number>();
  const nodes = new Map<NAssertion, SyntaxNode>();
  const locators = new Set<string>();
  const doubles = new Set(ctx.mockNames);
  const tries: SyntaxNode[] = [];
  const subjectKnown = ctx.subjectConst !== null || ctx.subjectNames.size > 0;

  /** True, false or null (not known) for a receiver of a stub or a double: is it the object under test? */
  const isSubject = (node: SyntaxNode | null | undefined): boolean | null => {
    const name = node?.text.split(/[.(]/)[0] ?? '';
    if (ctx.subjectNames.has(name) || has(SUBJECT_REFERENCES, name) || (ctx.subjectConst !== null && node?.text === ctx.subjectConst)) return true;
    return subjectKnown ? false : null;
  };
  const isLocator = (node: SyntaxNode): boolean => {
    const call = callOf(node);
    // A finder gives an element or a list of them. `has_css?`, the matchers and `within` do not.
    const finds = call !== null && call.args.length > 0 && selectorOf(call) !== null && !/\?$|^(have_|assert_|within)/.test(call.method);
    return (node.type === 'identifier' && locators.has(node.text)) || finds
      || (node.type === 'element_reference' && isLocator(node.childForFieldName('object')!));
  };
  const expr = (node: SyntaxNode | null | undefined): NExpr | null => node ? exprOf(node, {
    isLocator: isLocator(node), isMock: doubles.has(node.text), isCount: has(COUNT_METHODS, callOf(node)?.method),
  }) : null;

  const add = (top: SyntaxNode, fields: Partial<NAssertion> & Pick<NAssertion, 'kind' | 'library'>): void => {
    const assertion: NAssertion = {
      span: spanOfNode(top), text: clipText(top.text), actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true,
      awaited: 'not-needed', guarded: isGuarded(top, body), reachable: isReachable(top, body), viaHelper: null, ...fields,
    };
    facts.assertions.push(assertion);
    nodes.set(assertion, top);
    if (fields.kind === 'throws') facts.expectsException = true;
  };

  /** `allow(cart).to receive(:total).and_return(42)`, and `expect(...).to receive` which also checks the call. */
  const addStub = (target: SyntaxNode | undefined, chain: { root: SyntaxNode; names: string[] }, at: SyntaxNode): void => {
    const root = callOf(chain.root);
    if (!target || !root) return;
    const names = root.method === 'receive_messages' ? root.args.filter((arg) => arg.type === 'pair').map((pair) => stringValue(pair.childForFieldName('key')))
      : [stringValue(root.args[0])];
    for (const name of names.filter((entry): entry is string => entry !== null)) {
      facts.mocks.push({
        span: spanOfNode(at), text: clipText(at.text), kind: 'function', target: `${target.text}.${name}`, targetsSubject: isSubject(target),
        passthrough: chain.names.some((entry) => has(CALLS_ORIGINAL, entry)),
        stubbedReturn: root.method === 'receive_messages' || root.block !== null || chain.names.some((entry) => has(REPLIES, entry)), fulfillsAllNetwork: false,
      });
    }
  };

  /** `.to matcher`: the kind, the expected value and the operator of the check. */
  const expectation = (top: SyntaxNode, actual: NExpr | null, matcher: SyntaxNode | undefined, negated: boolean): void => {
    if (!matcher) return add(top, { kind: 'other', library: 'rspec', actual, negated });
    let operator: NAssertion['operator'];
    let expected: SyntaxNode | null = null;
    let name: string;
    if (matcher.type === 'binary') {
      const op = matcher.childForFieldName('operator')?.text ?? '';
      name = matcher.childForFieldName('left')?.text ?? '';
      expected = matcher.childForFieldName('right');
      if (op !== '==' && has(BE_OPERATORS, op)) operator = op as NAssertion['operator'];
    } else {
      const chain = chainRoot(matcher);
      const root = callOf(chain.root);
      name = root?.method ?? matcher.text;
      // `have_selector(:css, '.item')`: the selector type is not the expected value.
      expected = name === 'be_within' ? null : root?.args.find((arg) => arg.type !== 'pair' && arg.type !== 'simple_symbol') ?? root?.args.find((arg) => arg.type !== 'pair') ?? null;
      operator = own(SIGN_MATCHERS, name);
    }
    const base = name.replace(NEGATED_PREFIXES[0], 'have_');
    const capybara = has(CAPYBARA_MATCHERS, base);
    let kind: AssertionKind = operator ? 'comparison' : capybara ? 'ui-state' : own(MATCHERS, name) ?? (name.startsWith('be_') ? 'truthiness' : 'other');
    if (name === 'be' && !expected) kind = 'truthiness';
    // `be_visible` on an element asks the page (`visible?`). Only `be_truthy`, `be_nil` and a bare `be` ask whether the object exists.
    if (kind === 'truthiness' && actual?.isLocator && !own(MATCHERS, name) && name !== 'be') kind = 'ui-state';
    const response = actual && /^(\w+)\.(\w+)\(\)$/.exec(actual.normalized);
    let statusCodes: number[] | undefined;
    if (kind === 'status') {
      const code = expected?.type === 'integer' ? Number(expected.text) : own(STATUS_SYMBOLS, stringValue(expected) ?? '');
      statusCodes = code === undefined ? [] : [code];
    } else if (kind === 'equality' && response && has(RESPONSE_NAMES, response[1]) && has(STATUS_READERS, response[2]) && expected?.type === 'integer') {
      kind = 'status';
      statusCodes = [Number(expected.text)];
    }
    add(top, {
      kind, library: capybara ? 'capybara' : kind === 'mock-call' ? 'rspec-mocks' : 'rspec', actual, expected: expr(expected), matcher: name,
      negated: negated !== (base !== name), ...(operator ? { operator } : {}), ...(statusCodes ? { statusCodes } : {}),
    });
  };

  const subject = (node: SyntaxNode): NExpr => ({ ...exprOf(node), text: 'subject', normalized: 'subject()', kind: 'identifier' });

  for (const node of descendants(body)) {
    if (used.has(node.id)) continue;
    // `x.should == 1`, `total.should be > 0`: an operator on `should`.
    if (node.type === 'binary') {
      const left = callOf(node.childForFieldName('left'));
      if (left?.receiver && (has(POSITIVE, left.method) || has(NEGATIVE, left.method)) && left.method.startsWith('should') && left.args.length === 0) {
        used.add(left.node.id);
        const op = node.childForFieldName('operator')?.text ?? '';
        add(node, {
          kind: op === '==' ? 'equality' : has(BE_OPERATORS, op) ? 'comparison' : 'other', library: 'rspec', actual: expr(left.receiver),
          expected: expr(node.childForFieldName('right')), matcher: op, negated: has(NEGATIVE, left.method), ...(has(BE_OPERATORS, op) && op !== '==' ? { operator: op as NAssertion['operator'] } : {}),
        });
      }
      continue;
    }
    if (node.type === 'assignment') {
      const left = node.childForFieldName('left');
      const right = node.childForFieldName('right');
      const target = callOf(left);
      if (target?.method === IMPLICIT_WAIT_SETTER && right) {
        facts.waits.push({ span: spanOfNode(node), text: clipText(node.text), kind: 'implicit-wait-config', ms: ['integer', 'float'].includes(right.type) ? Number(right.text) * 1000 : null });
      }
      if (left?.type === 'element_reference' && left.childForFieldName('object')?.text === ENV_CONSTANT) {
        const token = `${ENV_CONSTANT}[${stringValue(left.namedChildren[1]) ?? left.namedChildren[1]?.text}]`;
        if (ctx.restores || facts.held.some((held) => held.token === token)) facts.releases.push(token);
        else facts.held.push({ token, resource: { span: spanOfNode(node), text: clipText(node.text), kind: 'env', acquiredIn: ctx.acquiredIn, released: false, autoManaged: false } });
      }
      if (left && right && (isLocator(right) || doubles.has(right.text) || own(DOUBLES, callOf(right)?.method ?? ''))) (isLocator(right) ? locators : doubles).add(left.text);
      continue;
    }
    if (node.type === 'rescue_modifier' || (['begin', 'body_statement'].includes(node.type) && node.namedChildren.some((child) => child.type === 'rescue'))) tries.push(node);
    if (node.type === 'identifier' && has(SLEEP_METHODS, node.text) && node.parent?.type !== 'call') {
      // `sleep` with no argument sleeps for ever.
      facts.waits.push({ span: spanOfNode(node), text: node.text, kind: 'fixed-sleep', ms: null });
      continue;
    }
    if (node.type === 'identifier' && has(IMPLICIT_SUBJECT, node.text) && node.parent?.type !== 'call') {
      // `is_expected` on its own: nothing finishes it. A bare `should` with no matcher does the same.
      add(node, { kind: 'other', library: 'rspec', actual: subject(node), complete: false });
      continue;
    }
    if (node.type === 'element_reference') {
      // `all('.item')[3]`, `find_elements(css: '.item')[2]`: a pick by position.
      const list = callOf(node.childForFieldName('object'));
      const index = node.namedChildren[1];
      const found = list && list.method !== 'find' ? selectorOf(list) : null;
      if (found && index?.type === 'integer') {
        used.add(list!.node.id);
        facts.selectors.push({ ...found, span: spanOfNode(node), text: clipText(node.text), positional: { kind: 'nth', index: Number(index.text), baseStrategy: found.strategy } });
      }
      continue;
    }
    const call = callOf(node);
    if (!call || node.type !== 'call') continue;
    const { receiver, method, args } = call;
    const recv = callOf(receiver);

    if ((has(POSITIVE, method) || has(NEGATIVE, method)) && !method.startsWith('should') && recv) {
      const chain = args[0] ? chainRoot(args[0]) : null;
      const stubRoot = chain ? callOf(chain.root)?.method : undefined;
      const stub = stubRoot === 'receive' || stubRoot === 'receive_messages' || stubRoot === 'receive_message_chain';
      if (recv.receiver === null && has(STUB_ROOTS, recv.method)) {
        if (stub) addStub(recv.args[0], chain!, node);
        used.add(recv.node.id);
        continue;
      }
      if (recv.receiver === null && has(EXPECT_METHODS, recv.method)) {
        used.add(recv.node.id);
        const actualNode = recv.args[0] ?? recv.block;
        if (stub) addStub(recv.args[0], chain!, node);
        expectation(node, expr(actualNode), args[0], has(NEGATIVE, method));
        continue;
      }
      if (recv.receiver === null && recv.method === 'is_expected') {
        used.add(recv.node.id);
        expectation(node, subject(recv.node), args[0], has(NEGATIVE, method));
        continue;
      }
    }
    if (method === 'should' || method === 'should_not') {
      // `total.should eq(3)`, and `should be_valid` on the subject in a one-liner. With no matcher, nothing is checked.
      const actual = receiver ? expr(receiver) : subject(node);
      if (args[0]) expectation(node, actual, args[0], method === 'should_not');
      else add(node, { kind: 'other', library: 'rspec', actual, complete: false });
      continue;
    }
    if (receiver === null && has(EXPECT_METHODS, method)) {
      add(node, { kind: 'other', library: 'rspec', actual: expr(args[0] ?? call.block), complete: false });
      continue;
    }
    if (CAPYBARA_ASSERTIONS.some((name) => name === method || name.replace('assert_', NEGATED_PREFIXES[1]) === method)) {
      add(node, { kind: 'ui-state', library: 'capybara', actual: receiver ? expr(receiver) : { ...exprOf(node), text: 'page', normalized: 'page', kind: 'identifier', isLocator: false }, expected: expr(args.find((arg) => arg.type !== 'simple_symbol')), matcher: method, negated: method.startsWith(NEGATED_PREFIXES[1]) });
    } else if (receiver === null && has(RETHROWS, method) && ['if_modifier', 'unless_modifier'].includes(node.parent?.type ?? '')) {
      // `raise 'no badge' unless page.has_css?('.badge')`: the condition is the check, so it is not guarded.
      add(node, { kind: 'fail-call', library: 'ruby', guarded: false, actual: expr(node.parent!.childForFieldName('condition')) });
    } else if (ctx.isHelper(method) && !has(EXPECT_METHODS, method)) {
      add(node, { kind: 'other', library: 'helper', viaHelper: method });
    }

    if (has(SLEEP_METHODS, method) && (receiver === null || receiver.text === 'Kernel')) {
      const seconds = args[0] && ['integer', 'float'].includes(args[0].type) ? Number(args[0].text.replace(/_/g, '')) : null;
      facts.waits.push({ span: spanOfNode(node), text: clipText(node.text), kind: 'fixed-sleep', ms: seconds === null ? null : Math.round(seconds * 1000) });
    }
    const selected = selectorOf(call);
    // `first` and `all` are Capybara finders only on the page: `items.first` is Ruby.
    if (selected && (!['first', 'all'].includes(method) || receiver === null || receiver.text === 'page')) {
      const positional = method === 'first' ? { kind: 'first' as const, index: null, baseStrategy: selected.strategy } : undefined;
      facts.selectors.push({ ...selected, span: spanOfNode(node), text: clipText(node.text), ...(positional ? { positional } : {}) });
    }
    const double = receiver === null ? own(DOUBLES, method) : undefined;
    if (double) {
      const target = args[0]?.type === 'string' ? stringValue(args[0]) : args[0] && args[0].type !== 'pair' ? args[0].text : null;
      const constant = args[0] && ['constant', 'scope_resolution'].includes(args[0].type);
      facts.mocks.push({
        span: spanOfNode(node), text: clipText(node.text), kind: double, target: target ?? method,
        targetsSubject: constant && ctx.subjectConst !== null ? args[0]!.text === ctx.subjectConst : null, passthrough: false,
        stubbedReturn: args.some((arg) => arg.type === 'pair' || arg.type === 'hash'), fulfillsAllNetwork: false,
      });
    }
    if (receiver === null && method === NETWORK_STUB) {
      const url = args[1];
      facts.mocks.push({
        span: spanOfNode(node), text: clipText(node.text), kind: 'network', target: url ? stringValue(url) ?? url.text : '*', targetsSubject: false, passthrough: false,
        stubbedReturn: true, fulfillsAllNetwork: stringValue(args[0]) === ANY_METHOD && (!url || /^(\/\.\*\/|%r\{\.\*\})$/.test(url.text)),
      });
    }
    const resource = RESOURCES.find((entry) => `${receiver?.text}.${method}` === entry.call);
    if (resource && !(resource.blockReleases && call.block)) {
      const holder = node.parent?.type === 'assignment' ? node.parent.childForFieldName('left')?.text ?? null : null;
      facts.held.push({
        token: resource.kind === 'fake-timers' ? 'Timecop' : holder,
        resource: { span: spanOfNode(node), text: clipText((node.parent?.type === 'assignment' ? node.parent : node).text), kind: resource.kind, acquiredIn: ctx.acquiredIn, released: false, autoManaged: false },
      });
    }
    if (receiver && has(RELEASE_METHODS, method)) facts.releases.push(receiver.text);
    if (`${receiver?.text}.${method}` === TIME_RELEASE) facts.releases.push('Timecop');
    if (receiver?.text === ENV_CONSTANT && method === 'delete') facts.releases.push(`${ENV_CONSTANT}[${stringValue(args[0])}]`);
    const op = receiver === null ? own(HTTP_WRITES, method) : undefined;
    const path = stringValue(args[0]);
    if (op && path !== null && /^(\/|https?:)/.test(path)) facts.data.push({ span: spanOfNode(node), text: clipText(node.text), op, via: 'http' });
  }

  // A rescue catches a failed RSpec expectation only when it names Exception or the failure class: they are not
  // StandardErrors. A failed Capybara assertion is a StandardError, so a bare `rescue` catches it too.
  for (const node of tries) {
    const modifier = node.type === 'rescue_modifier';
    const clauses = modifier ? [{ caught: [BARE_RESCUE], handler: node.childForFieldName('handler') }]
      : node.namedChildren.filter((child) => child.type === 'rescue').map((clause) => ({
        caught: clause.childForFieldName('exceptions')?.namedChildren.map((name) => name.text) ?? [BARE_RESCUE], handler: clause.childForFieldName('body'),
      }));
    const end = modifier ? node.childForFieldName('body')!.endIndex : node.namedChildren.find((child) => child.type === 'rescue')!.startIndex;
    const inside = facts.assertions.filter((assertion) => {
      const at = nodes.get(assertion)!;
      return at.startIndex >= node.startIndex && at.endIndex <= end;
    });
    // A Capybara matcher inside `expect` fails as an RSpec expectation. Only the `assert_` methods raise Capybara's own StandardError.
    const capybara = inside.some((assertion) => assertion.library === 'capybara' && assertion.matcher?.startsWith('assert_'));
    const within = (handler: SyntaxNode | null, test: (at: SyntaxNode) => boolean): boolean => handler !== null && descendants(handler).some(test);
    const rethrows = (handler: SyntaxNode | null): boolean => within(handler, (at) => at.type === 'retry' || (has(RETHROWS, callOf(at)?.method) && callOf(at)!.receiver === null));
    const asserts = (handler: SyntaxNode | null): boolean => [...nodes.values()].some((at) => handler !== null && at.startIndex >= handler.startIndex && at.endIndex <= handler.endIndex);
    const relevant = clauses.filter(({ caught }) => caught.some((name) => has(ASSERTION_FAILURES, name) || (capybara && has(CAPYBARA_FAILURES, name))));
    facts.tryBlocks.push({
      span: spanOfNode(node.type === 'body_statement' && node.parent ? node.parent : node), kind: 'rescue', assertionsInside: inside.length,
      catches: [...new Set(clauses.flatMap(({ caught }) => caught))], catchesAssertionFailures: relevant.length > 0,
      handlerRethrows: relevant.length > 0 && relevant.every(({ handler }) => rethrows(handler)), handlerFails: false,
      handlerAsserts: relevant.length > 0 && relevant.every(({ handler }) => rethrows(handler) || asserts(handler)),
    });
  }
  return facts;
}
