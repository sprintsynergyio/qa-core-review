// PHP: what a test body checks and does (SPEC.md Sections 8.1 and 9.4). The first pass finds the
// assertions of PHPUnit, Laravel, Dusk, Panther, PHPUnit mocks, Mockery and Prophecy with their
// operands, whether each is guarded and reachable, the try blocks around them and the skips in
// the body. The second finds waits, selectors, steps, data operations, mocks and the resources a
// body takes and gives back.
import { clipText } from '../../model/build.js';
import { selectorStrategy } from '../../model/selectors.js';
import type { NAssertion, NDataOp, NMock, NResource, NSelector, NStep, NTest, NTryBlock, NWait, SelectorStrategy, Span } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { chainOf, classNameOf, includes, intValue, isTop, keyOf, normalizedText, numberValue, own, rootKey, stringValue, toExpr, unwrap, type Env, type Link } from './syntax.js';
import {
  ACTION_METHODS, ALWAYS_RUN_CALLS, ASSERTION_EXCEPTIONS, ASSERT_CLASSES, CODECEPTION_CHECK, CODECEPTION_TESTERS, EXPECT_OUTPUT_METHODS, LARAVEL_EXPECTATIONS, ASSERT_METHODS, ASSERT_NAME, BROWSER_NAMES, BROWSER_TYPES, BY_METHODS, CONDITION_WAITS,
  CONDITION_WAIT_PREFIXES, CONSTRAINTS, CONSTRAINT_NOT, CRAWLER_METHODS, DUSK_SELECTOR_METHODS, DUSK_TEST_ID, ENVIRONMENT_ARRAYS, EXPECTS, EXPECT_EXCEPTION_METHODS, FAIL_METHOD,
  FAKE_FACADES, FAKE_METHODS, FILE_OPEN, INTERFACE_SUFFIXES, FIXED_SLEEPS, GLOBAL_SETTERS, HTTP_CLIENT_NAMES, HTTP_FAKE, HTTP_METHODS, HTTP_VERBS, IMPLICIT_WAIT, INVOCATION_COUNTS, MANAGED_CALLS,
  MATCH_ALL_PATTERNS, MOCKERY_CHECKS, MOCKERY_CLASS, MOCKERY_COUNTS, MOCKERY_FACTORIES, MOCKERY_RECEIVE, MOCKERY_STUBS, MOCK_METHODS, NAVIGATE_METHODS, NO_ASSERTIONS_METHODS, PARTIAL_LINKS,
  PAUSE_METHOD, POSITIONAL, PROPHECY_CHECKS, RELEASE_METHODS, REQUEST_METHOD, RESOURCE_CALLS, SET_ENVIRONMENT, SKIP_METHODS, STATUS_ASSERTIONS, STUB_METHOD, STUB_REPLIES, TERMINATORS,
  THAT_METHOD, WEBDRIVER_BY, type Check,
} from './vocab.js';

export interface BodyContext {
  env: Env;
  isHelper(name: string): boolean;
  /** The class under test, by its short name. */
  subject: string | null;
  acquiredIn: NResource['acquiredIn'];
  /** A teardown: a write to an environment variable there puts it back. */
  restores: boolean;
  testIdAttributes: readonly string[];
  /** The file drives a browser (php-webdriver, Dusk or Panther), so `click('#x')` and `filter('.x')` take selectors. */
  browser: boolean;
  /** The class resets the database after each test (Laravel `RefreshDatabase` and the like). */
  resetsDatabase: boolean;
  /** The full name of a class as the file writes it, after its `use` statements and namespace. */
  resolve(name: string): string;
  /** `Mockery`, and the alias of `use Mockery as m;`. */
  mockeryNames: readonly string[];
}
/** A resource, and the release tokens that free it: 'var:driver', 'env:API_URL'. */
export interface Held { resource: NResource; tokens: string[] }
export interface BodyFacts {
  assertions: NAssertion[];
  expectsException: boolean;
  tryBlocks: NTryBlock[];
  skip: (NonNullable<NTest['skip']> & { todo: boolean }) | null;
  waits: NWait[];
  selectors: NSelector[];
  steps: NStep[];
  data: NDataOp[];
  mocks: NMock[];
  held: Held[];
  releases: string[];
}
export const emptyFacts = (): BodyFacts => ({ assertions: [], expectsException: false, tryBlocks: [], skip: null, waits: [], selectors: [], steps: [], data: [], mocks: [], held: [], releases: [] });
interface HandlerFacts { rethrows: boolean; fails: boolean; asserts: boolean }
/** `cond`: under an if, a switch or a match. `other`: a loop, `?:`, `&&`, a catch or a callback that may not run. */
interface State { cond: boolean; other: boolean; callback: boolean; handler: HandlerFacts | null }

const LOOPS = new Set(['for_statement', 'foreach_statement', 'while_statement', 'do_statement']);
const SHORT_CIRCUIT = new Set(['&&', '||', '??', 'and', 'or', 'xor']);
const CALLS = /^(member_call_expression|nullsafe_member_call_expression|scoped_call_expression|function_call_expression)$/;
const TWO_SIDED = new Set(['equality', 'comparison', 'contains', 'type', 'count']);
const FLIP: Readonly<Record<string, NonNullable<NAssertion['operator']>>> = { '>': '<', '>=': '<=', '<': '>', '<=': '>=' };
const literalish = (node: SyntaxNode): boolean => /^(integer|float|string|boolean|null)$/.test(unwrap(node).type);

/** The call is made on the test case: `$this->x()`, `self::x()`, `static::x()`, `Assert::x()`, or a function `x()` imported from PHPUnit. */
export function onTestCase(links: readonly Link[], at = 0): boolean {
  const first = links[0];
  if (!first) return false;
  if (at === 1) return first.scope === true && includes(ASSERT_CLASSES, first.name) && links.length >= 2;
  if (at !== 0 || first.args === null || first.scope) return false;
  const object = first.object;
  return object === null || object.type === 'relative_scope' || (object.type === 'variable_name' && object.text === '$this');
}
/** The name of a method called on the test case at the start of a chain, or null. */
const testCaseCall = (links: readonly Link[]): { name: string; args: SyntaxNode[]; index: number } | null => {
  if (onTestCase(links, 0)) return { name: links[0]!.name, args: links[0]!.args!, index: 0 };
  if (onTestCase(links, 1) && links[1]!.args) return { name: links[1]!.name, args: links[1]!.args, index: 1 };
  return null;
};

/**
 * `fail()` throws: nothing after it in the block runs. `markTestSkipped()` throws too, but what follows it is the test that runs
 * once the skip is taken out, and the skip is reported on its own.
 */
function ends(statement: SyntaxNode): boolean {
  if (includes(TERMINATORS, statement.type)) return true;
  const expr = statement.type === 'expression_statement' ? statement.namedChildren[0] : null;
  if (!expr) return false;
  if (expr.type === 'throw_expression') return true;
  const call = CALLS.test(expr.type) ? testCaseCall(chainOf(expr)) : null;
  return call !== null && call.name === FAIL_METHOD && chainOf(expr).length === call.index + 1;
}

/** The span of one link of a chain: from its name when the chain started on an earlier line, so `->assertOk()` points at its own line. */
function linkSpan(link: Link, top: SyntaxNode): { span: Span; text: string } {
  if (link.at.startPosition.row === top.startPosition.row) return { span: { ...spanOfNode(top), ...endOf(link.node) }, text: clipText(top.text.slice(0, link.node.endIndex - top.startIndex)) };
  const span = spanOfNode(link.node);
  return { span: { ...span, startLine: link.at.startPosition.row + 1, startColumn: link.at.startPosition.column + 1 }, text: clipText(`->${link.node.text.slice(link.at.startIndex - link.node.startIndex)}`) };
}
const endOf = (node: SyntaxNode): Pick<Span, 'endLine' | 'endColumn'> => ({ endLine: node.endPosition.row + 1, endColumn: node.endPosition.column + 1 });

export function readBody(body: SyntaxNode, ctx: BodyContext): BodyFacts {
  const facts = emptyFacts();
  const { env } = ctx;
  const operand = (node: SyntaxNode | null | undefined): NAssertion['actual'] => (node ? toExpr(node, env) : null);
  const isReachable = (node: SyntaxNode): boolean => {
    for (let current = node; current.id !== body.id && current.parent; current = current.parent) {
      if (!/^(compound_statement|case_statement|default_statement)$/.test(current.parent.type)) continue;
      for (const sibling of current.parent.namedChildren) {
        if (sibling.id === current.id) break;
        if (ends(sibling)) return false;
      }
    }
    return true;
  };
  const make = (where: { span: Span; text: string }, node: SyntaxNode, state: State, fields: Pick<NAssertion, 'kind' | 'library'> & Partial<NAssertion>): NAssertion => {
    const { kind, library, ...rest } = fields;
    if (state.handler) state.handler[kind === 'fail-call' ? 'fails' : 'asserts'] = true;
    if (kind === 'throws' && !rest.negated) facts.expectsException = true;
    return {
      ...where, kind, library, actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true, awaited: 'not-needed',
      guarded: kind === 'fail-call' ? state.other : state.cond || state.other, reachable: isReachable(node), viaHelper: null, ...rest,
    };
  };
  const whole = (node: SyntaxNode): { span: Span; text: string } => ({ span: spanOfNode(node), text: clipText(node.text) });
  /** A check with its two sides. */
  const fromCheck = (where: { span: Span; text: string }, node: SyntaxNode, state: State, matcher: string, entry: Check, actual: SyntaxNode | null | undefined, expected: SyntaxNode | null | undefined): NAssertion =>
    make(where, node, state, {
      kind: entry.kind, library: 'phpunit', matcher, negated: entry.negated === true, actual: entry.kind === 'throws' ? null : operand(actual),
      expected: TWO_SIDED.has(entry.kind) ? operand(expected) : null, ...(entry.operator ? { operator: entry.operator } : {}),
    });
  /** A condition that must hold: `assertTrue(count($rows) >= 0)` is the comparison it holds. */
  const fromCondition = (where: { span: Span; text: string }, node: SyntaxNode, state: State, start: SyntaxNode, negatedAtStart: boolean, matcher: string): NAssertion => {
    let negated = negatedAtStart;
    let condition = unwrap(start);
    while (condition.type === 'unary_op_expression' && condition.childForFieldName('operator')?.type === '!' && condition.childForFieldName('argument')) {
      negated = !negated;
      condition = unwrap(condition.childForFieldName('argument')!);
    }
    const sign = condition.type === 'binary_expression' ? condition.childForFieldName('operator')?.type ?? '' : '';
    if (['==', '===', '!=', '!==', '<>', '>', '>=', '<', '<='].includes(sign)) {
      const [left, right] = [condition.childForFieldName('left')!, condition.childForFieldName('right')!];
      const turned = literalish(left) && !literalish(right);
      const [actual, expected] = turned ? [right, left] : [left, right];
      if (!/[<>]/.test(sign) || sign === '<>') {
        const nullness = unwrap(expected).type === 'null';
        const differs = sign.startsWith('!') || sign === '<>';
        return fromCheck(where, node, state, matcher, { kind: nullness ? 'nullness' : 'equality', ...(negated !== differs ? { negated: true } : {}) }, actual, nullness ? null : expected);
      }
      return fromCheck(where, node, state, matcher, { kind: 'comparison', operator: turned ? FLIP[sign]! : sign as NonNullable<NAssertion['operator']>, ...(negated ? { negated: true } : {}) }, actual, expected);
    }
    return make(where, node, state, { kind: 'truthiness', library: 'phpunit', matcher, negated, actual: operand(condition) });
  };
  /** `assertThat($value, $this->logicalNot($this->equalTo(3)))`: the constraint method says what is checked. */
  const fromConstraint = (where: { span: Span; text: string }, node: SyntaxNode, state: State, args: readonly SyntaxNode[]): NAssertion => {
    let negated = false;
    let constraint = args[1] ? unwrap(args[1]) : null;
    while (constraint) {
      const links = chainOf(constraint);
      const last = links.at(-1)!;
      if (last.name === CONSTRAINT_NOT && last.args?.[0]) {
        negated = !negated;
        constraint = unwrap(last.args[0]);
        continue;
      }
      const entry = own(CONSTRAINTS, last.name);
      if (!entry) break;
      return fromCheck(where, node, state, last.name, { ...entry, ...(negated !== (entry.negated === true) ? { negated: true } : { negated: undefined }) }, args[0], last.args?.[0]);
    }
    return make(where, node, state, { kind: 'other', library: 'phpunit', matcher: THAT_METHOD, actual: operand(args[0]) });
  };

  const classify = (top: SyntaxNode, links: readonly Link[], state: State): NAssertion[] | null => {
    // PHPUnit, on the test case.
    const call = testCaseCall(links);
    if (call && links.length === call.index + 1) {
      const where = whole(top);
      const { name, args } = call;
      if (name === FAIL_METHOD) return [make(where, top, state, { kind: 'fail-call', library: 'phpunit', matcher: name })];
      if (own(SKIP_METHODS, name)) return [];
      if (includes(EXPECT_EXCEPTION_METHODS, name)) return [make(where, top, state, { kind: 'throws', library: 'phpunit', matcher: name })];
      if (includes(NO_ASSERTIONS_METHODS, name)) return [make(where, top, state, { kind: 'throws', library: 'phpunit', matcher: name, negated: true })];
      if (includes(EXPECT_OUTPUT_METHODS, name)) return [make(where, top, state, { kind: 'other', library: 'phpunit', matcher: name })];
      if (name === THAT_METHOD) return [fromConstraint(where, top, state, args)];
      const entry = own(ASSERT_METHODS, name);
      if (entry?.kind === 'truthiness' && args[0]) return [fromCondition(where, top, state, args[0], entry.negated === true, name)];
      if (entry?.kind === 'status') {
        const code = intValue(args[0] ? unwrap(args[0]) : null);
        return [make(where, top, state, { kind: 'status', library: 'symfony', matcher: name, statusCodes: code === null ? [] : [code] })];
      }
      if (entry) {
        const [actual, expected] = entry.operands === 1 ? [args[0], null] : [args[1], args[0]];
        return [fromCheck(where, top, state, name, entry, actual, expected)];
      }
      if (ASSERT_NAME.test(name)) return [make(where, top, state, { kind: 'other', library: 'phpunit', matcher: name })];
      if (ctx.isHelper(name)) return [make(where, top, state, { kind: 'other', library: 'helper', viaHelper: name })];
    }
    // PHPUnit mocks: `$mock->expects($this->once())->method('send')`. Mockery's `expects('send')` takes a method name.
    // Mockery's `$mock->expects()->send(...)` names the method with a call after it.
    const expects = links.findIndex((link, index) => index > 0 && link.name === EXPECTS && (link.args?.length === 1 || (link.args?.length === 0 && links[index + 1]?.args)));
    if (expects > 0) {
      const arg = links[expects]!.args![0] ? unwrap(links[expects]!.args![0]) : null;
      const count = arg ? own(INVOCATION_COUNTS, chainOf(arg).at(-1)?.name) : undefined;
      if (!arg || stringValue(arg) !== null || count?.checks) {
        const actual = operand(links[expects]!.object);
        return [make(whole(top), top, state, { kind: 'mock-call', library: count ? 'phpunit' : 'mockery', matcher: EXPECTS, negated: count?.negated === true, actual: actual && { ...actual, isMock: true } })];
      }
      if (count) return null;
    }
    // Mockery: `shouldReceive('send')->once()`, `shouldNotReceive('send')`, `shouldHaveReceived('send')`. Prophecy: `->shouldBeCalled()`.
    const receive = links.findIndex((link) => link.name === MOCKERY_RECEIVE && link.args !== null);
    const counted = receive > 0 ? links.slice(receive + 1).find((link) => link.args !== null && own(MOCKERY_COUNTS, link.name) !== undefined) : undefined;
    const mockery = links.findIndex((link, index) => index > 0 && link.args !== null && own(MOCKERY_CHECKS, link.name) !== undefined);
    const prophecy = links.findIndex((link, index) => index > 0 && link.args !== null && own(PROPHECY_CHECKS, link.name) !== undefined);
    if (counted || mockery > 0 || prophecy > 0) {
      const at = counted ? receive : mockery > 0 ? mockery : prophecy;
      const negated = counted ? MOCKERY_COUNTS[counted.name]!.negated === true : (own(MOCKERY_CHECKS, links[at]!.name) ?? own(PROPHECY_CHECKS, links[at]!.name))!.negated === true;
      const actual = operand(links[at]!.object);
      return [make(whole(top), top, state, { kind: 'mock-call', library: prophecy > 0 && !counted && mockery < 0 ? 'prophecy' : 'mockery', matcher: counted?.name ?? links[at]!.name, negated, actual: actual && { ...actual, isMock: true } })];
    }
    // Laravel, Dusk and page objects: every `assert...` call of a chain is one check. `Mail::assertSent(...)` checks a fake.
    const found: NAssertion[] = [];
    links.forEach((link, index) => {
      if (link.args === null || index === 0 && onTestCase(links, 0)) return;
      const tester = CODECEPTION_TESTERS.test(rootKey(link.object) ?? '') && CODECEPTION_CHECK.test(link.name);
      if (tester || includes(LARAVEL_EXPECTATIONS, link.name)) {
        found.push(make(linkSpan(link, top), link.node, state, { kind: 'other', library: tester ? 'codeception' : 'laravel', matcher: link.name }));
        return;
      }
      if (!ASSERT_NAME.test(link.name) && !ctx.isHelper(link.name)) return;
      const where = linkSpan(link, top);
      const facade = index === 1 && links[0]!.scope && includes(FAKE_FACADES, links[0]!.name);
      const status = own(STATUS_ASSERTIONS, link.name);
      if (facade) found.push(make(where, link.node, state, { kind: 'mock-call', library: 'laravel', matcher: link.name }));
      else if (status !== undefined) {
        const code = status ?? intValue(link.args[0] ? unwrap(link.args[0]) : null);
        found.push(make(where, link.node, state, { kind: 'status', library: 'laravel', matcher: link.name, actual: operand(link.object), statusCodes: code === null ? [] : [code] }));
      } else if (ASSERT_NAME.test(link.name)) found.push(make(where, link.node, state, { kind: 'other', library: ctx.browser ? 'dusk' : 'laravel', matcher: link.name }));
      else found.push(make(where, link.node, state, { kind: 'other', library: 'helper', viaHelper: link.name }));
    });
    return found.length > 0 ? found : null;
  };

  /** A lambda given to a call that always runs it: `$this->browse(function (Browser $browser) {...})`. */
  const alwaysRuns = (node: SyntaxNode): boolean => {
    const call = node.parent?.type === 'argument' ? node.parent.parent?.parent : null;
    return call !== null && call !== undefined && CALLS.test(call.type) && includes(ALWAYS_RUN_CALLS, chainOf(call).at(-1)?.name);
  };
  /** `foreach (['a' => 1, 'b' => 2] as ...)` always runs its body. Any other loop may run zero times. */
  const loopsOverListing = (loop: SyntaxNode): boolean => loop.type === 'foreach_statement' && loop.namedChildren[0]?.type === 'array_creation_expression' && loop.namedChildren[0].namedChildCount > 0;
  const skipAt = (links: readonly Link[], state: State): void => {
    const call = testCaseCall(links);
    const skip = call && links.length === call.index + 1 ? own(SKIP_METHODS, call.name) : undefined;
    if (!skip || facts.skip) return;
    const conditional = state.cond || state.other;
    facts.skip = { unconditional: !conditional, conditional, reason: call!.args.map((arg) => stringValue(unwrap(arg))).find((text) => text !== null) ?? null, todo: skip.todo };
  };

  const walk = (node: SyntaxNode, state: State): void => {
    if (node.type === 'comment' || /^(class_declaration|function_definition)$/.test(node.type)) return;
    const field = (name: string): SyntaxNode | null => node.childForFieldName(name);
    const each = (change: (child: SyntaxNode) => Partial<State>): void => {
      for (const child of node.namedChildren) walk(child, { ...state, ...change(child) });
    };
    const except = (name: string, change: Partial<State>): void => each((child) => (field(name)?.id === child.id ? {} : change));
    if (node.type === 'if_statement' || node.type === 'switch_statement' || node.type === 'match_expression') return except('condition', { cond: true });
    if (node.type === 'conditional_expression') return except('condition', { other: true });
    if (node.type === 'binary_expression' && SHORT_CIRCUIT.has(field('operator')?.type ?? '')) return each((child) => (field('right')?.id === child.id ? { other: true } : {}));
    if (LOOPS.has(node.type)) return each((child) => (field('body')?.id === child.id && !loopsOverListing(node) ? { other: true } : {}));
    if (node.type === 'anonymous_function' || node.type === 'arrow_function') return each(() => (alwaysRuns(node) ? { callback: true } : { other: true, callback: true }));
    if (node.type === 'try_statement') {
      const clauses = node.namedChildren.filter((child) => child.type === 'catch_clause');
      const typesOf = (clause: SyntaxNode): string[] => clause.childForFieldName('type')?.namedChildren.map((type) => type.text) ?? ['*'];
      // PHP runs the first clause whose type matches.
      const catching = clauses.findIndex((clause) => typesOf(clause).some((type) => includes(ASSERTION_EXCEPTIONS, ctx.resolve(type))));
      const handler: HandlerFacts = { rethrows: false, fails: false, asserts: false };
      const before = facts.assertions.length;
      if (field('body')) walk(field('body')!, state);
      const inside = facts.assertions.length - before;
      clauses.forEach((clause, index) => {
        walk(clause.childForFieldName('body') ?? clause, { ...state, other: true, handler: catching < 0 || index === catching ? handler : { rethrows: false, fails: false, asserts: false } });
      });
      for (const child of node.namedChildren.filter((candidate) => candidate.type === 'finally_clause')) walk(child, state);
      if (clauses.length > 0) {
        facts.tryBlocks.push({
          span: spanOfNode(node), kind: 'try-catch', assertionsInside: inside, catches: [...new Set(clauses.flatMap(typesOf).map((type) => type.replace(/^\\/, '')))],
          catchesAssertionFailures: catching >= 0, handlerRethrows: handler.rethrows, handlerFails: handler.fails, handlerAsserts: handler.asserts,
        });
      }
      return;
    }
    if (node.type === 'throw_expression') {
      if (state.handler) state.handler.rethrows = true;
      // A throw in the flow of the test fails it, like `$this->fail()`.
      else if (!state.callback && node.parent?.type === 'expression_statement') facts.assertions.push(make(whole(node), node, state, { kind: 'fail-call', library: 'throw', matcher: 'throw' }));
      return;
    }
    if (CALLS.test(node.type) && isTop(node)) {
      const links = chainOf(node);
      skipAt(links, state);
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

/** Waits, selectors, steps, data operations, mocks and resources. Also used for the properties of a class. */
export function readCalls(root: SyntaxNode, ctx: BodyContext, facts: BodyFacts): void {
  const { env } = ctx;
  const selectorOf = new Map<number, NSelector>();
  const assigned = new Map<string, SyntaxNode>();
  const written = new Set<string>();
  const picks: Array<() => void> = [];
  /** Where a call is: from its own name when it continues a chain that starts on an earlier line, so Dusk's `->pause(1000)` points at its line. */
  const entry = (node: SyntaxNode): { span: Span; text: string } => {
    const name = /member_call_expression$/.test(node.type) ? node.childForFieldName('name') : null;
    if (!name || name.startPosition.row === node.startPosition.row) return { span: spanOfNode(node), text: clipText(node.text) };
    return { span: { ...spanOfNode(node), startLine: name.startPosition.row + 1, startColumn: name.startPosition.column + 1 }, text: clipText(`->${node.text.slice(name.startIndex - node.startIndex)}`) };
  };
  const subjectOf = (type: string | null | undefined): boolean | null => (ctx.subject === null || !type ? null : type === ctx.subject || INTERFACE_SUFFIXES.some((suffix) => type === `${ctx.subject}${suffix}`));
  /** The name a value is kept under: `$driver = ...`, `$this->driver = ...`. */
  const storedAs = (value: SyntaxNode): string | null => {
    let node = value;
    while (node.parent?.type === 'parenthesized_expression') node = node.parent;
    return node.parent?.type === 'assignment_expression' && node.parent.childForFieldName('right')?.id === node.id ? keyOf(node.parent.childForFieldName('left')) : null;
  };
  const hold = (node: SyntaxNode, kind: NResource['kind'], extra: string[], autoManaged = false): void => {
    const name = storedAs(node);
    facts.held.push({ resource: { ...entry(node), kind, acquiredIn: ctx.acquiredIn, released: autoManaged, autoManaged }, tokens: [...(name ? [`var:${name}`] : []), ...extra] });
  };
  const browserLike = (object: SyntaxNode | null): boolean => {
    const key = rootKey(object);
    return key !== null && (BROWSER_NAMES.test(key.replace(/^(this|self)\./, '')) || includes(BROWSER_TYPES, env.types.get(key)));
  };
  const selector = (node: SyntaxNode, api: string, fixed: SelectorStrategy | null | undefined, value: SyntaxNode | undefined): void => {
    const text = value ? stringValue(unwrap(value)) : null;
    const strategy = fixed ?? (text === null ? 'other' : text.startsWith(DUSK_TEST_ID) ? 'test-id' : selectorStrategy(text, ctx.testIdAttributes));
    const made: NSelector = { ...entry(node), api, strategy, value: text };
    facts.selectors.push(made);
    selectorOf.set(node.id, made);
  };
  /** A pick by position. Through a list kept in a variable (`$buttons[2]` after `$buttons = ...->findElements(...)`), the pick is a use of its own, where it is written. */
  const pick = (at: SyntaxNode, base: SyntaxNode | null, kind: 'nth' | 'first' | 'last', index: number | null): void => {
    let node = base ? unwrap(base) : null;
    const key = node ? keyOf(node) : null;
    const viaName = key !== null && assigned.has(key);
    if (viaName) node = unwrap(assigned.get(key)!);
    while (node && !selectorOf.has(node.id) && CALLS.test(node.type)) {
      const last = chainOf(node).at(-1)!;
      const inside = last.args?.find((arg) => selectorOf.has(unwrap(arg).id));
      node = inside ? unwrap(inside) : last.object ? unwrap(last.object) : null;
    }
    const made = node ? selectorOf.get(node.id) : undefined;
    if (!made) return;
    const positional = { kind, index, baseStrategy: made.strategy };
    if (viaName) facts.selectors.push({ ...made, ...entry(at), positional });
    else if (!made.positional) made.positional = positional;
  };
  const mock = (node: SyntaxNode, fields: Omit<NMock, 'span' | 'text'>): void => {
    facts.mocks.push({ ...entry(node), ...fields });
  };
  /** The names of the calls that follow this one in its chain: `makePartial` in `Mockery::mock(X::class)->makePartial()`. */
  const after = (call: SyntaxNode): string[] => {
    const names: string[] = [];
    for (let node = call; node.parent && /member_call_expression$/.test(node.parent.type) && node.parent.childForFieldName('object')?.id === node.id; node = node.parent) {
      names.push(node.parent.childForFieldName('name')?.text ?? '');
    }
    return names;
  };
  const dataOp = (call: SyntaxNode, op: NDataOp['op']): void => {
    facts.steps.push({ ...entry(call), kind: 'request' });
    if (!ctx.resetsDatabase) facts.data.push({ ...entry(call), op, via: 'http' });
  };

  const onCall = (call: SyntaxNode): void => {
    const links = chainOf(call);
    const last = links.at(-1)!;
    const owner = links.at(-2);
    const args = last.args ?? [];
    const name = last.name;
    const fn = last.object === null && !last.scope && links.length === 1;
    const first = args[0] ? unwrap(args[0]) : null;
    // Waits.
    const sleep = fn ? own(FIXED_SLEEPS, name) : undefined;
    if (sleep !== undefined) facts.waits.push({ ...entry(call), kind: 'fixed-sleep', ms: sleep === null || numberValue(first) === null ? null : Math.round(numberValue(first)! * sleep) });
    else if (!fn && ctx.browser && name === PAUSE_METHOD && numberValue(first) !== null) facts.waits.push({ ...entry(call), kind: 'fixed-sleep', ms: numberValue(first) });
    else if (!fn && name === IMPLICIT_WAIT) facts.waits.push({ ...entry(call), kind: 'implicit-wait-config', ms: numberValue(first) === null ? null : numberValue(first)! * 1000 });
    else if (!fn && (includes(CONDITION_WAITS, name) || CONDITION_WAIT_PREFIXES.some((prefix) => name.startsWith(prefix)))) facts.waits.push({ ...entry(call), kind: 'condition', ms: null });
    // Selectors.
    if (owner?.scope && owner.name === WEBDRIVER_BY && own(BY_METHODS, name) !== undefined) selector(call, `${WEBDRIVER_BY}::${name}`, BY_METHODS[name], first ?? undefined);
    else if (ctx.browser && last.object && own(CRAWLER_METHODS, name) !== undefined && stringValue(first) !== null) selector(call, name, CRAWLER_METHODS[name], first!);
    else if (ctx.browser && includes(DUSK_SELECTOR_METHODS, name) && browserLike(last.object) && stringValue(first) !== null) selector(call, name, null, first!);
    const position = own(POSITIONAL, name);
    if (!fn && position && (position !== 'nth' || intValue(first) !== null)) picks.push(() => pick(call, last.object, position, position === 'nth' ? intValue(first) : null));
    // Steps and data.
    const http = own(HTTP_METHODS, name);
    const testCase = onTestCase(links, 0);
    if (!fn && (includes(NAVIGATE_METHODS, name) || (name === 'get' && browserLike(last.object)) || (name === 'get' && /driver/i.test(rootKey(last.object) ?? '')))) facts.steps.push({ ...entry(call), kind: 'navigate' });
    else if (!fn && includes(ACTION_METHODS, name)) facts.steps.push({ ...entry(call), kind: 'action' });
    else if (http && (testCase || (owner && HTTP_CLIENT_NAMES.test(owner.name)))) dataOp(call, http);
    else if (name === REQUEST_METHOD && owner && stringValue(first) !== null && own(HTTP_VERBS, stringValue(first)!.toUpperCase())) dataOp(call, own(HTTP_VERBS, stringValue(first)!.toUpperCase())!);
    // Mocks made by the test case, by Mockery, and by Laravel's Http fake.
    const factory = testCase && links.length === 1 ? own(MOCK_METHODS, name) : undefined;
    const mockery = links.length === 2 && owner?.scope && includes(ctx.mockeryNames, owner.name) ? own(MOCKERY_FACTORIES, name) : undefined;
    if (factory || mockery) {
      const type = classNameOf(first);
      const partial = after(call).some((link) => includes(PARTIAL_LINKS, link));
      mock(call, { kind: 'class', target: type ?? clipText(first?.text ?? call.text), targetsSubject: subjectOf(type), passthrough: (factory ?? mockery)!.passthrough || partial, stubbedReturn: false, fulfillsAllNetwork: false });
    }
    if (links.length === 2 && owner?.scope && owner.name === HTTP_FAKE && includes(FAKE_METHODS, name)) {
      const pattern = first?.type === 'array_creation_expression' ? stringValue(first.namedChildren[0]?.namedChildren.length === 2 ? first.namedChildren[0].namedChildren[0] : null) : stringValue(first);
      const target = first === null ? '*' : pattern ?? clipText(first.text);
      mock(call, { kind: 'network', target, targetsSubject: false, passthrough: false, stubbedReturn: true, fulfillsAllNetwork: includes(MATCH_ALL_PATTERNS, target) });
    }
    // A reply given to one method of a mock. `->willReturn(1)->willReturn(2)` is one reply: the last call stands for it.
    const continues = /member_call_expression$/.test(call.parent?.type ?? '') && includes(STUB_REPLIES, call.parent!.childForFieldName('name')?.text);
    if (includes(STUB_REPLIES, name) && owner && !continues) {
      const named = links.findIndex((link) => link.args !== null && (link.name === STUB_METHOD || includes(MOCKERY_STUBS, link.name)) && stringValue(link.args[0] ? unwrap(link.args[0]) : null) !== null);
      const start = links.findIndex((link, index) => index > 0 && link.args !== null && (link.name === EXPECTS || link.name === STUB_METHOD || includes(MOCKERY_STUBS, link.name)));
      const holderNode = named >= 0 ? links[start >= 0 ? start : named]!.object : links.length >= 3 ? owner.object : null;
      const holder = holderNode ? normalizedText(holderNode) : null;
      const method = named >= 0 ? stringValue(unwrap(links[named]!.args![0]!)) : holderNode && env.mocks.has(rootKey(holderNode) ?? '') ? owner.name : null;
      if (holder && method) {
        const mocked = env.mocks.get(rootKey(holderNode) ?? '');
        mock(call, { kind: 'function', target: `${holder}.${method}`, targetsSubject: mocked === undefined ? null : subjectOf(mocked), passthrough: false, stubbedReturn: true, fulfillsAllNetwork: false });
      }
    }
    // Resources.
    const kind = owner?.scope ? own(RESOURCE_CALLS, `${owner.name}.${name}`) : undefined;
    if (kind) hold(call, kind, []);
    else if (includes(MANAGED_CALLS, name) && (testCase || owner?.scope)) hold(call, 'browser', [], true);
    if (!fn && includes(RELEASE_METHODS, name) && args.length === 0 && rootKey(last.object)) facts.releases.push(`var:${rootKey(last.object)}`);
    if (fn && name === SET_ENVIRONMENT && stringValue(first) !== null) {
      const [key, value] = stringValue(first)!.split('=', 2);
      environment(call, key!, value === undefined);
    }
    if (fn && own(GLOBAL_SETTERS, name)) hold(call, 'global', [`global:${name}`]);
    if (fn && Object.values(GLOBAL_SETTERS).includes(name)) facts.releases.push(`global:${Object.keys(GLOBAL_SETTERS).find((setter) => GLOBAL_SETTERS[setter] === name)}`);
    if (fn && own(FILE_OPEN, name)) hold(call, 'file', []);
    if (fn && Object.values(FILE_OPEN).includes(name) && keyOf(first)) facts.releases.push(`var:${keyOf(first)}`);
  };
  /** A write to the environment holds it until a teardown or a second write puts it back. Taking a key out is a release. */
  const environment = (node: SyntaxNode, key: string, removes: boolean): void => {
    const token = `env:${key}`;
    if (removes || ctx.restores || written.has(token)) facts.releases.push(token);
    else hold(node, 'env', [token]);
    written.add(token);
  };
  const environmentKey = (node: SyntaxNode | null | undefined): string | null =>
    node?.type === 'subscript_expression' && includes(ENVIRONMENT_ARRAYS, node.namedChildren[0]?.text.slice(1)) ? stringValue(node.namedChildren[1]) : null;

  const visit = (node: SyntaxNode): void => {
    if (node.type === 'assignment_expression') {
      const key = keyOf(node.childForFieldName('left'));
      if (key && node.childForFieldName('right')) assigned.set(key, node.childForFieldName('right')!);
      const env = environmentKey(node.childForFieldName('left'));
      if (env !== null) environment(node, env, false);
    }
    if (node.type === 'unset_statement') for (const target of node.namedChildren) if (environmentKey(target) !== null) facts.releases.push(`env:${environmentKey(target)}`);
    if (CALLS.test(node.type)) onCall(node);
    else if (node.type === 'subscript_expression' && intValue(node.namedChildren[1]) !== null && !environmentKey(node)) picks.push(() => pick(node, node.namedChildren[0]!, 'nth', intValue(node.namedChildren[1])));
    for (const child of node.namedChildren) if (!/^(class_declaration|function_definition)$/.test(child.type)) visit(child);
  };
  visit(root);
  for (const apply of picks) apply();
  const byEnd = (a: { span: Span }, b: typeof a): number => a.span.endLine - b.span.endLine || a.span.endColumn - b.span.endColumn;
  for (const list of [facts.waits, facts.selectors, facts.steps, facts.data, facts.mocks]) list.sort(byEnd);
}
