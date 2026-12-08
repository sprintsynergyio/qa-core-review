// JMeter test plans: from a .jmx file to the normalized model (SPEC.md Section 9.4, `perf`).
//
// Each enabled or disabled thread group is a `load-scenario` test; setUp and tearDown thread
// groups are hooks. An element's children are in the `hashTree` that follows it. An assertion,
// a timer or a CSV Data Set applies to the samplers in its scope: those of its parent, so one at
// the top of the plan applies to every thread group. A disabled element and all that is below it
// does not run, so a disabled assertion checks nothing.
import { createHash } from 'node:crypto';
import { clipText, emptyTest } from '../../model/build.js';
import { testId } from '../../model/hash.js';
import type { Capability, NAssertion, NExpr, NFile, NHook, NTest, NWait } from '../../model/types.js';
import type { SourceFile } from '../types.js';
import {
  ASSERTIONS, AUTOSTOP, BEANSHELL_SCRIPT, AUTOSTOP_ERROR_RATE, AUTOSTOP_LIBRARY, AUTOSTOP_RESPONSE_TIME, COMMENTS, CONDITIONAL_CONTROLLERS, CSV_DATA_SET, DURATION_CRITERION,
  DURATION_LIMIT, ENABLED, ERROR_RATE_CRITERION, FLOW_ACTION, FLOW_CONTROL, FLOW_DURATION, FLOW_PAUSE, FLOW_STOPS, HASH_TREE, HOOK_THREAD_GROUPS, JMETER_LIBRARY,
  JMX_ROOT, JSON_EXPECTED, JSON_INVERT, JSON_NULL, JSON_PATH, JSON_VALIDATE, MATCH_BITS, PLUGIN_JSON_ASSERTION, RESPONSE_CODE_FIELD, RESPONSE_FIELD, RESPONSE_PATTERNS, RESPONSE_TYPE,
  SAMPLER, SCRIPT, SCRIPT_ELAPSED, SCRIPT_FAILS, SIZE_LIMIT, SIZE_OPERATOR, SIZE_OPERATORS, TEST_NAME, TEST_PLAN, THREAD_GROUPS, TIMER_DELAY, TIMERS,
} from './vocab.js';
import { readXml, type XmlElement } from './xml.js';

/** What the adapter fills in for a JMeter test plan. */
export const JMX_CAPABILITIES: Capability[] = ['tests', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'body-hash', 'reachability'];

const includes = (list: readonly string[], value: string): boolean => list.includes(value);

/** A plan element with the children of the hashTree that follows it. */
interface Node { element: XmlElement; children: Node[]; tree: XmlElement | null }

function nodesOf(tree: XmlElement): Node[] {
  const nodes: Node[] = [];
  tree.children.forEach((element, index) => {
    if (element.name === HASH_TREE) return;
    const next = tree.children[index + 1];
    const subtree = next?.name === HASH_TREE ? next : null;
    nodes.push({ element, tree: subtree, children: subtree ? nodesOf(subtree) : [] });
  });
  return nodes;
}

/** The value of a property: `<stringProp name="x">value</stringProp>`, also inside `<collectionProp>`. Null when there is none. */
function prop(element: XmlElement, name: string): string | null {
  return element.children.find((child) => child.attributes.name === name && child.name !== 'elementProp')?.text.trim() ?? null;
}

const enabled = (element: XmlElement): boolean => element.attributes[ENABLED] !== 'false';
const titleOf = (element: XmlElement): string => element.attributes[TEST_NAME] ?? element.name;
const at = (element: XmlElement): Pick<NAssertion, 'span' | 'text'> => ({ span: element.span, text: clipText(`${element.name} "${titleOf(element)}"`) });
const operand = (text: string, kind: NExpr['kind'], extra: Partial<NExpr> = {}): NExpr => ({ text: clipText(text), normalized: text.replace(/\s+/g, ' ').trim(), kind, isLocator: false, isCount: false, isMock: false, ...extra });
const literal = (value: string): NExpr => {
  const number = /^-?\d+(\.\d+)?$/.test(value);
  return operand(value, 'literal', { literal: { type: number ? 'number' : 'string', value } });
};

/** What one assertion element checks. */
function readAssertion(element: XmlElement): Omit<NAssertion, 'guarded' | 'reachable'> {
  const base: Omit<NAssertion, 'guarded' | 'reachable'> = {
    ...at(element), kind: 'other', library: JMETER_LIBRARY, actual: null, expected: null, matcher: element.name, negated: false,
    // A failed assertion fails its sample at once: nothing collects it to report later.
    soft: false, complete: true, awaited: 'not-needed', viaHelper: null,
  };
  switch (element.name) {
    case 'ResponseAssertion': {
      const patterns = element.children.find((child) => child.attributes.name === RESPONSE_PATTERNS)?.children.map((child) => child.text) ?? [];
      const field = prop(element, RESPONSE_FIELD) ?? '';
      const bits = Number(prop(element, RESPONSE_TYPE) ?? 0);
      const negated = (bits & MATCH_BITS.not) !== 0;
      if (patterns.length === 0) return { ...base, complete: false };
      const actual = operand(field.replace(/^Assertion\./, ''), 'member');
      const expected = literal(patterns[0]!);
      const codes = patterns.filter((pattern) => /^\d{3}$/.test(pattern)).map(Number);
      if (field === RESPONSE_CODE_FIELD && codes.length > 0 && !(bits & MATCH_BITS.matches)) return { ...base, kind: 'status', actual, expected, negated, statusCodes: codes };
      const kind = bits & MATCH_BITS.equals ? 'equality' : bits & (MATCH_BITS.contains | MATCH_BITS.substring) ? 'contains' : 'other';
      return { ...base, kind, actual, expected, negated };
    }
    case PLUGIN_JSON_ASSERTION:
    case 'JSONPathAssertion': {
      const path = prop(element, JSON_PATH) ?? '';
      if (path === '') return { ...base, complete: false };
      const negated = prop(element, JSON_INVERT) === 'true';
      if (prop(element, JSON_NULL) === 'true') return { ...base, kind: 'nullness', actual: operand(path, 'member'), negated };
      if (prop(element, JSON_VALIDATE) !== 'true') return { ...base, kind: 'truthiness', actual: operand(path, 'member'), negated };
      return { ...base, kind: 'equality', actual: operand(path, 'member'), expected: literal(prop(element, JSON_EXPECTED) ?? ''), negated };
    }
    case 'DurationAssertion': {
      const limit = prop(element, DURATION_LIMIT) ?? '';
      if (!/^\d+$/.test(limit)) return { ...base, complete: limit !== '', matcher: DURATION_CRITERION };
      return { ...base, kind: 'comparison', operator: '<=', actual: operand('duration', 'identifier'), expected: literal(limit), matcher: DURATION_CRITERION };
    }
    case 'SizeAssertion': {
      const limit = prop(element, SIZE_LIMIT) ?? '';
      const operator = SIZE_OPERATORS[prop(element, SIZE_OPERATOR) ?? ''] ?? null;
      if (!/^-?\d+$/.test(limit) || operator === null) return { ...base, complete: limit !== '' };
      const actual = operand('size', 'identifier', { isCount: true });
      if (operator === '=' || operator === '!=') return { ...base, kind: 'equality', actual, expected: literal(limit), negated: operator === '!=' };
      return { ...base, kind: 'comparison', operator, actual, expected: literal(limit) };
    }
    case 'JSR223Assertion':
    case 'BeanShellAssertion': {
      // A script that never marks a failure and never throws cannot fail the sample.
      const script = prop(element, element.name === 'BeanShellAssertion' ? BEANSHELL_SCRIPT : SCRIPT) ?? '';
      const fails = SCRIPT_FAILS.test(script);
      return { ...base, complete: fails, matcher: fails && SCRIPT_ELAPSED.test(script) ? DURATION_CRITERION : element.name };
    }
    default:
      return base;
  }
}

/** A run-level rule of the AutoStop listener, or null when it sets none. */
function readAutoStop(element: XmlElement): NAssertion | null {
  const rate = prop(element, AUTOSTOP_ERROR_RATE) ?? '';
  const time = prop(element, AUTOSTOP_RESPONSE_TIME) ?? '';
  const [criterion, limit] = /^\d+(\.\d+)?$/.test(rate) ? [ERROR_RATE_CRITERION, rate] : /^\d+$/.test(time) ? [DURATION_CRITERION, time] : [null, null];
  if (criterion === null) return null;
  return {
    ...at(element), kind: 'comparison', operator: '<', library: AUTOSTOP_LIBRARY, actual: operand(criterion, 'identifier'), expected: literal(limit!), matcher: criterion,
    negated: false, soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null,
  };
}

interface Facts { assertions: NAssertion[]; waits: NWait[]; samplers: number; data: boolean }

/** What runs below a node: assertions, timers, samplers, CSV data. Disabled elements and all below them are left out. */
function readScope(nodes: readonly Node[], guarded = false, facts: Facts = { assertions: [], waits: [], samplers: 0, data: false }): Facts {
  let reachable = true;
  for (const { element, children } of nodes) {
    if (!enabled(element)) continue;
    if (includes(ASSERTIONS, element.name)) facts.assertions.push({ ...readAssertion(element), guarded, reachable });
    else if (includes(TIMERS, element.name)) {
      const delay = element.name === 'ConstantTimer' ? prop(element, TIMER_DELAY) : null;
      facts.waits.push({ ...at(element), kind: 'pacing', ms: delay !== null && /^\d+$/.test(delay) ? Number(delay) : null });
    } else if (element.name === CSV_DATA_SET) facts.data = true;
    else if (element.name === FLOW_CONTROL) {
      const action = prop(element, FLOW_ACTION) ?? '';
      const pause = prop(element, FLOW_DURATION) ?? '';
      if (action === FLOW_PAUSE) facts.waits.push({ ...at(element), kind: 'pacing', ms: /^\d+$/.test(pause) ? Number(pause) : null });
      // A stop ends the flow: the elements after it, at this level and below, never run.
      if (includes(FLOW_STOPS, action)) reachable = false;
    } else if (SAMPLER.test(element.name) && reachable) facts.samplers += 1;
    const inner = readScope(children, guarded || includes(CONDITIONAL_CONTROLLERS, element.name));
    facts.assertions.push(...inner.assertions.map((assertion) => ({ ...assertion, reachable: assertion.reachable && reachable })));
    facts.waits.push(...inner.waits);
    facts.samplers += reachable ? inner.samplers : 0;
    facts.data ||= inner.data;
  }
  return facts;
}

/** The hash of a thread group with what is below it, its own name left out, so a copy that was only renamed has the same hash. */
function hashOf(node: Node): string {
  const parts: string[] = [];
  const walk = (element: XmlElement, top: boolean): void => {
    const attributes = Object.entries(element.attributes).filter(([name]) => !(top && name === TEST_NAME)).map(([name, value]) => `${name}=${value}`);
    parts.push(`<${element.name} ${attributes.join(' ')}>`, element.text.trim());
    for (const child of element.children) walk(child, false);
  };
  walk(node.element, true);
  if (node.tree) walk(node.tree, false);
  return createHash('sha1').update(parts.join('\n')).digest('hex');
}

/** A model with no tests: the file could not be read. */
export function unreadJmx(file: SourceFile): NFile {
  return {
    path: file.path, language: 'jmeter', languageHint: null, adapter: 'perf', tier: 2, runner: 'jmeter', libraries: [], role: 'test', parseStatus: 'failed', capabilities: [],
    suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

/** True when the text is a JMeter test plan that the reader can read. */
export function readsAsJmx(text: string): boolean {
  try {
    return readXml(text).name === JMX_ROOT;
  } catch {
    return false;
  }
}

/** The model of a test plan. Suppressions are given in the config: JMeter drops XML comments when it saves a plan. */
export function normalizeJmx(file: SourceFile): NFile {
  if (file.text.trim() === '') return { ...unreadJmx(file), parseStatus: 'ok', role: 'support', capabilities: [...JMX_CAPABILITIES] };
  let root: XmlElement;
  try {
    root = readXml(file.text);
  } catch {
    return unreadJmx(file);
  }
  if (root.name !== JMX_ROOT) return unreadJmx(file);
  const top = root.children.find((child) => child.name === HASH_TREE);
  const plan = top ? nodesOf(top).find((node) => node.element.name === TEST_PLAN) : undefined;
  const nodes = plan?.children ?? [];

  // What sits at the top of the plan applies to every thread group: assertions, timers, CSV data, AutoStop rules.
  const shared = readScope(nodes.filter((node) => !includes(THREAD_GROUPS, node.element.name) && !(node.element.name in HOOK_THREAD_GROUPS)));
  const runLevel = nodes.filter((node) => node.element.name === AUTOSTOP && enabled(node.element)).flatMap((node) => readAutoStop(node.element) ?? []);

  const tests: NTest[] = [];
  const hooks: NHook[] = [];
  const seen = new Map<string, number>();
  for (const node of nodes) {
    const { element } = node;
    const hook = HOOK_THREAD_GROUPS[element.name];
    if (!includes(THREAD_GROUPS, element.name) && !hook) continue;
    const span = { ...element.span, ...(node.tree ? { endLine: node.tree.span.endLine, endColumn: node.tree.span.endColumn } : {}) };
    const own = readScope(node.children);
    if (hook) {
      if (enabled(element)) hooks.push({ span, kind: hook, scope: 'file', releases: [], assertions: [...own.assertions, ...shared.assertions], waits: [...own.waits, ...shared.waits], selectors: [], data: [] });
      continue;
    }
    const title = titleOf(element);
    const occurrence = seen.get(title) ?? 0;
    seen.set(title, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, title, occurrence), title, fullTitle: title, suitePath: [], span, bodySpan: node.tree?.span ?? element.span });
    test.kind = 'load-scenario';
    test.assertions = [...own.assertions, ...shared.assertions, ...runLevel.map((assertion) => ({ ...assertion }))];
    test.waits = [...own.waits, ...shared.waits];
    test.statementCount = own.samplers;
    test.bodyHash = hashOf(node);
    if (own.data || shared.data) test.parameterized = { source: 'table', cases: null };
    if (!enabled(element)) {
      test.modifiers = ['skip'];
      test.skip = { unconditional: true, conditional: false, reason: prop(element, COMMENTS) || null };
    }
    tests.push(test);
  }
  return {
    path: file.path, language: 'jmeter', languageHint: null, adapter: 'perf', tier: 2, runner: 'jmeter', libraries: [], role: 'test', parseStatus: 'ok',
    capabilities: [...JMX_CAPABILITIES], suites: [], tests, fileHooks: hooks, fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}
