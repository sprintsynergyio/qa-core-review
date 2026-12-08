// k6 scripts: from a JS/TS syntax tree to the normalized model (SPEC.md Section 9.4, `perf`).
//
// A scenario function (the default function, or one named by a scenario's `exec`) is a
// `load-scenario` test. `setup` and `teardown` are hooks. Each named check of `check(res, {...})`
// is an assertion, and so is each threshold in `options.thresholds`, on every scenario it
// covers: a threshold fails the run, which a check alone never does. `sleep()` is pacing.
import { clipText, emptyTest } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import { selectorStrategy } from '../../model/selectors.js';
import type { Capability, NAssertion, NExpr, NFile, NHook, NImport, NSelector, NTest, NWait } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import type { AdapterContext, HelperDef, ParsedFile, SourceFile } from '../types.js';
import { calleeName, numberValue, toExpr, unwrap, type Env } from '../js/expr.js';
import { readImports, readSuppressions } from '../js/normalize.js';
import { argumentsOf, isFunction, memberChain, stringValue, tokensOf } from '../js/syntax.js';
import { TEST_ID_ATTRIBUTES } from '../js/vocab.js';
import {
  ASYNC_CHECK_MODULE, ASYNC_METHODS, BROWSER_MODULES, HTTP_BATCH, HTTP_MODULE, RESPONSE_FIELDS, BROWSER_SLEEPS, BROWSER_WAITS, CHECK, CHECK_LIBRARY, CHECKS_METRIC, DEFAULT_FUNCTION, EXEC, FAIL, GROUP,
  K6_CORE, K6_MODULE, LIFECYCLE, OPTIONS, PAGE_ACTIONS, PAGE_FACTORY, PAGE_NAME, SCENARIO_TAG, SCENARIOS, SELECTOR_CALLS, SLEEP, STATUS_FIELD,
  THRESHOLD_FIELD, THRESHOLD_LIBRARY, THRESHOLDS, TIMINGS,
} from './vocab.js';

/** What the adapter fills in for a k6 script. `selectors` only for browser scripts. */
export const K6_CAPABILITIES: Capability[] = ['tests', 'hooks', 'assertions', 'assertion-operands', 'waits', 'selectors', 'body-hash', 'helpers', 'reachability'];

type K6Function = typeof CHECK | typeof FAIL | typeof SLEEP | typeof GROUP;
const K6_FUNCTIONS: readonly string[] = [CHECK, FAIL, SLEEP, GROUP];
const LOOPS = new Set(['for_statement', 'for_in_statement', 'while_statement', 'do_statement']);
const TERMINATORS = new Set(['return_statement', 'throw_statement', 'break_statement', 'continue_statement']);
const SHORT_CIRCUIT = new Set(['&&', '||', '??']);
const EQUALITY: Readonly<Record<string, boolean>> = { '===': false, '==': false, '!==': true, '!=': true };
const ORDER = new Set(['<', '<=', '>', '>=']);
const includes = (list: readonly string[], value: string | null | undefined): boolean => value != null && list.includes(value);

/** The k6 names a script imports, and whether it drives a browser. */
export interface K6Names {
  /** Local name to k6 function: `check`, or `verify` for `import { check as verify } from 'k6'`. */
  functions: Map<string, K6Function>;
  /** `k6` in `import * as k6 from 'k6'`. */
  namespaces: Set<string>;
  /** The local name of the jslib `check` that awaits async predicates. */
  asyncCheck: string | null;
  browser: boolean;
  /** Local names of the k6/http module: `http` in `import http from 'k6/http'`. */
  http: Set<string>;
}

export function k6Names(root: SyntaxNode): K6Names {
  const names: K6Names = { functions: new Map(), namespaces: new Set(), asyncCheck: null, browser: false, http: new Set() };
  for (const statement of root.namedChildren.filter((node) => node.type === 'import_statement')) {
    const source = stringValue(statement.childForFieldName('source')) ?? '';
    if (includes(BROWSER_MODULES, source)) names.browser = true;
    const clause = statement.namedChildren.find((node) => node.type === 'import_clause');
    if (source === HTTP_MODULE) for (const local of clause?.descendantsOfType('identifier') ?? []) if (local!.parent?.type !== 'import_specifier') names.http.add(local!.text);
    for (const part of statement.descendantsOfType(['import_specifier', 'namespace_import'])) {
      if (part!.type === 'namespace_import') {
        if (source === K6_CORE) names.namespaces.add(part!.namedChildren[0]!.text);
        continue;
      }
      const imported = part!.childForFieldName('name')!.text;
      const local = part!.childForFieldName('alias')?.text ?? imported;
      if (source === K6_CORE && K6_FUNCTIONS.includes(imported)) names.functions.set(local, imported as K6Function);
      if (ASYNC_CHECK_MODULE.test(source) && imported === CHECK) names.asyncCheck = local;
    }
  }
  return names;
}

/** Which k6 function a call is, if any. */
function k6Call(call: SyntaxNode, names: K6Names): K6Function | null {
  const callee = call.childForFieldName('function');
  if (callee?.type === 'identifier') return names.functions.get(callee.text) ?? null;
  const chain = memberChain(callee);
  return chain && chain.members.length === 1 && names.namespaces.has(chain.root) && K6_FUNCTIONS.includes(chain.members[0]!) ? chain.members[0] as K6Function : null;
}

const isAsyncCheck = (call: SyntaxNode, names: K6Names): boolean => names.asyncCheck !== null && call.childForFieldName('function')?.text === names.asyncCheck;
const isAsync = (fn: SyntaxNode): boolean => fn.children.some((child) => child.type === 'async');

/** The value a declaration or an `export default` gives, when it is a function. */
function functionOf(node: SyntaxNode | null | undefined): SyntaxNode | null {
  const value = node ? unwrap(node) : null;
  return value && (isFunction(value) || value.type === 'function_declaration' || value.type === 'generator_function_declaration') ? value : null;
}

/** A property key as text: `exec`, `'exec'`, `"http_req_duration{scenario:browse}"`. Null for a computed key. */
function keyOf(pair: SyntaxNode): string | null {
  const key = pair.childForFieldName('key');
  if (!key) return null;
  return key.type === 'string' ? stringValue(key) : key.type === 'property_identifier' || key.type === 'number' ? key.text : null;
}

/** The pairs of an object literal by key, and whether something in it cannot be read (a spread, a computed key). */
function readObject(node: SyntaxNode | null): { pairs: Map<string, SyntaxNode>; open: boolean } | null {
  const value = node ? unwrap(node) : null;
  if (value?.type !== 'object') return null;
  const pairs = new Map<string, SyntaxNode>();
  let open = false;
  for (const child of value.namedChildren) {
    if (child.type === 'pair' && keyOf(child) !== null) pairs.set(keyOf(child)!, child);
    else if (child.type !== 'comment') open = true;
  }
  return { pairs, open };
}

interface Script {
  /** Exported functions by exported name ('default' for the default export), with the node to report at. */
  exported: Map<string, { fn: SyntaxNode; at: SyntaxNode }>;
  /** Every function declared at the top level, by local name. */
  local: Map<string, SyntaxNode>;
  /** The exported `options` value; null when there is none; 'opaque' when it comes from elsewhere. */
  options: SyntaxNode | null | 'opaque';
}

function readScript(root: SyntaxNode): Script {
  const script: Script = { exported: new Map(), local: new Map(), options: null };
  const clauses: Array<[string, string]> = [];
  const declare = (declaration: SyntaxNode, exported: SyntaxNode | null): void => {
    if (declaration.type === 'function_declaration' || declaration.type === 'generator_function_declaration') {
      const name = declaration.childForFieldName('name')!.text;
      script.local.set(name, declaration);
      if (exported) script.exported.set(name, { fn: declaration, at: exported });
      return;
    }
    if (declaration.type !== 'lexical_declaration' && declaration.type !== 'variable_declaration') return;
    for (const declarator of declaration.namedChildren.filter((node) => node.type === 'variable_declarator')) {
      const name = declarator.childForFieldName('name')?.text ?? '';
      const value = declarator.childForFieldName('value');
      const fn = functionOf(value);
      if (fn) script.local.set(name, fn);
      if (exported && fn) script.exported.set(name, { fn, at: exported });
      if (exported && name === OPTIONS) script.options = value;
    }
  };
  for (const node of root.namedChildren) {
    if (node.type !== 'export_statement') {
      declare(node, null);
      continue;
    }
    const isDefault = node.children.some((child) => child.type === 'default');
    const declaration = node.childForFieldName('declaration');
    const clause = node.namedChildren.find((child) => child.type === 'export_clause');
    if (isDefault) {
      const value = node.childForFieldName('value') ?? declaration;
      const fn = functionOf(value) ?? (value?.type === 'identifier' ? script.local.get(value.text) ?? null : null);
      if (fn) script.exported.set(DEFAULT_FUNCTION, { fn, at: node });
    } else if (declaration) {
      declare(declaration, node);
    } else if (clause) {
      const from = node.childForFieldName('source');
      for (const specifier of clause.namedChildren.filter((child) => child.type === 'export_specifier')) {
        const local = specifier.childForFieldName('name')!.text;
        const name = specifier.childForFieldName('alias')?.text ?? local;
        if (from) {
          if (name === OPTIONS) script.options = 'opaque';
        } else clauses.push([name, local]);
      }
    }
  }
  // `export { checkout }` names a function declared anywhere in the file, and `export { options }` a value declared above.
  for (const [name, local] of clauses) {
    const fn = script.local.get(local);
    if (fn) script.exported.set(name, { fn, at: fn });
    if (name === OPTIONS) {
      const declarator = root.descendantsOfType('variable_declarator').find((node) => node!.childForFieldName('name')?.text === local && node!.parent?.parent?.type === 'program');
      script.options = declarator?.childForFieldName('value') ?? 'opaque';
    }
  }
  return script;
}

interface Threshold { assertion: NAssertion; metric: string; scenario: string | null }

/** `p(95)<500`: the aggregation, the operator and the limit. Null when the text is not in that form. */
function parseThreshold(expression: string): { aggregation: string; operator: string; limit: string } | null {
  const match = /^\s*([a-z]+(?:\(\s*[\d.]+\s*\))?)\s*(<=|>=|<|>|===|==|!==|!=)\s*(-?\d+(?:\.\d+)?)\s*$/i.exec(expression);
  return match ? { aggregation: match[1]!.replace(/\s+/g, ''), operator: match[2]!, limit: match[3]! } : null;
}

function thresholdAssertion(node: SyntaxNode, key: string, metric: string, expression: string | null): NAssertion {
  const parsed = expression === null ? null : parseThreshold(expression);
  const operand = (text: string, kind: NExpr['kind']): NExpr => ({ text, normalized: text, kind, isLocator: false, isCount: false, isMock: false });
  const assertion: NAssertion = {
    span: spanOfNode(node), text: clipText(`${key}: ${node.text}`), kind: 'other', library: THRESHOLD_LIBRARY,
    actual: parsed ? operand(parsed.aggregation, parsed.aggregation.includes('(') ? 'call' : 'identifier') : null,
    expected: parsed ? { ...operand(parsed.limit, 'literal'), literal: { type: 'number', value: parsed.limit } } : null,
    matcher: metric, negated: false, soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null,
  };
  if (parsed && ORDER.has(parsed.operator)) Object.assign(assertion, { kind: 'comparison', operator: parsed.operator });
  else if (parsed) Object.assign(assertion, { kind: 'equality', negated: EQUALITY[parsed.operator] ?? false });
  return assertion;
}

/** Every threshold of `options.thresholds`. A value that is not written out (`thresholds: shared`) is one threshold of unknown form. */
function readThresholds(value: SyntaxNode): Threshold[] {
  const object = readObject(value);
  if (!object) return [{ assertion: thresholdAssertion(value, THRESHOLDS, THRESHOLDS, null), metric: THRESHOLDS, scenario: null }];
  const found: Threshold[] = [];
  for (const [key, pair] of object.pairs) {
    const metric = key.replace(/\{.*$/, '').trim();
    const scenario = new RegExp(`[{,]\\s*${SCENARIO_TAG}\\s*:\\s*([^,}]+)`).exec(key)?.[1]?.trim() ?? null;
    const list = unwrap(pair.childForFieldName('value')!);
    for (const item of list.type === 'array' ? list.namedChildren.filter((node) => node.type !== 'comment') : [list]) {
      const field = readObject(item)?.pairs.get(THRESHOLD_FIELD)?.childForFieldName('value') ?? null;
      const text = stringValue(field ?? item);
      found.push({ assertion: thresholdAssertion(item, key, metric, text), metric, scenario });
    }
  }
  return found;
}

/** The value a check predicate gives: its expression body, or the expression of its last top-level return. */
function returned(fn: SyntaxNode): SyntaxNode | null {
  const body = fn.childForFieldName('body');
  if (body?.type !== 'statement_block') return body;
  const last = body.namedChildren.filter((node) => node.type === 'return_statement').at(-1);
  return last?.namedChildren[0] ?? null;
}

/** Facts about the names in a body: pages, locators and the parameter of a check predicate. */
interface Scope {
  env: Env;
  pages: Set<string>;
  /** Names that hold a k6 response, and names that hold the list `http.batch` gives. */
  responses: Set<string>;
  batches: Set<string>;
}

/** True when the expression is a k6 response: an HTTP call, a name that holds one, or an item of a batch. */
function isResponse(node: SyntaxNode, scope: Scope, names: K6Names): boolean {
  const expr = unwrap(node);
  if (expr.type === 'identifier') return scope.responses.has(expr.text);
  if (expr.type === 'subscript_expression') return scope.batches.has(unwrap(expr.childForFieldName('object')!).text);
  const chain = expr.type === 'call_expression' ? memberChain(expr.childForFieldName('function')) : null;
  return chain !== null && chain.members.length === 1 && names.http.has(chain.root) && chain.members[0] !== HTTP_BATCH;
}

/** The first parameter of a function: `r` in `(r) => ...`, also when TypeScript wraps it (`(r: RefinedResponse) => ...`). */
function firstParameter(fn: SyntaxNode): SyntaxNode | null {
  const first = fn.childForFieldName('parameters')?.namedChildren[0] ?? fn.childForFieldName('parameter');
  return first?.type === 'required_parameter' || first?.type === 'optional_parameter' ? first.childForFieldName('pattern') : first ?? null;
}

/** The assertion of one named check. `subjectIsLocator`: the value the check is about is a locator. */
function checkAssertion(entry: SyntaxNode, value: SyntaxNode, scope: Scope, subject: { locator: boolean; response: boolean }, coreCheck: boolean): Omit<NAssertion, 'guarded' | 'reachable'> {
  const made = predicateAssertion(entry, value, scope, subject.locator, coreCheck);
  // `(r) => r` and `(r) => r.status !== undefined` on a response: k6 always gives both.
  const parameter = isFunction(value) || value.type === 'method_definition' ? firstParameter(value) : null;
  const present = parameter?.type === 'identifier' && subject.response ? [parameter.text, ...RESPONSE_FIELDS.map((field) => `${parameter.text}.${field}`)] : [];
  if (made.actual && present.includes(made.actual.normalized)) made.actual.alwaysPresent = true;
  return made;
}

function predicateAssertion(entry: SyntaxNode, value: SyntaxNode, scope: Scope, subjectIsLocator: boolean, coreCheck: boolean): Omit<NAssertion, 'guarded' | 'reachable'> {
  const fn = isFunction(value) || value.type === 'method_definition' ? value : null;
  const parameter = fn ? firstParameter(fn) : null;
  const env: Env = { ...scope.env, locators: new Set(scope.env.locators) };
  if (parameter?.type === 'identifier' && subjectIsLocator) env.locators.add(parameter.text);
  let expr = fn ? returned(fn) : value;
  // A promise is always truthy. k6's own `check` does not wait for it, so an async predicate, or one that gives back an unawaited browser call, always passes.
  let promise = fn !== null && isAsync(fn) && coreCheck;
  if (expr && unwrap(expr).type === 'call_expression' && includes(ASYNC_METHODS, calleeName(unwrap(expr))) && expr.type !== 'await_expression' && scope.env.playwright) promise = true;
  const base: Omit<NAssertion, 'guarded' | 'reachable'> = {
    span: spanOfNode(entry), text: clipText(entry.text), kind: 'other', library: CHECK_LIBRARY, actual: null, expected: null, matcher: null,
    negated: false, soft: true, complete: true, awaited: promise ? 'no' : 'not-needed', viaHelper: null,
  };
  if (!expr) return base;
  expr = unwrap(expr);
  // The first response timing the predicate reads (`r.timings.duration`) names the metric it is about.
  const timing = [expr, ...expr.descendantsOfType('member_expression')].map((node) => memberChain(node!)).find((chain) => chain && chain.members.length >= 2 && chain.members.at(-2) === 'timings' && TIMINGS[chain.members.at(-1)!]);
  const matcher = timing ? TIMINGS[timing.members.at(-1)!]! : null;
  if (expr.type === 'binary_expression') {
    const operator = expr.childForFieldName('operator')!.text;
    const left = expr.childForFieldName('left')!;
    const right = expr.childForFieldName('right')!;
    if (SHORT_CIRCUIT.has(operator)) return { ...base, actual: toExpr(expr, env), matcher };
    const both = { ...base, actual: toExpr(left, env), expected: toExpr(right, env), matcher };
    if (ORDER.has(operator)) return { ...both, kind: 'comparison', operator: operator as NAssertion['operator'] & string };
    if (!(operator in EQUALITY)) return { ...both, kind: 'other' };
    const negated = EQUALITY[operator]!;
    if (both.expected.literal?.type === 'null' || both.actual.literal?.type === 'null') return { ...both, kind: 'nullness', negated };
    const status = memberChain(unwrap(left))?.members.at(-1) === STATUS_FIELD ? numberValue(unwrap(right)) : null;
    return status !== null ? { ...both, kind: 'status', negated, statusCodes: [status] } : { ...both, kind: 'equality', negated };
  }
  if (expr.type === 'unary_expression' && expr.childForFieldName('operator')?.text === '!') {
    const argument = unwrap(expr.childForFieldName('argument')!);
    // `!!r` is `r` as a boolean.
    const twice = argument.type === 'unary_expression' && argument.childForFieldName('operator')?.text === '!';
    return { ...base, kind: 'truthiness', negated: !twice, actual: toExpr(twice ? argument.childForFieldName('argument')! : argument, env) };
  }
  // `(r) => r.status = 200` gives back the value it assigns, whatever the response is.
  if (expr.type === 'assignment_expression') return { ...base, kind: 'truthiness', actual: toExpr(expr.childForFieldName('right')!, env) };
  if (expr.type === 'call_expression' && calleeName(expr) === 'includes' && argumentsOf(expr).length === 1) {
    return { ...base, kind: 'contains', actual: toExpr(expr.childForFieldName('function')!.childForFieldName('object')!, env), expected: toExpr(argumentsOf(expr)[0]!, env) };
  }
  // A browser call that gives a promise is a check on the page that is never waited for. Any other value is checked for being truthy.
  return { ...base, kind: promise && expr.type === 'call_expression' ? 'ui-state' : 'truthiness', actual: toExpr(expr, env) };
}

interface Flow { cond: boolean; other: boolean; callback: boolean }
interface BodyFacts { assertions: NAssertion[]; waits: NWait[]; selectors: NSelector[] }

/** False when an unconditional return, throw or `fail()` comes before the node in one of its blocks. */
function isReachable(node: SyntaxNode, body: SyntaxNode, names: K6Names): boolean {
  for (let current = node; current.id !== body.id && current.parent; current = current.parent) {
    if (current.parent.type !== 'statement_block') continue;
    for (const sibling of current.parent.namedChildren) {
      if (sibling.id === current.id) break;
      if (TERMINATORS.has(sibling.type)) return false;
      const call = sibling.type === 'expression_statement' && sibling.namedChildren[0] ? unwrap(sibling.namedChildren[0]) : null;
      if (call?.type === 'call_expression' && k6Call(call, names) === FAIL) return false;
    }
  }
  return true;
}

interface ReadContext { names: K6Names; isHelper(name: string): boolean; testIdAttributes: readonly string[] }

/** Reads what a scenario or a hook checks, waits for and selects. */
function readBody(body: SyntaxNode, ctx: ReadContext, scope: Scope): BodyFacts {
  const facts: BodyFacts = { assertions: [], waits: [], selectors: [] };
  const { names } = ctx;
  const flags = (flow: Flow, node: SyntaxNode, failCall = false): Pick<NAssertion, 'guarded' | 'reachable'> => ({
    // The condition of `if (res.status !== 200) fail(...)` is the check itself.
    guarded: failCall ? flow.other : flow.cond || flow.other, reachable: isReachable(node, body, names),
  });
  const entry = { at: (node: SyntaxNode) => ({ span: spanOfNode(node), text: clipText(node.text) }) };

  const onCall = (call: SyntaxNode, flow: Flow): boolean => {
    const which = k6Call(call, names);
    const args = argumentsOf(call);
    if (which === CHECK || isAsyncCheck(call, names)) {
      const subject = args[0];
      const about = { locator: subject !== undefined && toExpr(subject, scope.env).isLocator, response: subject !== undefined && isResponse(subject, scope, names) };
      const sets = args[1] ? unwrap(args[1]) : null;
      const core = which === CHECK;
      const awaited = call.parent?.type === 'await_expression';
      const items = sets?.type === 'object' ? sets.namedChildren.filter((node) => node.type !== 'comment') : sets ? [sets] : [];
      for (const item of items) {
        const value = item.type === 'pair' ? item.childForFieldName('value')! : item;
        const made = item.type === 'spread_element' || sets?.type !== 'object'
          ? { ...entry.at(item), kind: 'other' as const, library: CHECK_LIBRARY, actual: null, expected: null, matcher: null, negated: false, soft: true, complete: true, awaited: 'not-needed' as const, viaHelper: null }
          : checkAssertion(item, value, scope, about, core);
        // The jslib check waits for async predicates, when the check itself is awaited.
        if (!core && made.awaited !== 'not-needed') made.awaited = awaited ? 'yes' : 'no';
        if (!core && isFunction(value) && isAsync(value)) made.awaited = awaited ? 'yes' : 'no';
        facts.assertions.push({ ...made, ...flags(flow, call) });
      }
      return true;
    }
    if (which === FAIL) facts.assertions.push({ ...entry.at(call), kind: 'fail-call', library: K6_CORE, actual: null, expected: null, matcher: FAIL, negated: false, soft: false, complete: true, awaited: 'not-needed', viaHelper: null, ...flags(flow, call, true) });
    if (which === SLEEP) {
      const seconds = args[0] ? numberValue(unwrap(args[0])) : null;
      facts.waits.push({ ...entry.at(call), kind: 'pacing', ms: seconds === null ? null : Math.round(seconds * 1000) });
    }
    const name = calleeName(call);
    const callee = call.childForFieldName('function')!;
    const object = callee.type === 'member_expression' ? unwrap(callee.childForFieldName('object')!) : null;
    if (!which && name && (callee.type === 'identifier' || callee.type === 'member_expression') && ctx.isHelper(name)) {
      facts.assertions.push({ ...entry.at(call), kind: 'other', library: CHECK_LIBRARY, actual: null, expected: null, matcher: null, negated: false, soft: true, complete: true, awaited: 'not-needed', viaHelper: name, ...flags(flow, call) });
    }
    if (names.browser && object) {
      if (includes(BROWSER_SLEEPS, name)) facts.waits.push({ ...entry.at(call), kind: 'fixed-sleep', ms: args[0] ? numberValue(unwrap(args[0])) : null });
      else if (includes(BROWSER_WAITS, name)) facts.waits.push({ ...entry.at(call), kind: 'condition', ms: null });
      const onPage = object.type === 'identifier' && scope.pages.has(object.text);
      const value = args[0] && (args[0].type === 'string' || args[0].type === 'template_string') ? stringValue(args[0]) : null;
      const onLocator = onPage || (object.type === 'identifier' ? scope.env.locators.has(object.text) : toExpr(object, scope.env).isLocator);
      if (value !== null && !value.includes('${') && ((includes(SELECTOR_CALLS, name) && onLocator) || (includes(PAGE_ACTIONS, name) && onPage))) {
        facts.selectors.push({ ...entry.at(call), api: name!, strategy: selectorStrategy(value, ctx.testIdAttributes), value });
      }
    }
    return false;
  };

  const walk = (node: SyntaxNode, flow: Flow): void => {
    const field = (name: string): SyntaxNode | null => node.childForFieldName(name);
    const branch = (part: SyntaxNode | null, change: Partial<Flow>): void => {
      if (part) walk(part, { ...flow, ...change });
    };
    if (node.type === 'comment' || node.type === 'function_declaration') return;
    if (isFunction(node)) {
      if (node.parent?.type === 'variable_declarator') return; // a local helper is read through its calls
      const owner = node.parent?.type === 'arguments' ? node.parent.parent! : null;
      return branch(field('body'), owner && k6Call(owner, names) === GROUP ? {} : { other: true, callback: true });
    }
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
      for (const child of node.namedChildren) branch(child, child.id === field('body')?.id ? { other: true } : {});
      return;
    }
    if (node.type === 'catch_clause') return branch(field('body'), { other: true });
    if (node.type === 'throw_statement' && !flow.callback) {
      facts.assertions.push({ ...entry.at(node), kind: 'fail-call', library: 'throw', actual: null, expected: null, matcher: 'throw', negated: false, soft: false, complete: true, awaited: 'not-needed', viaHelper: null, ...flags(flow, node, true) });
    }
    if (node.type === 'call_expression' && onCall(node, flow)) return;
    for (const child of node.namedChildren) walk(child, flow);
  };
  walk(body, { cond: false, other: false, callback: false });
  const byEnd = (a: { span: NWait['span'] }, b: typeof a): number => a.span.endLine - b.span.endLine || a.span.endColumn - b.span.endColumn;
  facts.waits.sort(byEnd);
  return facts;
}

/** Pages and locators named in a body: `const page = await browser.newPage()`, `const title = page.locator('h1')`. */
function learnScope(body: SyntaxNode, names: K6Names, outer?: Scope): Scope {
  const scope: Scope = {
    env: { locators: new Set(outer?.env.locators), counts: new Set(), mocks: new Set(), playwright: names.browser, webdriverio: false },
    pages: new Set(outer?.pages ?? [PAGE_NAME]), responses: new Set(outer?.responses), batches: new Set(outer?.batches),
  };
  for (const declarator of body.descendantsOfType('variable_declarator')) {
    const name = declarator!.childForFieldName('name');
    const value = declarator!.childForFieldName('value');
    if (name?.type !== 'identifier' || !value) continue;
    const call = unwrap(value);
    const chain = call.type === 'call_expression' ? memberChain(call.childForFieldName('function')) : null;
    if (chain && names.http.has(chain.root) && chain.members.length === 1) (chain.members[0] === HTTP_BATCH ? scope.batches : scope.responses).add(name.text);
    else if (names.browser && call.type === 'call_expression' && calleeName(call) === PAGE_FACTORY) scope.pages.add(name.text);
    else if (names.browser && toExpr(value, scope.env).isLocator) scope.env.locators.add(name.text);
  }
  return scope;
}

/** Functions of a file whose body calls `check` directly: the assertion helpers of a k6 project. */
export function collectK6Helpers(root: SyntaxNode, filePath: string): HelperDef[] {
  const names = k6Names(root);
  const script = readScript(root);
  const scenarios = new Set([...script.exported.entries()].filter(([name]) => name === DEFAULT_FUNCTION).map(([, entry]) => entry.fn.id));
  return [...script.local].filter(([, fn]) => !scenarios.has(fn.id) && fn.descendantsOfType('call_expression').some((call) => k6Call(call!, names) === CHECK || isAsyncCheck(call!, names)))
    .map(([name, fn]) => ({ name, owner: null, file: filePath, span: spanOfNode(fn) }));
}

/** A model with no tests: the file could not be parsed. */
export function unparsedK6(file: SourceFile, parseStatus: NFile['parseStatus']): NFile {
  return {
    path: file.path, language: file.language, languageHint: null, adapter: 'perf', tier: 2, runner: 'k6', libraries: [], role: 'test', parseStatus, capabilities: [],
    suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

export function normalizeK6(parsed: ParsedFile, ctx: AdapterContext): NFile {
  const { file } = parsed;
  const root = parsed.tree!.rootNode;
  const names = k6Names(root);
  const script = readScript(root);
  const imports: NImport[] = readImports(root).imports.map((entry) => ({ ...entry, framework: K6_MODULE.test(entry.source) || ASYNC_CHECK_MODULE.test(entry.source) }));

  // Which exported functions are scenarios. With no options, or options with no scenarios, it is the default function.
  const options = script.options === 'opaque' ? null : readObject(script.options);
  const opaque = script.options === 'opaque' || (script.options !== null && !options);
  const scenarioPair = options?.pairs.get(SCENARIOS) ?? null;
  const scenarioObject = scenarioPair ? readObject(scenarioPair.childForFieldName('value')) : null;
  /** Scenario name to exec name; null when the scenarios cannot be read. */
  let execs: Map<string, string> | null = new Map();
  if (scenarioPair && !scenarioObject) execs = null;
  for (const [scenario, pair] of scenarioObject?.pairs ?? []) {
    const config = readObject(pair.childForFieldName('value'));
    const exec = config?.pairs.get(EXEC)?.childForFieldName('value') ?? null;
    if (!config || (exec && stringValue(exec) === null)) execs = null;
    else execs?.set(scenario, exec ? stringValue(exec)! : DEFAULT_FUNCTION);
  }
  if (scenarioObject?.open || (options?.open && !scenarioPair) || (opaque && script.options !== null)) execs = null;
  const isScenario = (name: string): boolean => {
    if (name in LIFECYCLE) return false;
    if (execs === null) return true;
    if (!scenarioPair) return name === DEFAULT_FUNCTION;
    return [...execs.values()].includes(name);
  };

  // Thresholds. Options built elsewhere may hold some, so then nothing is known about what the scripts check.
  const thresholdsPair = options?.pairs.get(THRESHOLDS) ?? null;
  const thresholds = thresholdsPair ? readThresholds(thresholdsPair.childForFieldName('value')!) : [];
  const unknownThresholds = !thresholdsPair && (opaque || options?.open === true);

  const local = new Set(collectK6Helpers(root, file.path).map((helper) => helper.name));
  const readContext: ReadContext = {
    names, testIdAttributes: [...new Set([ctx.config.testIdAttribute, ...TEST_ID_ATTRIBUTES])],
    isHelper: (name) => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name),
  };
  const outer = learnScope(root, names);

  const tests: NTest[] = [];
  const hooks: NHook[] = [];
  const seen = new Map<string, number>();
  const entries = [...script.exported].sort(([, a], [, b]) => a.at.startIndex - b.at.startIndex);
  for (const [name, { fn, at }] of entries) {
    const body = fn.childForFieldName('body');
    if (!body) continue;
    const hook = LIFECYCLE[name];
    if (!isScenario(name) && !hook) continue;
    const facts = readBody(body, readContext, learnScope(body, names, outer));
    if (hook) {
      hooks.push({ span: spanOfNode(at), kind: hook, scope: 'file', releases: [], assertions: facts.assertions, waits: facts.waits, selectors: facts.selectors, data: [] });
      continue;
    }
    const occurrence = seen.get(name) ?? 0;
    seen.set(name, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, name, occurrence), title: name, fullTitle: name, suitePath: [], span: spanOfNode(at), bodySpan: spanOfNode(body) });
    test.kind = 'load-scenario';
    test.assertions = facts.assertions;
    test.waits = facts.waits;
    test.selectors = facts.selectors;
    test.statementCount = body.type === 'statement_block' ? body.namedChildren.filter((node) => node.type !== 'comment').length : 1;
    test.bodyHash = bodyHash(tokensOf(body));
    tests.push(test);
  }

  // A threshold holds for every scenario, unless it is tagged with one. A threshold on `checks` checks nothing in a scenario with no check.
  for (const test of tests) {
    const own = execs === null ? null : new Set([...execs].filter(([, exec]) => exec === test.title).map(([scenario]) => scenario));
    const checks = test.assertions.filter((assertion) => assertion.library === CHECK_LIBRARY);
    const covering = thresholds.filter(({ metric, scenario }) => (scenario === null || own === null || own.has(scenario)) && (metric !== CHECKS_METRIC || checks.length > 0));
    // The rate of checks is measured only when a check runs: when every check sits in a condition, so does a threshold on it.
    const onChecks = (metric: string): boolean => metric === CHECKS_METRIC && checks.every((assertion) => assertion.guarded);
    test.assertions = [...test.assertions, ...covering.map(({ assertion, metric }) => ({ ...assertion, guarded: onChecks(metric) }))];
  }

  const capabilities = K6_CAPABILITIES.filter((capability) => (capability !== 'selectors' || names.browser)
    && !(unknownThresholds && (capability === 'assertions' || capability === 'assertion-operands' || capability === 'helpers' || capability === 'reachability')));
  return {
    path: file.path, language: file.language, languageHint: null, adapter: 'perf', tier: 2, runner: 'k6', libraries: [],
    role: tests.length > 0 || script.options !== null ? 'test' : 'support', parseStatus: parsed.parseStatus, capabilities,
    suites: [], tests, fileHooks: hooks, fileMocks: [], fileResources: [], imports, subject: null, suppressions: readSuppressions(root),
  };
}
