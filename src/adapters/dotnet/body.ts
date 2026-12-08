// C#: what a test body checks and does (SPEC.md Sections 8.1 and 9.4). The first pass finds the
// assertions of NUnit, xUnit, MSTest, Playwright, FluentAssertions, Shouldly, Moq and NSubstitute
// with their operands, whether each is guarded and reachable, the try blocks around them and the
// skips in the body. The second finds waits, selectors, steps, data operations, mocks and the
// resources a body takes and gives back.
import { clipText } from '../../model/build.js';
import { selectorStrategy } from '../../model/selectors.js';
import type { FrameworkId, NAssertion, NDataOp, NMock, NResource, NSelector, NStep, NTest, NTryBlock, NWait, SelectorStrategy } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { chainOf, declaredValue, includes, isTop, nameOf, own, simpleName, stringValue, toExpr, typeArgument, unwrap, intValue, type Env, type Link } from './syntax.js';
import {
  ACTION_METHODS, ALWAYS_RUN_CALLS, ASSERTION_EXCEPTIONS, ASSERT_CLASSES, ASSERT_METHODS, ASSERT_NAME, BY_METHODS, CALL_BASE, CONDITION_WAITS, CONDITION_WAIT_PREFIX, CONSTRAINTS,
  CONSTRAINT_COUNTS, CONSTRAINT_NOT, EXPECT_CALL, EXPECT_MATCHER, EXPECT_STATUS_MATCHERS, FAIL_METHODS, FIXED_SLEEPS, FIXED_WAIT_METHODS, HTTP_STATUS_CODES, STATUS_READERS, FLUENT_CHECKS, FLUENT_LINKS, FLUENT_NAVIGATION,
  GROUPING_METHODS, HTTP_CLIENT_NAMES, HTTP_METHODS, IMPLICIT_WAIT, MANAGED_OWNERS, MATCH_ALL_PATTERNS, MOCK_FACTORIES, MOQ_OBJECT, MOQ_SETUPS, MOQ_VERIFY, NAVIGATE_METHODS, NEVER,
  NUNIT_BLOCKING_ASYNC, PAGE_NAMES, PAGE_TYPES, PASS_CALLS, POSITIONAL, RECEIVED, RECEIVED_IN_ORDER, RELEASE_METHODS, RESOURCE_CALLS, RESOURCE_TYPES, ROUTE_FULFILL, ROUTE_METHOD,
  SELECTOR_ACTIONS, SELECTOR_CALLS, SELENIUM_BY, SET_ENVIRONMENT, SHOULD, SHOULDLY_CHECKS, SHOULDLY_PREFIX, SKIP_CALLS, SNAPSHOT_CALLS, STATUS_CHECKS, STUB_REPLIES, TERMINATORS,
  THAT_METHOD, THROWS_CONSTRAINT, THROWS_NOTHING, TIME_SPANS, type Check,
} from './vocab.js';

export interface BodyContext {
  env: Env;
  runner: FrameworkId;
  /** The file uses NSubstitute, so `x.Received()` on any object is one of its checks. */
  nsubstitute: boolean;
  isHelper(name: string): boolean;
  /** The class under test, by its simple name. */
  subject: string | null;
  acquiredIn: NResource['acquiredIn'];
  /** An after hook: a write to an environment variable there puts it back. */
  restores: boolean;
  testIdAttributes: readonly string[];
}
/** A resource, and the release tokens that free it: 'var:driver', 'env:API_URL'. */
export interface Held { resource: NResource; tokens: string[] }
export interface BodyFacts {
  assertions: NAssertion[];
  expectsException: boolean;
  tryBlocks: NTryBlock[];
  skip: NTest['skip'];
  waits: NWait[];
  selectors: NSelector[];
  steps: NStep[];
  data: NDataOp[];
  mocks: NMock[];
  held: Held[];
  releases: string[];
}
interface HandlerFacts { rethrows: boolean; fails: boolean; asserts: boolean }
/** `cond`: under an if or a switch. `other`: a loop, `?:`, `&&`, a catch or a callback that may not run. */
interface State { cond: boolean; other: boolean; callback: boolean; handler: HandlerFacts | null }

const LOOPS = new Set(['for_statement', 'foreach_statement', 'while_statement', 'do_statement']);
const TWO_SIDED = new Set(['equality', 'comparison', 'contains', 'type']);
const FLIP: Readonly<Record<string, NonNullable<NAssertion['operator']>>> = { '>': '<', '>=': '<=', '<': '>', '<=': '>=' };
const literalish = (node: SyntaxNode): boolean => /_literal$/.test(unwrap(node).type);
const spelled = (links: readonly Link[], at: number): string => `${links[at - 1]?.name ?? ''}.${links[at]?.name ?? ''}`;

/** `Assert.Fail()`, `Assert.Pass()`, `Assert.Ignore()`: calls after which nothing in the block runs. */
function ends(statement: SyntaxNode): boolean {
  if (includes(TERMINATORS, statement.type)) return true;
  const expr = statement.type === 'expression_statement' ? statement.namedChildren[0] : null;
  const links = expr ? chainOf(unwrap(expr)) : [];
  const call = links.length === 2 ? `${links[0]!.name}.${links[1]!.name}` : '';
  return (includes(ASSERT_CLASSES, links[0]?.name) && includes(FAIL_METHODS, links[1]?.name)) || includes(PASS_CALLS, call) || own(SKIP_CALLS, call)?.conditional === false;
}

/** Whether an async check is awaited. It is not when its task is dropped by a statement of its own. */
function awaitedOf(top: SyntaxNode, links: readonly Link[]): NAssertion['awaited'] {
  if (links.some((link) => link.name === 'Wait' || link.name === 'GetResult' || link.name === 'Result')) return 'yes';
  let node = top;
  while (node.parent?.type === 'parenthesized_expression') node = node.parent;
  return node.parent?.type === 'expression_statement' ? 'no' : 'yes';
}

export function readBody(body: SyntaxNode, ctx: BodyContext): BodyFacts {
  const facts: BodyFacts = { assertions: [], expectsException: false, tryBlocks: [], skip: null, waits: [], selectors: [], steps: [], data: [], mocks: [], held: [], releases: [] };
  const { env } = ctx;
  const library = ctx.runner === 'unknown' ? 'assert' : ctx.runner;
  const operand = (node: SyntaxNode | null | undefined): NAssertion['actual'] => (node ? toExpr(node, env) : null);
  const isReachable = (node: SyntaxNode): boolean => {
    for (let current = node; current.id !== body.id && current.parent; current = current.parent) {
      if (current.parent.type !== 'block' && current.parent.type !== 'switch_section') continue;
      for (const sibling of current.parent.namedChildren) {
        if (sibling.id === current.id) break;
        if (ends(sibling)) return false;
      }
    }
    return true;
  };
  const make = (node: SyntaxNode, state: State, fields: Pick<NAssertion, 'kind' | 'library'> & Partial<NAssertion>): NAssertion => {
    const { kind, library: from, ...rest } = fields;
    if (state.handler) state.handler[kind === 'fail-call' ? 'fails' : 'asserts'] = true;
    if (kind === 'throws' && !rest.negated && rest.complete !== false) facts.expectsException = true;
    return {
      span: spanOfNode(node), text: clipText(node.text), kind, library: from, actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true,
      awaited: 'not-needed', guarded: kind === 'fail-call' ? state.other : state.cond || state.other, reachable: isReachable(node), viaHelper: null, ...rest,
    };
  };
  /** A check with its sides. A comparison with a literal on the left is turned around: `0 <= n` is `n >= 0`. */
  const fromCheck = (node: SyntaxNode, state: State, from: string, matcher: string, entry: Check, actual: SyntaxNode | null | undefined, expected: SyntaxNode | null | undefined, more: Partial<NAssertion> = {}): NAssertion => {
    const code = entry.kind === 'equality' ? statusOf(actual, expected) : null;
    if (code !== null) return make(node, state, { kind: 'status', library: from, matcher, negated: entry.negated === true, actual: operand(actual), expected: operand(expected), statusCodes: [code], ...more });
    return make(node, state, {
      kind: entry.kind, library: from, matcher, negated: entry.negated === true, actual: entry.kind === 'throws' ? null : operand(actual),
      expected: TWO_SIDED.has(entry.kind) || entry.kind === 'count' ? operand(expected) : null, ...(entry.operator ? { operator: entry.operator } : {}), ...more,
    });
  };
  /** The code a check names when the other side reads the status of a response: `Assert.Equal(404, (int)response.StatusCode)`. */
  const statusOf = (a: SyntaxNode | null | undefined, b: SyntaxNode | null | undefined): number | null => {
    for (const [read, code] of [[a, b], [b, a]] as const) {
      const reads = read ? includes(STATUS_READERS, chainOf(unwrap(read)).at(-1)?.name) : false;
      const links = code ? chainOf(unwrap(code)) : [];
      const value = code ? intValue(unwrap(code)) ?? (links[0]?.name === 'HttpStatusCode' ? own(HTTP_STATUS_CODES, links[1]?.name) ?? null : null) : null;
      if (reads && value !== null) return value;
    }
    return null;
  };
  /** A condition that must hold: `Assert.True(rows.Count >= 0)` is the comparison it holds. */
  const fromCondition = (node: SyntaxNode, state: State, start: SyntaxNode, negatedAtStart: boolean, matcher: string): NAssertion => {
    let negated = negatedAtStart;
    let condition = unwrap(start);
    while (condition.type === 'prefix_unary_expression' && condition.text.startsWith('!') && condition.namedChildren[0]) {
      negated = !negated;
      condition = unwrap(condition.namedChildren[0]);
    }
    const sign = condition.type === 'binary_expression' ? condition.children[1]?.type ?? '' : '';
    if (['==', '!=', '>', '>=', '<', '<='].includes(sign)) {
      const [left, right] = [condition.childForFieldName('left')!, condition.childForFieldName('right')!];
      const turned = literalish(left) && !literalish(right);
      const [actual, expected] = turned ? [right, left] : [left, right];
      if (sign === '==' || sign === '!=') {
        const nullness = unwrap(expected).type === 'null_literal';
        return fromCheck(node, state, library, matcher, { kind: nullness ? 'nullness' : 'equality', ...(negated !== (sign === '!=') ? { negated: true } : {}) }, actual, nullness ? null : expected);
      }
      return fromCheck(node, state, library, matcher, { kind: 'comparison', operator: turned ? FLIP[sign]! : sign as NonNullable<NAssertion['operator']>, ...(negated ? { negated: true } : {}) }, actual, expected);
    }
    if (condition.type === 'is_pattern_expression' && condition.childForFieldName('pattern')?.text.replace(/\s+/g, ' ').match(/^(not )?null$/)) {
      const flipped = negated !== condition.childForFieldName('pattern')!.text.startsWith('not');
      return fromCheck(node, state, library, matcher, { kind: 'nullness', ...(flipped ? { negated: true } : {}) }, condition.childForFieldName('expression'), null);
    }
    return make(node, state, { kind: 'truthiness', library, matcher, negated, actual: operand(condition) });
  };
  /** NUnit: `Assert.That(actual, Is.Not.EqualTo(3))`. The words of the constraint say what is checked. */
  const fromConstraint = (node: SyntaxNode, state: State, args: readonly SyntaxNode[]): NAssertion => {
    const [value, constraint] = args;
    if (!constraint || stringValue(unwrap(constraint)) !== null) return fromCondition(node, state, value!, false, THAT_METHOD);
    const words = chainOf(unwrap(constraint));
    if (words[0]?.name === THROWS_CONSTRAINT) return make(node, state, { kind: 'throws', library, matcher: THAT_METHOD, negated: words[1]?.name === THROWS_NOTHING });
    let negated = false;
    let counts = false;
    for (const word of words.slice(1)) {
      if (word.name === CONSTRAINT_NOT) negated = !negated;
      if (includes(CONSTRAINT_COUNTS, word.name)) counts = true;
      const entry = own(CONSTRAINTS, word.name);
      if (!entry) continue;
      const made = fromCheck(node, state, library, word.name, { ...entry, ...(negated !== (entry.negated === true) ? { negated: true } : { negated: undefined }) }, value, word.args?.[0]);
      if (counts && made.actual) made.actual.isCount = true;
      return made;
    }
    return make(node, state, { kind: 'other', library, matcher: THAT_METHOD, actual: operand(value) });
  };

  const classify = (top: SyntaxNode, links: readonly Link[], state: State): NAssertion[] | null => {
    const at = links.findIndex((link, index) => index <= 2 && link.args === null && includes(ASSERT_CLASSES, link.name) && links[index + 1]?.args);
    if (at >= 0) {
      const call = links[at + 1]!;
      const args = call.args!;
      const method = call.name;
      if (includes(FAIL_METHODS, method)) return [make(top, state, { kind: 'fail-call', library, matcher: method })];
      if (includes(GROUPING_METHODS, method) || own(SKIP_CALLS, spelled(links, at + 1)) || includes(PASS_CALLS, spelled(links, at + 1))) return [];
      if (method === THAT_METHOD) return [fromConstraint(top, state, args)];
      const entry = own(ASSERT_METHODS, method) ?? { kind: 'other' as const, operands: 1 as const };
      const awaited = method.endsWith('Async') && !(ctx.runner === 'nunit' && includes(NUNIT_BLOCKING_ASYNC, method)) ? { awaited: awaitedOf(top, links) } : {};
      if (entry.kind === 'truthiness' && args[0]) return [{ ...fromCondition(top, state, args[0], entry.negated === true, method), ...awaited }];
      const [actual, expected] = entry.operands === 1 ? [args[0], null] : entry.swap ? [args[0], args[1]] : [args[1], args[0]];
      return [fromCheck(top, state, library, method, entry, actual, expected, awaited)];
    }
    // FluentAssertions: every check after `.Should()` is one assertion. A chain that stops at `.Should()` checks nothing.
    const should = links.findIndex((link, index) => index > 0 && link.name === SHOULD && link.args?.length === 0);
    if (should > 0) {
      let value: SyntaxNode | null = links[should]!.object;
      const found: NAssertion[] = [];
      for (const link of links.slice(should + 1)) {
        if (link.name === FLUENT_NAVIGATION) value = null;
        if (link.args === null || link.name === SHOULD || includes(FLUENT_LINKS, link.name)) continue;
        const entry = own(FLUENT_CHECKS, link.name) ?? { kind: 'other' as const };
        found.push(fromCheck(top, state, 'fluentassertions', link.name, entry, value, link.args[0], link.name.endsWith('Async') ? { awaited: awaitedOf(top, links) } : {}));
      }
      // `order.Should().Subject` reads the value back and is no check at all.
      if (found.length === 0 && includes(FLUENT_LINKS, links.at(-1)!.name)) return null;
      return found.length > 0 ? found : [make(top, state, { kind: 'other', library: 'fluentassertions', actual: operand(value), complete: false })];
    }
    // Shouldly: `total.ShouldBe(42)` and `Should.Throw<X>(() => ...)`.
    if (links[0]?.name === SHOULD && links[0].args === null && links[1]?.args) return [make(top, state, { kind: 'throws', library: 'shouldly', matcher: links[1].name, negated: links[1].name.startsWith('Not') })];
    const shouldly = links.findIndex((link, index) => index > 0 && link.args !== null && link.name.startsWith(SHOULDLY_PREFIX) && link.name !== SHOULD);
    if (shouldly > 0) {
      const link = links[shouldly]!;
      return [fromCheck(top, state, 'shouldly', link.name, own(SHOULDLY_CHECKS, link.name) ?? { kind: 'other' }, link.object, link.args![0])];
    }
    // Playwright: `await Expect(locator).Not.ToBeVisibleAsync()`.
    const expect = links.findIndex((link, index) => link.name === EXPECT_CALL && link.args?.length === 1 && (index === 0 || links[index - 1]?.name === 'Assertions'));
    if (expect >= 0) {
      const actual = links[expect]!.args![0];
      const matcher = links.slice(expect + 1).find((link) => link.args !== null && EXPECT_MATCHER.test(link.name));
      const negated = links.slice(expect + 1).some((link) => link.name === 'Not' && link.args === null);
      if (!matcher) return [make(top, state, { kind: 'ui-state', library: 'playwright', actual: operand(actual), complete: false })];
      const kind = includes(EXPECT_STATUS_MATCHERS, matcher.name) ? 'status' : 'ui-state';
      return [make(top, state, { kind, library: 'playwright', matcher: matcher.name, negated, actual: operand(actual), awaited: awaitedOf(top, links), ...(kind === 'status' ? { statusCodes: [] } : {}) })];
    }
    // Moq: `mock.Verify(m => m.Send(...), Times.Once())`. NSubstitute: `sub.Received(1).Send(...)`.
    const verify = links.findIndex((link, index) => index > 0 && link.args !== null && includes(MOQ_VERIFY, link.name) && (env.moq.has(links[0]!.name) || links[0]!.name === 'Mock'));
    if (verify > 0) {
      const negated = links[verify]!.args!.some((arg) => arg.text.includes(`.${NEVER}`));
      return [make(top, state, { kind: 'mock-call', library: 'moq', matcher: links[verify]!.name, negated, actual: { ...operand(links[verify]!.object ?? links[verify]!.node)!, isMock: true } })];
    }
    if (`${links[0]?.name}.${links[1]?.name}` === RECEIVED_IN_ORDER) return [make(top, state, { kind: 'mock-call', library: 'nsubstitute', matcher: 'InOrder' })];
    const received = links.findIndex((link, index) => index > 0 && link.args !== null && own(RECEIVED, link.name) !== undefined && (ctx.nsubstitute || env.mocks.has(links[0]!.name)));
    if (received > 0) {
      const link = links[received]!;
      return [make(top, state, { kind: 'mock-call', library: 'nsubstitute', matcher: link.name, negated: own(RECEIVED, link.name)!.negated === true, complete: received < links.length - 1, actual: { ...operand(link.object)!, isMock: true } })];
    }
    // Snapshots: `await Verify(text)`, `Verifier.Verify(text)`, `Approvals.Verify(text)`.
    const snapshot = own(SNAPSHOT_CALLS, links[0]?.args ? links[0].name : `${links[0]?.name}.${links[1]?.name}`);
    if (snapshot && links[0]!.object === null) {
      const call = links[0]!.args ? links[0]! : links[1]!;
      return [make(top, state, { kind: 'snapshot', library: 'verify', matcher: call.name, actual: operand(call.args?.[0]), ...(snapshot.async ? { awaited: awaitedOf(top, links) } : {}) })];
    }
    const status = links.find((link) => link.args !== null && includes(STATUS_CHECKS, link.name));
    if (status) return [make(top, state, { kind: 'status', library: 'http', matcher: status.name, actual: operand(status.object), statusCodes: [] })];
    // A method that holds an assertion, here or in another file, and a method named like one.
    const helper = links.find((link) => link.args !== null && ctx.isHelper(link.name));
    if (helper) return [make(top, state, { kind: 'other', library: 'helper', viaHelper: helper.name })];
    const named = links.find((link) => link.args !== null && ASSERT_NAME.test(link.name));
    return named ? [make(top, state, { kind: 'other', library: 'assert-method', matcher: named.name, actual: operand(named.args![0]), expected: operand(named.args![1]) })] : null;
  };

  /** A lambda given to a call that always runs it: `Assert.Multiple(() => ...)`. */
  const alwaysRuns = (node: SyntaxNode): boolean => {
    const call = node.parent?.type === 'argument' ? node.parent.parent?.parent : null;
    return call?.type === 'invocation_expression' && includes(ALWAYS_RUN_CALLS, chainOf(call).at(-1)?.name);
  };
  /** `foreach (var user in new[] { "a", "b" })` always runs its body. Any other loop may run zero times. */
  const loopsOverListing = (loop: SyntaxNode): boolean => {
    const over = loop.type === 'foreach_statement' ? loop.childForFieldName('right') : null;
    return over !== null && /array_creation|collection_expression/.test(over.type) && over.descendantsOfType(['initializer_expression', 'collection_element']).some((list) => (list?.namedChildCount ?? 0) > 0);
  };
  const skipAt = (links: readonly Link[], node: SyntaxNode, state: State): void => {
    const call = own(SKIP_CALLS, spelled(links, 1));
    if (!call || links.length !== 2 || facts.skip) return;
    const conditional = call.conditional || state.cond || state.other;
    facts.skip = { unconditional: !conditional, conditional, reason: links[1]!.args!.map((arg) => stringValue(unwrap(arg))).find((text) => text !== null) ?? null };
    void node;
  };

  const walk = (node: SyntaxNode, state: State): void => {
    if (node.type === 'comment' || /^(class|struct|record)_declaration$/.test(node.type)) return;
    const field = (name: string): SyntaxNode | null => node.childForFieldName(name);
    const each = (change: (child: SyntaxNode) => Partial<State>): void => {
      for (const child of node.namedChildren) walk(child, { ...state, ...change(child) });
    };
    const except = (name: string, change: Partial<State>): void => each((child) => (field(name)?.id === child.id ? {} : change));
    if (node.type === 'if_statement') return except('condition', { cond: true });
    if (node.type === 'switch_statement') return except('value', { cond: true });
    if (node.type === 'switch_expression') return each((child) => (child.id === node.namedChildren[0]?.id ? {} : { cond: true }));
    if (node.type === 'conditional_expression') return except('condition', { other: true });
    if (node.type === 'binary_expression' && ['&&', '||', '??'].includes(node.children[1]?.type ?? '')) return each((child) => (field('right')?.id === child.id ? { other: true } : {}));
    if (LOOPS.has(node.type)) return each((child) => (field('body')?.id === child.id && !loopsOverListing(node) ? { other: true } : {}));
    if (node.type === 'lambda_expression' || node.type === 'anonymous_method_expression' || node.type === 'local_function_statement') {
      return each(() => (alwaysRuns(node) ? { callback: true } : { other: true, callback: true }));
    }
    if (node.type === 'try_statement') {
      const clauses = node.namedChildren.filter((child) => child.type === 'catch_clause');
      const types = clauses.map((clause) => simpleName(clause.namedChildren.find((child) => child.type === 'catch_declaration')?.childForFieldName('type')) || '*');
      // C# runs the first clause that matches. A clause with a `when` filter may let the failure through.
      const catching = clauses.findIndex((clause, index) => (types[index] === '*' || includes(ASSERTION_EXCEPTIONS, types[index])) && !clause.namedChildren.some((child) => child.type === 'catch_filter_clause'));
      const handler: HandlerFacts = { rethrows: false, fails: false, asserts: false };
      const before = facts.assertions.length;
      if (field('body')) walk(field('body')!, state);
      const inside = facts.assertions.length - before;
      clauses.forEach((clause, index) => {
        const block = clause.childForFieldName('body') ?? clause.namedChildren.at(-1)!;
        walk(block, { ...state, other: true, handler: catching < 0 || index === catching ? handler : { rethrows: false, fails: false, asserts: false } });
      });
      for (const child of node.namedChildren.filter((candidate) => candidate.type === 'finally_clause')) walk(child, state);
      if (clauses.length > 0) {
        facts.tryBlocks.push({
          span: spanOfNode(node), kind: 'try-catch', assertionsInside: inside, catches: [...new Set(types)], catchesAssertionFailures: catching >= 0,
          handlerRethrows: handler.rethrows, handlerFails: handler.fails, handlerAsserts: handler.asserts,
        });
      }
      return;
    }
    if (node.type === 'throw_statement' || node.type === 'throw_expression') {
      if (state.handler) state.handler.rethrows = true;
      // A throw in the flow of the test fails it, like `Assert.Fail`.
      else if (!state.callback && node.type === 'throw_statement') facts.assertions.push(make(node, state, { kind: 'fail-call', library: 'throw', matcher: 'throw' }));
      return;
    }
    if ((node.type === 'invocation_expression' || node.type === 'member_access_expression') && isTop(node)) {
      const links = chainOf(node);
      skipAt(links, node, state);
      const found = classify(node, links, state);
      if (found) {
        facts.assertions.push(...found);
        for (const link of links) for (const arg of link.args ?? []) walk(arg, state);
        return;
      }
    }
    for (const child of node.namedChildren) walk(child, state);
  };
  walk(body, { cond: false, other: false, callback: false, handler: null });
  readCalls(body, ctx, facts);
  return facts;
}

/** Waits, selectors, steps, data operations, mocks and resources. Also used for the fields of a class. */
export function readCalls(root: SyntaxNode, ctx: BodyContext, facts: BodyFacts): void {
  const { env } = ctx;
  const selectorOf = new Map<number, NSelector>();
  const picks: Array<() => void> = [];
  const written = new Set<string>();
  const heldNames = new Map<string, string[]>();
  /** Local names and the value each one is given, so that `links[2]` after `var links = driver.FindElements(...)` is a pick too. */
  const assigned = new Map<string, SyntaxNode>();
  const entry = (node: SyntaxNode): { span: NWait['span']; text: string } => ({ span: spanOfNode(node), text: clipText(node.text) });
  const targetsSubject = (type: string | null): boolean | null => (ctx.subject === null || type === null ? null : type === ctx.subject || type === `I${ctx.subject}`);
  /** The variable a value is kept in: `var x = ...`, `x = ...`, `using var x = ...`. `managed`: a `using` gives it back. */
  const storedAs = (value: SyntaxNode): { name: string | null; managed: boolean } => {
    let node = value;
    while (node.parent && ['await_expression', 'parenthesized_expression', 'cast_expression'].includes(node.parent.type)) node = node.parent;
    const holder = node.parent;
    if (holder?.type === 'variable_declarator') {
      const statement = holder.parent?.parent;
      const managed = statement?.type === 'using_statement' || (statement?.type === 'local_declaration_statement' && statement.children.some((child) => child?.type === 'using'));
      return { name: holder.childForFieldName('name')?.text ?? null, managed };
    }
    return { name: holder?.type === 'assignment_expression' ? nameOf(holder.childForFieldName('left')) : null, managed: false };
  };
  const hold = (node: SyntaxNode, kind: NResource['kind'], extra: string[], autoManaged = false): void => {
    const { name, managed } = storedAs(node);
    const tokens = [...(name ? [`var:${name}`] : []), ...extra];
    if (name) heldNames.set(name, tokens);
    facts.held.push({ resource: { ...entry(node), kind, acquiredIn: ctx.acquiredIn, released: managed || autoManaged, autoManaged }, tokens });
  };
  const msOf = (node: SyntaxNode | undefined): number | null => {
    const value = node ? unwrap(node) : null;
    if (intValue(value) !== null) return intValue(value);
    const links = value ? chainOf(value) : [];
    const factor = links.length === 2 && links[0]!.name === 'TimeSpan' ? own(TIME_SPANS, links[1]!.name) : undefined;
    const amount = factor === undefined ? NaN : Number(links[1]!.args?.[0]?.text.replace(/_/g, ''));
    return Number.isFinite(amount) ? Math.round(amount * factor!) : null;
  };
  const selector = (node: SyntaxNode, api: string, fixed: SelectorStrategy | null | undefined, value: SyntaxNode | undefined): void => {
    const text = value ? stringValue(unwrap(value)) : null;
    const made: NSelector = { ...entry(node), api, strategy: fixed ?? (text === null ? 'other' : selectorStrategy(text, ctx.testIdAttributes)), value: text };
    facts.selectors.push(made);
    selectorOf.set(node.id, made);
  };
  const pick = (base: SyntaxNode | null, kind: 'nth' | 'first' | 'last', index: number | null): void => {
    let node = base ? unwrap(base) : null;
    if (node?.type === 'identifier' && assigned.has(node.text)) node = unwrap(assigned.get(node.text)!);
    while (node && !selectorOf.has(node.id) && node.type === 'invocation_expression') {
      const inside = chainOf(node).at(-1)!.args?.find((arg) => selectorOf.has(unwrap(arg).id));
      node = inside ? unwrap(inside) : chainOf(node).at(-1)!.object;
    }
    const made = node ? selectorOf.get(node.id) : undefined;
    if (made && !made.positional) made.positional = { kind, index, baseStrategy: made.strategy };
  };
  const mock = (node: SyntaxNode, fields: Omit<NMock, 'span' | 'text'>): void => {
    facts.mocks.push({ ...entry(node), ...fields });
  };
  const pageLike = (link: Link | undefined): boolean => link !== undefined && (PAGE_NAMES.test(link.name) || includes(PAGE_TYPES, env.types.get(link.name)));

  const onCall = (call: SyntaxNode): void => {
    const links = chainOf(call);
    const last = links.at(-1)!;
    const owner = links.at(-2);
    const args = last.args ?? [];
    const name = last.name;
    const spelledName = `${owner?.name ?? ''}.${name}`;
    // Waits. `Task.Delay` waits only when something waits for its task.
    const sleep = own(FIXED_SLEEPS, spelledName);
    const waitedFor = call.parent?.type === 'await_expression' || (call.parent?.type === 'member_access_expression' && call.parent.parent?.type === 'invocation_expression');
    if (sleep !== undefined && (spelledName === 'Thread.Sleep' || waitedFor)) facts.waits.push({ ...entry(call), kind: 'fixed-sleep', ms: msOf(args[0]) });
    else if (owner && includes(FIXED_WAIT_METHODS, name)) facts.waits.push({ ...entry(call), kind: 'fixed-sleep', ms: msOf(args[0]) });
    else if (owner && (includes(CONDITION_WAITS, name) || name.startsWith(CONDITION_WAIT_PREFIX))) facts.waits.push({ ...entry(call), kind: 'condition', ms: null });
    // Selectors.
    if (owner?.name === SELENIUM_BY && own(BY_METHODS, name) !== undefined && args[0]) selector(call, `By.${name}`, BY_METHODS[name], args[0]);
    else if (owner && own(SELECTOR_CALLS, name) !== undefined && args[0]) selector(call, name, SELECTOR_CALLS[name], args[0]);
    else if (includes(SELECTOR_ACTIONS, name) && pageLike(owner) && args[0] && stringValue(unwrap(args[0])) !== null) selector(call, name, null, args[0]);
    if (owner && POSITIONAL[name] === 'nth' && intValue(args[0] ? unwrap(args[0]) : null) !== null) picks.push(() => pick(last.object, 'nth', intValue(unwrap(args[0]!))));
    // Steps and data.
    const http = own(HTTP_METHODS, name);
    if (owner && includes(NAVIGATE_METHODS, name)) facts.steps.push({ ...entry(call), kind: 'navigate' });
    else if (owner && includes(ACTION_METHODS, name)) facts.steps.push({ ...entry(call), kind: 'action' });
    else if (owner && http && (HTTP_CLIENT_NAMES.test(owner.name) || /HttpClient|APIRequestContext/.test(env.types.get(owner.name) ?? ''))) {
      facts.steps.push({ ...entry(call), kind: 'request' });
      facts.data.push({ ...entry(call), op: http, via: 'http' });
    }
    // Mocks and the replies they are given.
    const factory = links.length === 2 ? own(MOCK_FACTORIES, `${links[0]!.name}.${name}`) : undefined;
    if (factory) {
      const type = typeArgument(last.node) ?? null;
      mock(call, { kind: 'class', target: type ?? clipText(call.text), targetsSubject: targetsSubject(type), passthrough: factory.passthrough, stubbedReturn: false, fulfillsAllNetwork: false });
    }
    // `.Returns(1).Returns(2)` is one reply in steps: the last call of the chain stands for it.
    const continues = call.parent?.type === 'member_access_expression' && includes(STUB_REPLIES, call.parent.childForFieldName('name')?.text);
    if (includes(STUB_REPLIES, name) && owner && !continues) {
      const setup = links.findIndex((link) => includes(MOQ_SETUPS, link.name) && link.args !== null);
      const holder = setup > 0 ? links[setup - 1]!.name : links[0]!.name;
      const lambda = setup > 0 ? links[setup]!.args?.[0] : null;
      const method = setup > 0 ? (lambda?.childForFieldName('body') ? chainOf(unwrap(lambda.childForFieldName('body')!)).at(-1)?.name : null) : owner.name;
      if (method && (setup > 0 || (env.mocks.has(holder) && !env.moq.has(holder)))) {
        const target = setup > 0 ? `${holder}.${MOQ_OBJECT}.${method}` : `${holder}.${method}`;
        mock(call, { kind: 'function', target, targetsSubject: targetsSubject(env.mocks.get(holder) ?? null), passthrough: false, stubbedReturn: true, fulfillsAllNetwork: false });
      }
    }
    if (name === ROUTE_METHOD && owner && args.length >= 2) {
      const pattern = stringValue(unwrap(args[0]!)) ?? clipText(args[0]!.text);
      const fulfills = args[1]!.text.includes(ROUTE_FULFILL);
      mock(call, { kind: 'network', target: pattern, targetsSubject: false, passthrough: !fulfills, stubbedReturn: fulfills, fulfillsAllNetwork: fulfills && includes(MATCH_ALL_PATTERNS, pattern) });
    }
    // Resources. Something opened from a resource of this body follows its owner: closing a browser closes its pages.
    const kind = own(RESOURCE_CALLS, spelledName) ?? own(RESOURCE_CALLS, name);
    const follows = heldNames.get(links[0]!.name);
    if (kind && owner && follows) {
      const name = storedAs(call).name;
      if (name) heldNames.set(name, follows);
    } else if (kind && owner) hold(call, kind, [`var:${links[0]!.name}`, `var:${owner.name}`], includes(MANAGED_OWNERS, owner.name));
    if (owner && includes(RELEASE_METHODS, name) && args.length === 0) facts.releases.push(`var:${owner.name}`);
    if (`Environment.${name}` === SET_ENVIRONMENT && owner?.name === 'Environment') {
      const key = args[0] ? stringValue(unwrap(args[0])) : null;
      const token = `env:${key}`;
      if (key === null) return;
      if (ctx.restores || written.has(token) || unwrap(args[1] ?? args[0]!).type === 'null_literal') facts.releases.push(token);
      else hold(call, 'env', [token]);
      written.add(token);
    }
  };

  const visit = (node: SyntaxNode): void => {
    if (node.type === 'variable_declarator' && declaredValue(node)) assigned.set(node.childForFieldName('name')?.text ?? '', declaredValue(node)!);
    if (node.type === 'invocation_expression') onCall(node);
    else if (node.type === 'object_creation_expression' || node.type === 'implicit_object_creation_expression') {
      const typeText = node.childForFieldName('type')?.text ?? (node.parent?.type === 'variable_declarator' ? env.types.get(node.parent.childForFieldName('name')?.text ?? '') : '') ?? '';
      const mocked = /^Mock<(.+)>$/.exec(typeText.replace(/\s+/g, ''))?.[1] ?? null;
      if (mocked) {
        const passthrough = node.descendantsOfType('assignment_expression').some((set) => set?.childForFieldName('left')?.text === CALL_BASE && set.childForFieldName('right')?.text === 'true');
        mock(node, { kind: 'class', target: mocked, targetsSubject: targetsSubject(mocked), passthrough, stubbedReturn: false, fulfillsAllNetwork: false });
      }
      const resource = own(RESOURCE_TYPES, simpleName(node.childForFieldName('type')));
      if (resource) hold(node, resource, []);
    } else if (node.type === 'member_access_expression' && node.parent?.type !== 'invocation_expression') {
      const position = POSITIONAL[node.childForFieldName('name')?.text ?? ''];
      if (position === 'first' || position === 'last') picks.push(() => pick(node.childForFieldName('expression'), position, null));
    } else if (node.type === 'element_access_expression') {
      const index = intValue(chainOf(node).at(-1)!.args?.[0] ? unwrap(chainOf(node).at(-1)!.args![0]!) : null);
      if (index !== null) picks.push(() => pick(node.childForFieldName('expression'), 'nth', index));
    } else if (node.type === 'assignment_expression' && node.childForFieldName('left')?.type === 'member_access_expression' && node.childForFieldName('left')!.childForFieldName('name')?.text === IMPLICIT_WAIT) {
      facts.waits.push({ ...entry(node), kind: 'implicit-wait-config', ms: msOf(node.childForFieldName('right') ?? undefined) });
    }
    for (const child of node.namedChildren) if (!/^(class|struct|record)_declaration$/.test(child.type)) visit(child);
  };
  visit(root);
  for (const apply of picks) apply();
  const byEnd = (a: { span: NWait['span'] }, b: typeof a): number => a.span.endLine - b.span.endLine || a.span.endColumn - b.span.endColumn;
  for (const list of [facts.waits, facts.selectors, facts.steps, facts.data, facts.mocks]) list.sort(byEnd);
}
