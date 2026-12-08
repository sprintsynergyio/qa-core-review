// Kotlin: what a test body checks and does (SPEC.md Sections 8.1 and 9.4). The first pass finds
// the assertions of JUnit, kotlin.test, AssertJ, Kotest, REST Assured and MockK with their
// operands, whether each is guarded and reachable, the try blocks and `runCatching` calls around
// them, and the skips in the body. The second finds waits, selectors, steps, data operations,
// mocks and the resources a body takes and gives back.
import { clipText } from '../../model/build.js';
import { selectorStrategy } from '../../model/selectors.js';
import type { FrameworkId, NAssertion, NDataOp, NMock, NResource, NSelector, NStep, NTest, NTryBlock, NWait, SelectorStrategy } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { chainOf, declarationOf, genericCall, includes, intValue, isComment, isTop, named, own, stringValue, toExpr, unwrap, type Env, type Link } from './syntax.js';
import {
  ALWAYS_RUN, ASSERTION_CATCHERS, ASSERTJ_METHODS, ASSERTJ_NAVIGATIONS, ASSERTJ_NON_CHECKS, ASSERTJ_THROW_ROOTS, ASSERT_METHODS, ASSERT_METHOD_PREFIX, BY_METHODS, DELAY_CALL, DURATION_FACTORIES,
  FAIL_METHODS, FIXED_SLEEPS, FLUENT_ROOTS, GROUPING_METHODS, HTTP_METHODS, IMPLICIT_WAIT_METHODS, KOTLIN_TEST_ASSERTS, MATCHERS, MATCHER_PREFIX, MOCK_FACTORIES, NEGATED_MATCHER_PREFIX, NEVER_ARGUMENTS,
  PROPERTY_CLEAR, PROPERTY_SET, RELEASE_METHODS, RESOURCE_TYPES, RESTASSURED_CHECKS, RESTASSURED_THEN, REST_STARTERS, RESULT_RETHROWS, RUN_CATCHING, SCOPED_MOCKS, SELECTOR_CALLS, SELENIUM_BY,
  SKIP_CALLS, SOFT_BLOCKS, SPY_FACTORIES, STATUS_READERS, STEP_METHODS, STUB_BLOCKS, STUB_CALLS, STUB_REAL, STUB_REPLIES, THROW_MATCHERS, TIME_UNITS, UNMOCK_ALL, VERIFY_BLOCKS, VERIFY_WHOLE,
  VIEW_ASSERTIONS, VIEW_CHECK, VIRTUAL_TIME_BLOCKS, WAIT_METHODS, WAIT_TYPES, type Check,
} from './vocab.js';

export interface BodyContext {
  env: Env;
  runner: FrameworkId;
  /** The file imports a fluent assertion library or REST Assured, so `assertThat(x)` and `.then()` are theirs. */
  fluent: boolean;
  restassured: boolean;
  isHelper(name: string): boolean;
  /** The class under test, by its simple name. */
  subject: string | null;
  acquiredIn: NResource['acquiredIn'];
  /** An after hook: a system property set there puts the old value back. */
  restores: boolean;
  testIdAttributes: readonly string[];
}
/** A resource, and the release tokens that free it: 'var:driver', 'prop:shop.region', 'unmockk'. */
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
export const emptyFacts = (): BodyFacts => ({ assertions: [], expectsException: false, tryBlocks: [], skip: null, waits: [], selectors: [], steps: [], data: [], mocks: [], held: [], releases: [] });
interface HandlerFacts { rethrows: boolean; fails: boolean; asserts: boolean }
/** `cond`: under an if or a when. `other`: a loop, `?:`, `&&`, a catch or a lambda that may not run. `checked`: inside the value an assertion checks. */
interface State { cond: boolean; other: boolean; callback: boolean; checked: boolean; soft: boolean; handler: HandlerFacts | null }

const LOOPS = new Set(['for_statement', 'while_statement', 'do_while_statement']);
const TWO_SIDED = new Set(['equality', 'comparison', 'contains', 'type', 'count']);
const FLIP: Readonly<Record<string, NonNullable<NAssertion['operator']>>> = { '>': '<', '>=': '<=', '<': '>', '<=': '>=' };
const SKIPS = Object.fromEntries(Object.entries(SKIP_CALLS).map(([name, entry]) => [name.slice(name.lastIndexOf('.') + 1), entry]));
const literalish = (node: SyntaxNode): boolean => /literal$/.test(unwrap(node).type) || ['true', 'false', 'null'].includes(unwrap(node).text);
const operatorOf = (node: SyntaxNode): string => node.childForFieldName('operator')?.type ?? '';
/** A Kotest matcher name without its `Not`: `shouldNotBeNull` is `shouldBeNull`, turned around. */
function matcherOf(name: string): Check & { negated?: true } {
  const negated = name.startsWith(NEGATED_MATCHER_PREFIX);
  const plain = negated ? `${MATCHER_PREFIX}${name.slice(NEGATED_MATCHER_PREFIX.length)}` : name;
  const entry = own(MATCHERS, plain) ?? { kind: 'other' as const };
  return { ...entry, ...(negated !== (entry.negated === true) ? { negated: true } : { negated: undefined }) };
}
const statements = (block: SyntaxNode): SyntaxNode[] => named(block).filter((child) => child.type !== 'lambda_parameters');

/** `return`, `throw` and `fail(...)`: nothing after them in the block runs. */
function ends(statement: SyntaxNode): boolean {
  if (statement.type === 'return_expression' || statement.type === 'throw_expression') return true;
  const links = statement.type === 'call_expression' ? chainOf(statement) : [];
  return links.length === 1 && (includes(FAIL_METHODS, links[0]!.name) || SKIPS[links[0]!.name]?.conditional === false);
}

export function readBody(body: SyntaxNode, ctx: BodyContext): BodyFacts {
  const facts = emptyFacts();
  const { env } = ctx;
  const library = ctx.runner === 'kotest' || ctx.runner === 'unknown' ? 'kotlin-test' : ctx.runner;
  const operand = (node: SyntaxNode | null | undefined): NAssertion['actual'] => (node ? toExpr(node, env) : null);
  const pending: Array<{ block: NTryBlock; name: string }> = [];
  const isReachable = (node: SyntaxNode): boolean => {
    for (let current = node; current.id !== body.id && current.parent; current = current.parent) {
      if (!['block', 'lambda_literal', 'when_entry'].includes(current.parent.type)) continue;
      for (const sibling of statements(current.parent)) {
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
      span: spanOfNode(node), text: clipText(node.text), kind, library: from, actual: null, expected: null, matcher: null, negated: false, soft: state.soft, complete: true,
      awaited: 'not-needed', guarded: kind === 'fail-call' ? state.other : state.cond || state.other, reachable: isReachable(node), viaHelper: null, ...rest,
    };
  };
  /** The code a check names when the other side reads the status of a response: `assertEquals(404, response.statusCode)`. */
  const statusOf = (a: SyntaxNode | null | undefined, b: SyntaxNode | null | undefined): number | null => {
    for (const [read, code] of [[a, b], [b, a]] as const) {
      if (read && code && includes(STATUS_READERS, chainOf(unwrap(read)).at(-1)?.name) && intValue(unwrap(code)) !== null) return intValue(unwrap(code));
    }
    return null;
  };
  const fromCheck = (node: SyntaxNode, state: State, from: string, matcher: string, entry: Check, actual: SyntaxNode | null | undefined, expected: SyntaxNode | null | undefined): NAssertion => {
    const code = entry.kind === 'equality' ? statusOf(actual, expected) : null;
    if (code !== null) return make(node, state, { kind: 'status', library: from, matcher, negated: entry.negated === true, actual: operand(actual), expected: operand(expected), statusCodes: [code] });
    return make(node, state, {
      kind: entry.kind, library: from, matcher, negated: entry.negated === true, actual: entry.kind === 'throws' ? null : operand(actual),
      expected: TWO_SIDED.has(entry.kind) ? operand(expected) : null, ...(entry.operator ? { operator: entry.operator } : {}),
    });
  };
  /** A condition that must hold: `assertTrue(rows.size >= 0)` is the comparison it holds. */
  const fromCondition = (node: SyntaxNode, state: State, start: SyntaxNode, negatedAtStart: boolean, matcher: string): NAssertion => {
    let negated = negatedAtStart;
    let condition = unwrap(start);
    while (condition.type === 'unary_expression' && condition.text.startsWith('!') && condition.namedChildren[0]) {
      negated = !negated;
      condition = unwrap(condition.namedChildren[0]);
    }
    const sign = condition.type === 'binary_expression' ? operatorOf(condition) : '';
    if (['==', '!=', '>', '>=', '<', '<='].includes(sign)) {
      const [left, right] = [condition.childForFieldName('left')!, condition.childForFieldName('right')!];
      const turned = literalish(left) && !literalish(right);
      const [actual, expected] = turned ? [right, left] : [left, right];
      if (sign === '==' || sign === '!=') {
        const nullness = unwrap(expected).text === 'null';
        return fromCheck(node, state, library, matcher, { kind: nullness ? 'nullness' : 'equality', ...(negated !== (sign === '!=') ? { negated: true } : {}) }, actual, nullness ? null : expected);
      }
      return fromCheck(node, state, library, matcher, { kind: 'comparison', operator: turned ? FLIP[sign]! : sign as NonNullable<NAssertion['operator']>, ...(negated ? { negated: true } : {}) }, actual, expected);
    }
    return make(node, state, { kind: 'truthiness', library, matcher, negated, actual: operand(condition) });
  };

  const classify = (top: SyntaxNode, links: readonly Link[], state: State): NAssertion[] | null => {
    // Kotest, infix: `total shouldBe 3`, `items shouldNot beEmpty()`.
    if (top.type === 'infix_expression') {
      const [left, op, right] = named(top);
      if (!op?.text.startsWith(MATCHER_PREFIX)) return null;
      return [fromCheck(top, state, 'kotest', op.text, matcherOf(op.text), left, right)];
    }
    const first = links[0]!;
    const start = first.object === null && (first.args !== null || first.lambda) ? 0 : links[1]?.args && /^(Assertions|Assert)$/.test(first.name) ? 1 : -1;
    const call = start >= 0 ? links[start]! : null;
    const args = call?.args ?? [];
    if (call) {
      const name = call.name;
      if (includes(FAIL_METHODS, name)) return [make(top, state, { kind: 'fail-call', library, matcher: name })];
      if (includes(GROUPING_METHODS, name) || includes(SOFT_BLOCKS, name) || own(SKIPS, name)) return [];
      if (includes(THROW_MATCHERS, name)) return [make(top, state, { kind: 'throws', library: 'kotest', matcher: name, negated: name.startsWith(NEGATED_MATCHER_PREFIX) })];
      const check = own(ASSERT_METHODS, name) ?? own(KOTLIN_TEST_ASSERTS, name);
      if (check && (name !== 'expect' || (args.length === 1 && call.lambda))) {
        if (check.kind === 'truthiness' && args[0]) return [fromCondition(top, state, args[0], check.negated === true, name)];
        if (check.kind === 'throws') return [make(top, state, { kind: 'throws', library, matcher: name, negated: check.negated === true })];
        // JUnit 4 takes a message first. kotlin.test and JUnit 5 take the expected value first; TestNG the actual value.
        const values = ctx.runner === 'junit4' && args.length > (check.operands ?? 1) && stringValue(args[0]) !== null ? args.slice(1) : args;
        if (name === 'expect') return [fromCheck(top, state, library, name, check, call.lambda, values[0])];
        if (check.operands !== 2) return [fromCheck(top, state, library, name, check, values[0], null)];
        const [actual, expected] = ctx.runner === 'testng' || ('actualFirst' in check && check.actualFirst) ? [values[0], values[1]] : [values[1], values[0]];
        return [fromCheck(top, state, library, name, check, actual, expected)];
      }
      // AssertJ, AssertK, Truth and Strikt: `assertThat(x).isEqualTo(y)`. A chain with no check after `assertThat(x)` checks nothing.
      if (ctx.fluent && includes(FLUENT_ROOTS, name) && args.length === 1) {
        let value: SyntaxNode | null = args[0]!;
        const found: NAssertion[] = [];
        for (const step of links.slice(start + 1)) {
          if (includes(ASSERTJ_NAVIGATIONS, step.name)) value = null;
          if (step.args === null || includes(ASSERTJ_NON_CHECKS, step.name) || includes(ASSERTJ_NAVIGATIONS, step.name)) continue;
          found.push(fromCheck(top, state, 'assertj', step.name, own(ASSERTJ_METHODS, step.name) ?? { kind: 'other' }, value, step.args[0]));
        }
        return found.length > 0 ? found : [make(top, state, { kind: 'other', library: 'assertj', actual: operand(value), complete: links[start]!.lambda !== null })];
      }
      if (ctx.fluent && own(ASSERTJ_THROW_ROOTS, name)) {
        const needs = ASSERTJ_THROW_ROOTS[name]!.needs;
        return [make(top, state, { kind: 'throws', library: 'assertj', matcher: name, negated: ASSERTJ_THROW_ROOTS[name]!.negated === true, complete: !needs || links.some((step) => step.name === needs) })];
      }
      // MockK: `verify { mailer.send(any()) }`, `coVerify(exactly = 0) { ... }`, `confirmVerified(mailer)`. Mockito: `verify(mailer).send(any())`.
      if ((includes(VERIFY_BLOCKS, name) && call.lambda) || includes(VERIFY_WHOLE, name) || (name === 'verify' && args.length > 0)) {
        const said = [...args, ...call.names.entries()].map((entry) => (Array.isArray(entry) ? `${entry[0]} = ${entry[1].text}` : entry.text)).join(' ');
        const target = call.lambda ? named(call.lambda)[0] : args[0];
        const complete = call.lambda !== null || includes(VERIFY_WHOLE, name) || links.length > start + 1;
        return [make(top, state, { kind: 'mock-call', library: call.lambda || name === 'confirmVerified' ? 'mockk' : 'mockito', matcher: name, negated: NEVER_ARGUMENTS.some((never) => said.includes(never)), complete, actual: target ? { ...operand(target)!, isMock: true } : null })];
      }
    }
    // Kotest, called on the value: `items.shouldBeEmpty()`, `loaded.shouldNotBeNull()`.
    const should = links.findIndex((step, index) => index > 0 && step.args !== null && step.name.startsWith(MATCHER_PREFIX));
    if (should > 0) {
      const step = links[should]!;
      return [fromCheck(top, state, 'kotest', step.name, matcherOf(step.name), step.object, step.args![0])];
    }
    // REST Assured: `.then().statusCode(201).body("status", equalTo("NEW"))`. Each check after `then()` is one assertion.
    const then = ctx.restassured ? links.findIndex((step) => step.name === RESTASSURED_THEN && step.args?.length === 0) : -1;
    if (then > 0) {
      const found = links.slice(then + 1).filter((step) => step.args !== null && own(RESTASSURED_CHECKS, step.name)).map((step) => {
        const code = intValue(step.args![0] ? unwrap(step.args![0]) : null);
        const kind = RESTASSURED_CHECKS[step.name]!;
        return make(top, state, { kind, library: 'restassured', matcher: step.name, ...(kind === 'status' ? { statusCodes: code === null ? [] : [code] } : {}) });
      });
      return found.length > 0 ? found : [make(top, state, { kind: 'other', library: 'restassured', complete: false })];
    }
    // Espresso: `onView(...).check(matches(isDisplayed()))`.
    const view = links.find((step) => step.name === VIEW_CHECK && step.object !== null && includes(VIEW_ASSERTIONS, step.args?.[0] ? chainOf(unwrap(step.args[0])).at(-1)?.name : null));
    if (view) return [make(top, state, { kind: 'ui-state', library: 'espresso', matcher: VIEW_CHECK, actual: operand(view.object) })];
    // A function that holds an assertion, here or in another file, and a function named like one.
    const helper = links.find((step) => step.args !== null && ctx.isHelper(step.name));
    if (helper) return [make(top, state, { kind: 'other', library: 'helper', viaHelper: helper.name })];
    const assertNamed = links.find((step) => step.args !== null && step.name.startsWith(ASSERT_METHOD_PREFIX) && step.name.length > ASSERT_METHOD_PREFIX.length);
    return assertNamed ? [make(top, state, { kind: 'other', library: 'assert-method', matcher: assertNamed.name, actual: operand(assertNamed.args![0]) })] : null;
  };

  /** The call a lambda is given to, when it is the trailing lambda or an argument of a call. */
  const callOfLambda = (lambda: SyntaxNode): Link | null => {
    let holder = lambda.parent;
    if (holder?.type === 'annotated_lambda' || holder?.type === 'value_argument') holder = holder.parent?.type === 'value_arguments' ? holder.parent.parent : holder.parent;
    if (holder && genericCall(holder)) return chainOf(holder).at(-1)!;
    return holder?.type === 'call_expression' ? chainOf(holder).at(-1)! : null;
  };
  /** `for (user in listOf("a", "b"))` always runs its body. Any other loop may run zero times. */
  const loopsOverListing = (loop: SyntaxNode): boolean => {
    const over = loop.type === 'for_statement' ? named(loop).find((child, index) => index > 0 && child.type === 'call_expression') : undefined;
    const links = over ? chainOf(over) : [];
    return links.length === 1 && /^(listOf|setOf|arrayOf)$/.test(links[0]!.name) && (links[0]!.args?.length ?? 0) > 0;
  };
  const skipAt = (links: readonly Link[], state: State): void => {
    const entry = links.length === 1 ? own(SKIPS, links[0]!.name) : undefined;
    if (!entry || facts.skip) return;
    const conditional = entry.conditional || state.cond || state.other;
    facts.skip = { unconditional: !conditional, conditional, reason: (links[0]!.args ?? []).map((arg) => stringValue(unwrap(arg))).find((text) => text !== null) ?? null };
  };
  /** `runCatching { ... }`: a Result holds the failure, unless it is thrown again, checked, or kept and checked later. */
  const runCatching = (node: SyntaxNode, links: readonly Link[], at: number, state: State): void => {
    const handler: HandlerFacts = { rethrows: links.slice(at + 1).some((step) => includes(RESULT_RETHROWS, step.name) && (step.name !== 'onFailure' || /\bthrow\b/.test(step.lambda?.text ?? ''))), fails: false, asserts: state.checked };
    const before = facts.assertions.length;
    walk(links[at]!.lambda!, { ...state, callback: true });
    const block: NTryBlock = {
      span: spanOfNode(links[at]!.node), kind: 'try-catch', assertionsInside: facts.assertions.length - before, catches: ['Throwable'], catchesAssertionFailures: true,
      handlerRethrows: handler.rethrows, handlerFails: false, handlerAsserts: handler.asserts,
    };
    facts.tryBlocks.push(block);
    let holder = node.parent;
    while (holder && holder.type !== 'property_declaration' && holder.type !== 'statement' && holder.id !== body.id && !/^(block|lambda_literal)$/.test(holder.type)) holder = holder.parent;
    const name = holder?.type === 'property_declaration' ? declarationOf(holder).name : null;
    if (name) pending.push({ block, name });
  };

  const walk = (node: SyntaxNode, state: State): void => {
    if (isComment(node) || /^(class|object)_declaration$/.test(node.type)) return;
    const each = (change: (child: SyntaxNode) => Partial<State>): void => {
      for (const child of node.namedChildren) walk(child, { ...state, ...change(child) });
    };
    if (node.type === 'if_expression') return each((child) => (child.id === node.childForFieldName('condition')?.id ? {} : { cond: true }));
    if (node.type === 'when_expression') return each((child) => (child.type === 'when_subject' ? {} : { cond: true }));
    if (node.type === 'binary_expression' && ['&&', '||', '?:'].includes(operatorOf(node))) return each((child) => (child.id === node.childForFieldName('right')?.id ? { other: true } : {}));
    if (LOOPS.has(node.type)) return each((child) => (child.type === 'block' || child.type === 'statement' ? (loopsOverListing(node) ? {} : { other: true }) : {}));
    if (node.type === 'lambda_literal' || node.type === 'anonymous_function' || node.type === 'function_declaration') {
      const owner = node.type === 'lambda_literal' ? callOfLambda(node) : null;
      return each(() => ({ callback: true, soft: state.soft || includes(SOFT_BLOCKS, owner?.name), ...(includes(ALWAYS_RUN, owner?.name) ? {} : { other: true }) }));
    }
    if (node.type === 'try_expression') {
      const clauses = node.namedChildren.filter((child) => child.type === 'catch_block');
      const types = clauses.map((clause) => clause.namedChildren.find((child) => /type$/.test(child.type))?.text.replace(/^.*\./, '') ?? '*');
      const catching = types.findIndex((type) => includes(ASSERTION_CATCHERS, type));
      const handler: HandlerFacts = { rethrows: false, fails: false, asserts: false };
      const before = facts.assertions.length;
      const tried = node.namedChildren.find((child) => child.type === 'block');
      if (tried) walk(tried, state);
      const inside = facts.assertions.length - before;
      clauses.forEach((clause, index) => walk(clause, { ...state, other: true, handler: index === catching ? handler : { rethrows: false, fails: false, asserts: false } }));
      for (const child of node.namedChildren.filter((candidate) => candidate.type === 'finally_block')) walk(child, state);
      if (clauses.length > 0) {
        facts.tryBlocks.push({
          span: spanOfNode(node), kind: 'try-catch', assertionsInside: inside, catches: [...new Set(types)], catchesAssertionFailures: catching >= 0,
          handlerRethrows: handler.rethrows, handlerFails: handler.fails, handlerAsserts: handler.asserts,
        });
      }
      return;
    }
    if (node.type === 'throw_expression') {
      if (state.handler) state.handler.rethrows = true;
      // A throw in the flow of the test fails it, like `fail(...)`.
      else if (!state.callback) facts.assertions.push(make(node, state, { kind: 'fail-call', library: 'throw', matcher: 'throw' }));
      return;
    }
    const callLike = ['call_expression', 'navigation_expression', 'infix_expression', 'index_expression'].includes(node.type) || genericCall(node) !== null;
    if (callLike && isTop(node)) {
      const links = node.type === 'infix_expression' ? [] : chainOf(node);
      const caught = links.findIndex((step) => includes(RUN_CATCHING, step.name) && step.lambda !== null);
      if (caught >= 0) {
        for (const step of links.slice(0, caught)) for (const arg of step.args ?? []) walk(arg, state);
        runCatching(node, links, caught, state);
        for (const step of links.slice(caught + 1)) for (const arg of [...(step.args ?? []), ...(step.lambda ? [step.lambda] : [])]) walk(arg, state);
        return;
      }
      skipAt(links, state);
      const found = classify(node, links, state);
      if (found) {
        facts.assertions.push(...found);
        const inner = { ...state, checked: true };
        if (node.type === 'infix_expression') named(node).forEach((child, index) => index !== 1 && walk(child, inner));
        else for (const step of links) for (const arg of [...(step.args ?? []), ...step.names.values(), ...(step.lambda ? [step.lambda] : [])]) walk(arg, inner);
        return;
      }
    }
    for (const child of node.namedChildren) walk(child, state);
  };
  // The body of a Kotest test or of `runTest { }` is a lambda: its statements are the body.
  for (const start of body.type === 'lambda_literal' ? statements(body) : [body]) walk(start, { cond: false, other: false, callback: false, checked: false, soft: false, handler: null });
  // A Result kept in a name and checked later is not lost: `val result = runCatching { ... }` then `result.isSuccess shouldBe true`.
  for (const { block, name } of pending) {
    if (facts.assertions.some((assertion) => new RegExp(`\\b${name}\\b`).test(assertion.text) && assertion.span.startLine >= block.span.endLine)) block.handlerAsserts = true;
  }
  readCalls(body, ctx, facts);
  return facts;
}

/** Waits, selectors, steps, data operations, mocks and resources. Also used for the properties of a class and of a spec. */
export function readCalls(root: SyntaxNode, ctx: BodyContext, facts: BodyFacts): void {
  const { env } = ctx;
  const entry = (node: SyntaxNode): { span: NWait['span']; text: string } => ({ span: spanOfNode(node), text: clipText(node.text) });
  const subjectOf = (type: string | null | undefined): boolean | null => (ctx.subject === null || !type ? null : type.replace(/<.*$/, '') === ctx.subject);
  const selectorOf = new Map<number, NSelector>();
  const storedAs = (value: SyntaxNode): string | null => {
    let node = value;
    while (node.parent && ['parenthesized_expression', 'as_expression'].includes(node.parent.type)) node = node.parent;
    if (node.parent?.type === 'property_declaration') return declarationOf(node.parent).name;
    const left = node.parent?.type === 'assignment' ? node.parent.childForFieldName('left') : null;
    return left?.type === 'identifier' ? left.text : left?.type === 'navigation_expression' ? left.namedChildren.at(-1)!.text : null;
  };
  const hold = (node: SyntaxNode, kind: NResource['kind'], tokens: string[], released = false): void => {
    facts.held.push({ resource: { ...entry(node), kind, acquiredIn: ctx.acquiredIn, released, autoManaged: false }, tokens });
  };
  const msOf = (node: SyntaxNode | undefined, unit = 1): number | null => {
    const value = node ? unwrap(node) : null;
    if (intValue(value) !== null) return intValue(value)! * unit;
    const links = value ? chainOf(value) : [];
    // `Duration.ofSeconds(2)` and `2.seconds`.
    const factor = links[0]?.name === 'Duration' ? own(DURATION_FACTORIES, links[1]?.name) : own({ milliseconds: 1, seconds: 1000, minutes: 60_000 }, links.at(-1)?.name);
    const amount = links[0]?.name === 'Duration' ? intValue(links[1]?.args?.[0]) : value?.type === 'navigation_expression' ? intValue(value.namedChildren[0]) : null;
    return factor !== undefined && amount !== null ? amount * factor : null;
  };
  const selector = (node: SyntaxNode, api: string, fixed: SelectorStrategy | null | undefined, value: SyntaxNode | undefined): void => {
    const text = value ? stringValue(unwrap(value)) : null;
    const made: NSelector = { ...entry(node), api, strategy: fixed ?? (text === null ? 'other' : selectorStrategy(text, ctx.testIdAttributes)), value: text };
    facts.selectors.push(made);
    selectorOf.set(node.id, made);
  };
  const virtualTime = (node: SyntaxNode): boolean => {
    for (let at = node.parent; at && !/^(function_declaration|class_body|source_file)$/.test(at.type); at = at.parent) {
      if (at.type === 'call_expression' && includes(VIRTUAL_TIME_BLOCKS, chainOf(at).at(-1)?.name)) return true;
    }
    return false;
  };
  const stub = (node: SyntaxNode, call: SyntaxNode | undefined, reply: string): void => {
    const links = call ? chainOf(unwrap(call)) : [];
    const holder = links.length >= 2 ? links.at(-2)!.name : null;
    if (!holder) return;
    facts.mocks.push({
      ...entry(node), kind: 'function', target: `${holder}.${links.at(-1)!.name}`, targetsSubject: env.mocks.has(holder) ? subjectOf(env.mocks.get(holder)) : null,
      passthrough: includes(STUB_REAL, reply), stubbedReturn: includes(STUB_REPLIES, reply) || /^(thenReturn|willReturn)/.test(reply), fulfillsAllNetwork: false,
    });
  };

  /** `findElements(By.className("row"))[2]` and `.get(2)`: a pick by position from a list of elements. */
  const pickAt = (links: readonly Link[]): void => {
    const [owner, last] = [links.at(-2), links.at(-1)!];
    const pick = intValue(last.args?.[0] ? unwrap(last.args[0]) : null);
    const made = owner?.name === 'findElements' && owner.args?.[0] ? selectorOf.get(unwrap(owner.args[0]).id) : undefined;
    if (pick !== null && pick > 0 && made && !made.positional) made.positional = { kind: 'nth', index: pick, baseStrategy: made.strategy };
  };

  const onCall = (call: SyntaxNode): void => {
    const links = chainOf(call);
    const last = links.at(-1)!;
    const owner = links.at(-2);
    const args = last.args ?? [];
    const name = last.name;
    // Waits.
    const spelled = `${owner?.name ?? ''}.${name}`;
    if (own(FIXED_SLEEPS, spelled) !== undefined) facts.waits.push({ ...entry(call), kind: 'fixed-sleep', ms: msOf(args[0]) });
    else if (owner?.name === 'TimeUnit' || (links.length === 3 && links[0]!.name === 'TimeUnit' && name === 'sleep')) facts.waits.push({ ...entry(call), kind: 'fixed-sleep', ms: msOf(args[0], own(TIME_UNITS, owner?.name) ?? 1) });
    else if (name === DELAY_CALL && !owner && args.length === 1) facts.waits.push({ ...entry(call), kind: virtualTime(call) ? 'fake-timer' : 'fixed-sleep', ms: msOf(args[0]) });
    else if (includes(IMPLICIT_WAIT_METHODS, name)) facts.waits.push({ ...entry(call), kind: 'implicit-wait-config', ms: msOf(args[0], own(TIME_UNITS, chainOf(unwrap(args[1] ?? call)).at(-1)?.name) ?? 1) });
    else if ((includes(WAIT_METHODS, name) && links.some((step) => includes(WAIT_TYPES, step.name))) || (owner && name.startsWith('waitFor')) || (!owner && name === 'eventually')) {
      facts.waits.push({ ...entry(call), kind: 'condition', ms: null });
    }
    // Selectors, and a pick by position: `findElements(By.className("row"))[2]`.
    if (owner?.name === SELENIUM_BY && own(BY_METHODS, name) !== undefined && args[0]) selector(call, `By.${name}`, BY_METHODS[name], args[0]);
    else if (owner && own(SELECTOR_CALLS, name) !== undefined && args[0] && owner.name !== SELENIUM_BY) selector(call, name, SELECTOR_CALLS[name], args[0]);
    if (name === 'get') pickAt(links);
    // Steps and data. A REST Assured request starts with `given()` or `when()`.
    if (owner && (name === 'get' || name === 'to') && args.length === 1 && stringValue(unwrap(args[0]!)) !== null && !links.some((step) => includes(REST_STARTERS, step.name))) facts.steps.push({ ...entry(call), kind: 'navigate' });
    else if (owner && own(STEP_METHODS, name)) facts.steps.push({ ...entry(call), kind: STEP_METHODS[name]! });
    const http = own(HTTP_METHODS, name);
    if (owner && http && args.length > 0 && links.some((step) => includes(REST_STARTERS, step.name) || step.name === 'RestAssured')) {
      facts.steps.push({ ...entry(call), kind: 'request' });
      facts.data.push({ ...entry(call), op: http, via: 'http' });
    }
    // Mocks: `mockk<Cart>()`, `spyk(cart)`, `whenever(cart.total()).thenReturn(3)`, `mockkStatic(Clock::class)`.
    if (!owner && includes(MOCK_FACTORIES, name) && last.args !== null) {
      const stored = storedAs(call);
      const type = last.typeArg ?? (stored ? env.types.get(stored) ?? env.mocks.get(stored) : null) ?? null;
      facts.mocks.push({ ...entry(call), kind: 'class', target: type ?? stored ?? clipText(call.text), targetsSubject: subjectOf(type), passthrough: includes(SPY_FACTORIES, name), stubbedReturn: false, fulfillsAllNetwork: false });
    }
    if (links.length === 2 && links[0]!.object === null && includes(STUB_CALLS, links[0]!.name)) stub(call, links[0]!.args?.[0], name);
    if (!owner && own(SCOPED_MOCKS, name)) {
      facts.mocks.push({ ...entry(call), kind: 'class', target: args[0]?.text.replace(/::class$/, '') ?? name, targetsSubject: subjectOf(args[0]?.text.replace(/::class$/, '')), passthrough: false, stubbedReturn: false, fulfillsAllNetwork: false });
      hold(call, 'patch', ['unmockk']);
    }
    if (!owner && (name === UNMOCK_ALL || Object.values(SCOPED_MOCKS).includes(name))) facts.releases.push('unmockk');
    // Resources: `ChromeDriver()`, `System.setProperty("k", "v")`, and their releases.
    const kind = !owner && /^[A-Z]/.test(name) ? own(RESOURCE_TYPES, name) : undefined;
    if (kind) {
      const stored = storedAs(call);
      const used = call.parent?.type === 'navigation_expression' && call.parent.namedChildren.at(-1)?.text === 'use';
      hold(call, kind, stored ? [`var:${stored}`] : [], used);
    }
    const key = stringValue(args[0] ? unwrap(args[0]) : null);
    if (`System.${name}` === PROPERTY_SET && owner?.name === 'System' && key !== null) {
      if (ctx.restores) facts.releases.push(`prop:${key}`);
      else hold(call, 'env', [`prop:${key}`]);
    }
    if (`System.${name}` === PROPERTY_CLEAR && owner?.name === 'System' && key !== null) facts.releases.push(`prop:${key}`);
    if (owner && includes(RELEASE_METHODS, name) && links.length === 2) facts.releases.push(`var:${owner.name}`);
  };

  const visit = (node: SyntaxNode): void => {
    if (isComment(node) || /^(class|object)_declaration$/.test(node.type)) return;
    // Children first, so that the selector of `findElements(...)` is known when its `[2]` or `.get(2)` is read.
    for (const child of node.namedChildren) visit(child);
    // `f(a) { }` is one call in two nodes: `f(a)` and the node that adds the lambda. It is read once, at the outer node.
    const lambdaOnly = node.parent?.type === 'call_expression' && named(node.parent)[0]?.id === node.id && !node.parent.namedChildren.some((child) => child.type === 'value_arguments');
    if ((node.type === 'call_expression' && !lambdaOnly) || genericCall(node)) onCall(node);
    if (node.type === 'index_expression') pickAt(chainOf(node));
    // MockK: `every { cart.total() } returns 3`.
    if (node.type === 'infix_expression') {
      const [left, op] = named(node);
      const links = left ? chainOf(left) : [];
      if (links.length === 1 && includes(STUB_BLOCKS, links[0]!.name) && links[0]!.lambda) stub(node, named(links[0]!.lambda)[0], op?.text ?? '');
    }
  };
  visit(root);
}
