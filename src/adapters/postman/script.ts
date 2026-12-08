// Postman: what one script of a collection checks and does (SPEC.md Section 9.4). A script is
// JavaScript for the Postman sandbox, parsed with the JS grammar. Positions are mapped back to
// the JSON file by the `map` function the caller gives.
import { clipText } from '../../model/build.js';
import type { AssertionKind, NAssertion, NTryBlock, NWait, Span } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { calleeName, learnNames, normalizedText, numberValue, toExpr, unwrap, type Env } from '../js/expr.js';
import { argumentsOf, isFunction, memberChain, tokensOf } from '../js/syntax.js';
import { CHAIN_WORDS, COMPARISONS, MATCHER_KINDS, NEGATIONS, PROPERTY_MATCHERS } from '../js/vocab.js';
import * as V from './vocab.js';

/** What one script holds. Spans are already in the JSON file. */
export interface ScriptFacts {
  assertions: NAssertion[];
  tryBlocks: NTryBlock[];
  waits: NWait[];
  /** `pm.execution.skipRequest()` calls: `guarded` when inside a condition, a loop or a callback. */
  skips: Array<{ span: Span; guarded: boolean }>;
  /** `pm.test(...)` calls that run, and `pm.test.skip(...)` calls. */
  checks: number;
  skippedChecks: number;
  statements: number;
  tokens: string[];
}

export interface ScriptContext {
  /** Script position to JSON file position. */
  map(span: Span): Span;
  /** Functions of the collection known to contain a check. */
  isHelper(name: string): boolean;
  /** Functions written anywhere in the collection, with or without a check. */
  isDefined(name: string): boolean;
}

interface HandlerFacts { rethrows: boolean; fails: boolean; asserts: boolean }
/** `cond`: under an if or switch. `other`: under a loop, ternary, short-circuit or callback. `callback`: in a function that may never run. */
interface State { cond: boolean; other: boolean; callback: boolean; handler: HandlerFacts | null }
interface Step { name: string; node: SyntaxNode; call: SyntaxNode | null }

const KIND_OF = new Map<string, AssertionKind>();
for (const [kind, names] of Object.entries(MATCHER_KINDS)) for (const name of names) KIND_OF.set(name, kind as AssertionKind);
const includes = (list: readonly string[], value: string | undefined): boolean => value !== undefined && list.includes(value);
const LOOPS = new Set(['for_statement', 'for_in_statement', 'while_statement', 'do_statement']);
const LOCAL_DECLARATIONS = new Set(['function_declaration', 'generator_function_declaration', 'class_declaration']);
const TERMINATORS = new Set(['return_statement', 'throw_statement', 'break_statement', 'continue_statement']);
const BLOCKS = new Set(['statement_block', 'program']);
const PASS_THROUGH = new Set(['parenthesized_expression', 'await_expression', 'sequence_expression']);
const SHORT_CIRCUIT = new Set(['&&', '||', '??']);
const TWO_OPERANDS = new Set<AssertionKind>(['equality', 'comparison', 'contains', 'count']);
const STATUS_VALUES = new Set<string>(V.STATUS_VALUES);
const SANDBOX = new Set<string>(V.SANDBOX_FUNCTIONS);

export const newEnv = (): Env => ({ locators: new Set(), counts: new Set(), mocks: new Set(), playwright: false, webdriverio: false });

/** A chain as its links from the root outward, or null when it is not a plain chain. */
function chainOf(top: SyntaxNode): Step[] | null {
  const steps: Step[] = [];
  let node = top;
  let call: SyntaxNode | null = null;
  for (;;) {
    if (node.type === 'call_expression' && !call) {
      call = node;
      node = node.childForFieldName('function')!;
    } else if (node.type === 'member_expression') {
      const property = node.childForFieldName('property');
      if (property?.type !== 'property_identifier') return null;
      steps.unshift({ name: property.text, node, call });
      call = null;
      node = node.childForFieldName('object')!;
    } else break;
  }
  if (node.type !== 'identifier') return null;
  steps.unshift({ name: node.text, node, call });
  return steps;
}

/** True when nothing continues the chain above this node. */
function isTop(node: SyntaxNode): boolean {
  const parent = node.parent;
  if (parent?.type === 'call_expression') return parent.childForFieldName('function')?.id !== node.id;
  return parent?.type !== 'member_expression' || parent.childForFieldName('object')?.id !== node.id;
}

/** True when the value of a chain is thrown away: a statement on its own, or the body of an arrow function. */
function isStatement(top: SyntaxNode): boolean {
  let node = top;
  while (node.parent && PASS_THROUGH.has(node.parent.type)) node = node.parent;
  return node.parent?.type === 'expression_statement' || (node.parent?.type === 'arrow_function' && node.parent.childForFieldName('body')?.id === node.id);
}

/** True for the function given to `pm.test(name, fn)`. */
function isTestCallback(fn: SyntaxNode): boolean {
  const call = fn.parent?.type === 'arguments' ? fn.parent.parent : null;
  const chain = call ? memberChain(call.childForFieldName('function')) : null;
  return chain !== null && chain.root === V.PM && chain.members.join('.') === V.TEST_MEMBER;
}

/** False when an unconditional return, throw, break or `pm.expect.fail` comes before the node in one of its blocks. */
function isReachable(node: SyntaxNode): boolean {
  for (let current = node; current.parent; current = current.parent) {
    if (!BLOCKS.has(current.parent.type)) {
      // The function of a `pm.test` runs where the call is, so an early exit before the call counts.
      if (isFunction(current.parent) && !isTestCallback(current.parent)) return true;
      continue;
    }
    for (const sibling of current.parent.namedChildren) {
      if (sibling.id === current.id) break;
      if (TERMINATORS.has(sibling.type)) return false;
      const call = sibling.type === 'expression_statement' && sibling.namedChildren[0] ? unwrap(sibling.namedChildren[0]) : null;
      const chain = call?.type === 'call_expression' ? memberChain(call.childForFieldName('function')) : null;
      if (chain && [chain.root, ...chain.members].join('.') === `${V.PM}.${V.EXPECT_MEMBER}.${V.FAIL_MEMBER}`) return false;
    }
  }
  return true;
}

/** The status codes in a node: `200`, or `[200, 201]`. */
function codesIn(node: SyntaxNode | null | undefined): number[] {
  const value = node ? unwrap(node) : null;
  const items = value?.type === 'array' ? value.namedChildren : value ? [value] : [];
  return items.flatMap((item) => (item.type === 'number' && Number.isInteger(Number(item.text)) ? [Number(item.text)] : []));
}

/** The numbers in a loop condition: the length of a busy wait when there is exactly one. */
function onlyNumber(node: SyntaxNode): number | null {
  const numbers = [node, ...node.descendantsOfType('number')].filter((part) => part!.type === 'number');
  return numbers.length === 1 ? numberValue(numbers[0]) : null;
}

function isEmptyBody(node: SyntaxNode | null): boolean {
  if (!node) return true;
  if (node.type === 'empty_statement') return true;
  return node.type === 'statement_block' && node.namedChildren.every((child) => child.type === 'comment');
}

/** Reads one script. `root` is the `program` node of its tree. */
export function readScript(root: SyntaxNode, ctx: ScriptContext): ScriptFacts {
  const facts: ScriptFacts = {
    assertions: [], tryBlocks: [], waits: [], skips: [], checks: 0, skippedChecks: 0,
    statements: root.namedChildren.filter((node) => node.type !== 'comment').length, tokens: tokensOf(root),
  };
  const env = newEnv();
  learnNames(root, env);
  const span = (node: SyntaxNode): Span => ctx.map(spanOfNode(node));
  const expr = (node: SyntaxNode | null | undefined): NAssertion['actual'] => (node ? toExpr(node, env) : null);

  const make = (node: SyntaxNode, state: State, fields: Pick<NAssertion, 'kind' | 'library'> & Partial<NAssertion>): NAssertion => {
    const { kind, library, ...rest } = fields;
    if (state.handler) state.handler[kind === 'fail-call' ? 'fails' : 'asserts'] = true;
    const operator = rest.matcher && Object.hasOwn(COMPARISONS, rest.matcher) ? COMPARISONS[rest.matcher] : undefined;
    return {
      span: span(node), text: clipText(node.text), kind, library, actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true,
      awaited: 'not-needed', guarded: kind === 'fail-call' ? state.other : state.cond || state.other, reachable: isReachable(node), viaHelper: null,
      ...rest, ...(operator === undefined ? {} : { operator }),
    };
  };
  const add = (assertion: NAssertion): void => void facts.assertions.push(assertion);
  /** The `done` parameters of the pm.test functions being read. */
  const finishers = new Set<string>();

  /** `pm.expect(actual)` and the chai words after it. */
  const chai = (top: SyntaxNode, state: State, actualNode: SyntaxNode | null, rest: Step[]): NAssertion | null => {
    let given = actualNode;
    let negated = false;
    let matcher: Step | null = null;
    for (const step of rest) {
      if (includes(NEGATIONS, step.name) && !step.call) negated = !negated;
      else if (includes(CHAIN_WORDS, step.name) && !step.call) continue;
      else if (!matcher || (!matcher.call && step.call)) matcher = step;
    }
    const complete = matcher !== null && (matcher.call !== null || includes(PROPERTY_MATCHERS, matcher.name));
    if (!complete && !isStatement(top)) return null;
    let expectedNode = matcher?.call ? argumentsOf(matcher.call)[0] ?? null : null;
    let kind: AssertionKind = (matcher && KIND_OF.get(matcher.name)) || 'other';
    // `pm.expect(a === b).to.be.true` compares a with b: read it as that comparison.
    const inner = given ? unwrap(given) : null;
    const compared = inner?.type === 'binary_expression' && kind === 'truthiness' && matcher?.call === null ? V.LEGACY_OPERATORS[inner.childForFieldName('operator')?.text ?? ''] : undefined;
    if (compared && inner) {
      given = inner.childForFieldName('left');
      expectedNode = inner.childForFieldName('right');
      kind = compared.kind;
      negated = negated !== (compared.negated === true) !== (matcher?.name === 'false');
    }
    const actual = expr(given);
    const codes = actual && STATUS_VALUES.has(actual.normalized) && TWO_OPERANDS.has(kind) ? codesIn(expectedNode) : [];
    if (codes.length > 0) kind = 'status';
    return make(top, state, {
      kind, library: 'chai', matcher: matcher?.name ?? null, negated, complete, actual, expected: expr(expectedNode),
      ...(codes.length > 0 ? { statusCodes: codes } : {}), ...(compared?.operator ? { operator: compared.operator } : {}),
    });
  };

  /** `pm.response.to.have.status(200)`, `pm.response.to.be.ok`, `pm.response.to.not.be.error`. */
  const response = (top: SyntaxNode, state: State, subject: SyntaxNode, rest: Step[]): NAssertion | null => {
    let negated = false;
    let found: { step: Step; check: V.ResponseCheck } | null = null;
    for (const step of rest) {
      const check = Object.hasOwn(V.RESPONSE_CHECKS, step.name) ? V.RESPONSE_CHECKS[step.name]! : null;
      if (check && !found) found = { step, check };
      else if (step.name === V.RESPONSE_NEGATION && !step.call && !found) negated = !negated;
    }
    const complete = found !== null && (!found.check.call || found.step.call !== null);
    if (!complete && !isStatement(top)) return null;
    const args = found?.step.call ? argumentsOf(found.step.call) : [];
    const pair = found?.step.name === 'header' && args.length > 1;
    const codes = found?.check.codes ?? (found?.step.name === 'status' ? codesIn(args[0]) : []);
    return make(top, state, {
      kind: pair ? 'equality' : found?.check.kind ?? 'other', library: 'postman', matcher: found?.step.name ?? null, negated, complete,
      actual: expr(subject), expected: found?.check.operands ? expr(args[pair ? 1 : 0]) : null, ...(codes.length > 0 ? { statusCodes: codes } : {}),
    });
  };

  /** `tests["name"] = expression`: the old way to write a check. */
  const legacy = (node: SyntaxNode, state: State, value: SyntaxNode): NAssertion => {
    const inner = unwrap(value);
    const operator = inner.type === 'binary_expression' ? inner.childForFieldName('operator')?.text ?? '' : '';
    const known = Object.hasOwn(V.LEGACY_OPERATORS, operator) ? V.LEGACY_OPERATORS[operator]! : null;
    if (!known) return make(node, state, { kind: 'truthiness', library: 'postman-tests', matcher: V.LEGACY_TESTS, actual: expr(inner) });
    const left = inner.childForFieldName('left')!;
    const right = inner.childForFieldName('right')!;
    const status = STATUS_VALUES.has(normalizedText(left)) && known.kind === 'equality' ? codesIn(right) : [];
    return make(node, state, {
      kind: status.length > 0 ? 'status' : known.kind, library: 'postman-tests', matcher: operator, negated: known.negated === true,
      actual: expr(left), expected: expr(right), ...(known.operator ? { operator: known.operator } : {}), ...(status.length > 0 ? { statusCodes: status } : {}),
    });
  };

  /** True when the body calls, by a bare name, a function the collection does not define: it may check something we cannot see. */
  const callsUnknown = (body: SyntaxNode): string | null => {
    for (const call of [body, ...body.descendantsOfType('call_expression')]) {
      const callee = call!.type === 'call_expression' ? call!.childForFieldName('function') : null;
      if (callee?.type === 'identifier' && !SANDBOX.has(callee.text) && !ctx.isDefined(callee.text)) return callee.text;
    }
    return null;
  };

  /** `pm.test(name, fn)`: the checks in fn count. A function with no check in it is a check that never fails. */
  const pmTest = (call: SyntaxNode, state: State): void => {
    facts.checks += 1;
    const fn = argumentsOf(call).at(-1);
    const before = facts.assertions.length;
    // `pm.test(name, function (done) {...})` waits until done() is called, so a callback that calls it always runs.
    const done = fn && isFunction(fn) ? (fn.childForFieldName('parameters')?.namedChildren[0] ?? fn.childForFieldName('parameter'))?.text : undefined;
    if (done) finishers.add(done);
    if (fn && isFunction(fn)) walk(fn.childForFieldName('body')!, state);
    if (done) finishers.delete(done);
    else if (fn?.type === 'identifier' && (ctx.isHelper(fn.text) || !ctx.isDefined(fn.text))) add(make(call, state, { kind: 'other', library: 'helper', viaHelper: fn.text }));
    if (facts.assertions.length > before) return;
    const unknown = fn && isFunction(fn) ? callsUnknown(fn.childForFieldName('body')!) : null;
    if (unknown) add(make(call, state, { kind: 'other', library: 'helper', viaHelper: unknown }));
    else add(make(call, state, { kind: 'other', library: 'postman', matcher: `${V.PM}.${V.TEST_MEMBER}`, complete: false }));
  };

  /** Classifies a chain. True when the node was handled and needs no further walk. */
  const classify = (top: SyntaxNode, state: State): boolean => {
    const steps = chainOf(top);
    if (!steps) return false;
    const [root, ...rest] = steps as [Step, ...Step[]];
    const dotted = steps.map((step) => step.name).join('.');
    if (root.name === V.PM && rest[0]?.name === V.TEST_MEMBER) {
      if (rest.length === 1 && rest[0].call) {
        pmTest(rest[0].call, state);
        return true;
      }
      if (rest.length === 2 && rest[1]!.name === V.SKIP_MEMBER && rest[1]!.call) {
        facts.skippedChecks += 1;
        return true;
      }
    }
    if (root.name === V.PM && rest[0]?.name === V.EXPECT_MEMBER) {
      if (rest[0].call) {
        const found = chai(top, state, argumentsOf(rest[0].call)[0] ?? null, rest.slice(1));
        if (found) add(found);
        return found !== null;
      }
      if (rest[1]?.name === V.FAIL_MEMBER && rest[1].call) {
        add(make(top, state, { kind: 'fail-call', library: 'chai', matcher: `${V.PM}.${V.EXPECT_MEMBER}.${V.FAIL_MEMBER}` }));
        return true;
      }
    }
    if (root.name === V.PM && rest[0]?.name === V.RESPONSE && !rest[0].call && includes(V.RESPONSE_STARTS, rest[1]?.name) && !rest[1]!.call) {
      const found = response(top, state, rest[0].node, rest.slice(1));
      if (found) add(found);
      return found !== null;
    }
    if (top.type !== 'call_expression') return false;
    if (includes(V.SKIP_REQUEST_CALLS, dotted)) facts.skips.push({ span: span(top), guarded: state.cond || state.other });
    const name = calleeName(top);
    if (name !== null && ctx.isHelper(name)) {
      add(make(top, state, { kind: 'other', library: 'helper', viaHelper: name }));
      return true;
    }
    return false;
  };

  const tryBlock = (node: SyntaxNode, state: State): void => {
    const before = facts.assertions.length;
    walk(node.childForFieldName('body')!, state);
    const assertionsInside = facts.assertions.length - before;
    const handler: HandlerFacts = { rethrows: false, fails: false, asserts: false };
    const body = node.childForFieldName('handler')?.childForFieldName('body');
    if (body) walk(body, { ...state, other: true, handler });
    // A JavaScript catch catches every error, chai's AssertionError included.
    if (body) {
      facts.tryBlocks.push({
        span: span(node), kind: 'try-catch', assertionsInside, catches: ['*'], catchesAssertionFailures: true,
        handlerRethrows: handler.rethrows, handlerFails: handler.fails, handlerAsserts: handler.asserts,
      });
    }
    const finalizer = node.childForFieldName('finalizer');
    if (finalizer) walk(finalizer, state);
  };

  const walk = (node: SyntaxNode, state: State): void => {
    const field = (name: string): SyntaxNode | null => node.childForFieldName(name);
    const branch = (part: SyntaxNode | null, change: Partial<State>): void => {
      if (part) walk(part, { ...state, ...change });
    };
    if (node.type === 'comment' || LOCAL_DECLARATIONS.has(node.type)) return; // a function is read through its calls
    if (isFunction(node)) {
      if (node.parent?.type === 'variable_declarator' || node.parent?.type === 'pair') return;
      const finishes = finishers.size > 0 && node.descendantsOfType('call_expression').some((call) => call!.childForFieldName('function')?.type === 'identifier' && finishers.has(call!.childForFieldName('function')!.text));
      return branch(field('body'), finishes ? {} : { other: true, callback: true });
    }
    if (node.type === 'method_definition') return;
    if (node.type === 'if_statement') {
      branch(field('condition'), {});
      branch(field('consequence'), { cond: true });
      return branch(field('alternative'), { cond: true });
    }
    if (node.type === 'switch_statement') {
      branch(field('value'), {});
      return branch(field('body'), { cond: true });
    }
    if (node.type === 'ternary_expression') {
      branch(field('condition'), {});
      branch(field('consequence'), { other: true });
      return branch(field('alternative'), { other: true });
    }
    if (node.type === 'binary_expression' && SHORT_CIRCUIT.has(field('operator')?.text ?? '')) {
      branch(field('left'), {});
      return branch(field('right'), { other: true });
    }
    if (LOOPS.has(node.type)) {
      // A loop on the clock with nothing in it waits: `while (Date.now() - start < 3000) {}`.
      const condition = field('condition');
      if (condition && isEmptyBody(field('body')) && V.CLOCK_READS.some((read) => condition.text.replace(/\s+/g, ' ').includes(read))) {
        facts.waits.push({ span: span(node), text: clipText(node.text), kind: 'fixed-sleep', ms: onlyNumber(condition) });
      }
      for (const child of node.namedChildren) branch(child, child.id === field('body')?.id ? { other: true } : {});
      return;
    }
    if (node.type === 'try_statement') return tryBlock(node, state);
    if (node.type === 'throw_statement') {
      if (state.handler) state.handler.rethrows = true;
      else if (!state.callback) add(make(node, state, { kind: 'fail-call', library: 'throw', matcher: 'throw' }));
    }
    if (node.type === 'assignment_expression') {
      const left = field('left');
      const target = left?.type === 'subscript_expression' || left?.type === 'member_expression' ? left.childForFieldName('object') : null;
      if (target?.type === 'identifier' && target.text === V.LEGACY_TESTS) {
        add(legacy(node, state, field('right')!));
        return;
      }
    }
    if (node.type === 'call_expression' && field('function')?.type === 'identifier' && includes(V.TIMER_FUNCTIONS, field('function')!.text)) {
      const args = argumentsOf(node);
      facts.waits.push({ span: span(node), text: clipText(node.text), kind: 'fixed-sleep', ms: numberValue(args[1] ? unwrap(args[1]) : null) });
    }
    if ((node.type === 'call_expression' || node.type === 'member_expression') && isTop(node) && classify(node, state)) return;
    for (const child of node.namedChildren) walk(child, state);
  };

  walk(root, { cond: false, other: false, callback: false, handler: null });
  return facts;
}

/** Functions a script defines: `function f() {}`, `const f = () => {}`, `{ f: function () {} }`, `{ f() {} }`. */
export function definedFunctions(root: SyntaxNode): Map<string, SyntaxNode> {
  const found = new Map<string, SyntaxNode>();
  for (const node of root.descendantsOfType(['function_declaration', 'variable_declarator', 'pair', 'method_definition', 'assignment_expression'])) {
    const name = node!.type === 'variable_declarator' ? node!.childForFieldName('name')
      : node!.type === 'pair' ? node!.childForFieldName('key')
        : node!.type === 'assignment_expression' ? node!.childForFieldName('left') : node!.childForFieldName('name');
    const body = node!.type === 'function_declaration' || node!.type === 'method_definition' ? node : node!.childForFieldName(node!.type === 'assignment_expression' ? 'right' : 'value');
    if (!name || !body || (body.type !== 'function_declaration' && body.type !== 'method_definition' && !isFunction(body))) continue;
    const key = name.type === 'member_expression' ? name.childForFieldName('property')?.text : name.text.replace(/^['"]|['"]$/g, '');
    if (key && !found.has(key)) found.set(key, body);
  }
  return found;
}
