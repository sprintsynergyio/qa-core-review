// Ruby: from a syntax tree to the normalized model (SPEC.md Sections 8.1 and 9.4).
//
// This file finds the structure of a spec file: example groups (suites), examples (tests),
// hooks, focus and skip marks, examples made in a loop, `let` and `subject` names, requires and
// suppression comments. What each body checks and does is read by body.ts. This file puts the
// two together and matches each resource with the after hook or the call that gives it back.
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, NFile, NHook, NImport, NMock, NSuite, NSuppression, NTest } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import type { AdapterContext, FrameworkGuess, HelperDef, ParsedFile, SourceFile } from '../types.js';
import { own, readBody, type BodyContext, type Held } from './body.js';
import { blockBody, callOf, descendants, hasAncestor, metadataOf, statementsOf, stringValue, tokensOf, type Call } from './syntax.js';
import {
  CONDITION_METADATA, DOUBLES, EXAMPLE_METHODS, FOCUS_METADATA, FRAMEWORK_REQUIRES, GROUP_METHODS, HOOK_KINDS, HOOK_METHODS, HOOK_SCOPES, ITERATORS, LET_METHODS,
  PENDING_CALL, PENDING_METADATA, SHARED_GROUP_METHODS, SKIP_CALL, SKIP_METADATA, SUBJECT_METHODS, SUBJECT_REFERENCES,
} from './vocab.js';

/** What the adapter fills in from a syntax tree. */
export const RUBY_CAPABILITIES: Capability[] = [
  'tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'mocks', 'subject', 'network', 'data', 'resources',
  'body-hash', 'helpers', 'reachability',
];

type Skip = NonNullable<NTest['skip']>;
type Generated = NonNullable<NTest['parameterized']>;
/** An example group: what its after hooks give back, and the stubs its before hooks set for every example inside it. */
interface Group { releases: string[]; mocks: NMock[]; parent: Group | null }
interface Scope { suite: NSuite | null; group: Group | null; path: string[]; generated: Generated | null; subjects: Set<string>; mocks: Set<string> }

const has = (list: readonly string[], name: string | null | undefined): boolean => name != null && list.includes(name);
const CONDITIONS = ['if', 'unless', 'if_modifier', 'unless_modifier', 'conditional', 'case'];

/** The model of a file with no syntax tree: nothing is known but its name. */
export function unparsedRuby(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext, parseStatus: NFile['parseStatus']): NFile {
  return {
    path: file.path, language: 'ruby', languageHint: null, adapter: 'ruby', tier: 2, runner: ctx.config.framework === 'auto' ? frameworks.runner : ctx.config.framework,
    libraries: frameworks.libraries, role: 'support', parseStatus, capabilities: [], suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

/** `describe Cart, '#total'` is "Cart#total"; `describe 'checkout'` is "checkout". */
function groupTitle(args: readonly SyntaxNode[]): string {
  const [first, second] = args.filter((arg) => arg.type !== 'pair');
  const part = (node: SyntaxNode | undefined): string => (node ? stringValue(node) ?? node.text : '');
  const tail = second?.type === 'string' ? part(second) : '';
  return `${part(first)}${tail === '' ? '' : /^(#|\.|::)/.test(tail) ? tail : ` ${tail}`}`;
}

/** How many items a loop runs over, when they are written out: `%w[a b]`, `[1, 2]`, `{ 'a' => 1 }`. */
function itemsOf(node: SyntaxNode | null): number | null {
  if (!node || !['array', 'string_array', 'symbol_array', 'hash'].includes(node.type)) return null;
  return node.namedChildren.filter((child) => child.type !== 'comment').length;
}

/** Skip, focus and expected failure from metadata: `:focus`, `focus: true`, `skip: 'why'`, `pending: true`, `if: ENV['CI']`. */
function marksOf(meta: Map<string, SyntaxNode | true>): { only: boolean; skip: Skip | null; xfail: boolean } {
  const on = (key: string): boolean => meta.has(key) && meta.get(key) !== true ? (meta.get(key) as SyntaxNode).type !== 'false' && (meta.get(key) as SyntaxNode).type !== 'nil' : meta.has(key);
  const value = meta.get(SKIP_METADATA);
  let skip: Skip | null = null;
  if (value === true || (value && ['true', 'string'].includes(value.type))) skip = { unconditional: true, conditional: false, reason: value === true ? null : stringValue(value) };
  else if (value && on(SKIP_METADATA)) skip = { unconditional: false, conditional: true, reason: null };
  else if (CONDITION_METADATA.some((key) => meta.has(key))) skip = { unconditional: false, conditional: true, reason: null };
  return { only: on(FOCUS_METADATA), skip, xfail: on(PENDING_METADATA) };
}

/** `require 'shop/cart'`: an import. Requires of test libraries are framework imports. */
function readImports(root: SyntaxNode): NImport[] {
  return statementsOf(root).map(callOf).filter((call): call is Call => call !== null && call.receiver === null && ['require', 'require_relative'].includes(call.method) && call.args[0]?.type === 'string')
    .map((call) => {
      const source = stringValue(call.args[0])!;
      return { span: spanOfNode(call.node), source, names: [], typeOnly: false, framework: FRAMEWORK_REQUIRES.some((name) => source === name || source.startsWith(`${name}/`)) };
    });
}

/** Suppression comments. The whole-file form counts only before the first line of code. */
function readSuppressions(root: SyntaxNode): NSuppression[] {
  const first = root.namedChildren.find((node) => node.type !== 'comment');
  return root.descendantsOfType('comment').flatMap((comment) => {
    const found = comment ? parseSuppression(comment.text, spanOfNode(comment)) : null;
    return found && !(found.scope === 'file' && first && comment!.startIndex > first.startIndex) ? [found] : [];
  });
}

/** Methods (`def`) anywhere in the file that hold an assertion: page objects, helper modules, methods of an example group. */
export function collectRubyHelpers(root: SyntaxNode, file: string): HelperDef[] {
  const none: ReadonlySet<string> = new Set();
  return root.descendantsOfType('method').flatMap((method) => {
    const body = method?.childForFieldName('body');
    const name = method?.childForFieldName('name')?.text;
    if (!method || !body || !name) return [];
    const facts = readBody(body, { isHelper: () => false, subjectConst: null, subjectNames: none, mockNames: none, restores: false, acquiredIn: 'test' });
    if (facts.assertions.length === 0) return [];
    const owner = method.parent?.parent && ['class', 'module'].includes(method.parent.parent.type) ? method.parent.parent.childForFieldName('name')?.text ?? null : null;
    return [{ name, owner, file, span: spanOfNode(method) }];
  });
}

export function normalizeRuby(parsed: ParsedFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const { file } = parsed;
  const model = unparsedRuby(file, frameworks, ctx, parsed.parseStatus);
  model.capabilities = [...RUBY_CAPABILITIES];
  const root = parsed.tree!.rootNode; // the adapter calls this only with a tree
  model.imports = readImports(root);
  model.suppressions = readSuppressions(root);
  const local = new Set(collectRubyHelpers(root, file.path).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  let subjectConst: string | null = null;
  const seen = new Map<string, number>();
  const work: Array<{ target: NTest | NHook | null; body: SyntaxNode; scope: Scope; restores: boolean }> = [];

  const addTest = (call: Call, scope: Scope): void => {
    const { method, args, block } = call;
    const body = blockBody(block);
    const titled = method === 'its' ? args[0] : args.find((arg) => arg.type === 'string');
    const title = stringValue(titled) ?? (titled?.text ?? clipText(body?.text ?? method));
    const fullTitle = [...scope.path, title].join(' > ');
    const occurrence = seen.get(fullTitle) ?? 0;
    seen.set(fullTitle, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, fullTitle, occurrence), title, fullTitle, suitePath: [...scope.path], span: spanOfNode(call.node), bodySpan: spanOfNode(block ?? call.node) });
    const marks = marksOf(metadataOf(method === 'its' ? args.slice(1) : args));
    const own = EXAMPLE_METHODS[method];
    if (own === 'only' || marks.only) test.modifiers.push('only');
    if (own === 'skip') test.skip = { unconditional: true, conditional: false, reason: null };
    else if (marks.skip) test.skip = marks.skip;
    else if (!block) test.modifiers.push('todo');
    if (test.skip?.unconditional) test.modifiers.push('skip');
    if (own === 'xfail' || marks.xfail) test.modifiers.push('xfail');
    test.parameterized = scope.generated;
    if (body) {
      // `skip 'why'` stops the example; `pending 'why'` runs it and expects it to fail.
      for (const node of descendants(body)) {
        const inner = callOf(node);
        if (node.type !== 'call' && node.type !== 'identifier') continue;
        if (inner?.receiver !== null || node.parent?.type === 'call') continue;
        if (inner.method === PENDING_CALL && !test.modifiers.includes('xfail')) test.modifiers.push('xfail');
        if (inner.method !== SKIP_CALL || test.skip) continue;
        const conditional = hasAncestor(node, body, (at) => CONDITIONS.includes(at.type));
        test.skip = { unconditional: !conditional, conditional, reason: stringValue(inner.args[0]) };
      }
      test.statementCount = statementsOf(body).length;
      test.bodyHash = bodyHash(tokensOf(body));
      work.push({ target: test, body, scope, restores: false });
    }
    model.tests.push(test);
    scope.suite?.testIds.push(test.id);
  };

  const visit = (statements: readonly SyntaxNode[], scope: Scope): void => {
    for (const node of statements) {
      if (node.type === 'module' || node.type === 'class') visit(statementsOf(node.childForFieldName('body')), scope);
      const call = node.type === 'call' ? callOf(node) : null;
      if (!call) continue;
      const { method, receiver, args, block } = call;
      const plain = receiver === null || receiver.text === 'RSpec';
      if (plain && block && (own(GROUP_METHODS, method) !== undefined || has(SHARED_GROUP_METHODS, method))) {
        const marks = marksOf(metadataOf(args.slice(1)));
        const modifier = own(GROUP_METHODS, method) ?? null;
        const suite: NSuite = { title: groupTitle(args), span: spanOfNode(node), modifiers: [], hooks: [], testIds: [], suites: [] };
        if (modifier === 'only' || marks.only) suite.modifiers.push('only');
        if (modifier === 'skip' || marks.skip?.unconditional) suite.modifiers.push('skip');
        // The class under test: the constant of the outermost group.
        if (scope.suite === null && subjectConst === null && args[0] && ['constant', 'scope_resolution'].includes(args[0].type)) subjectConst = args[0].text;
        (scope.suite ? scope.suite.suites : model.suites).push(suite);
        const inner: Scope = { suite, group: { releases: [], mocks: [], parent: scope.group }, path: [...scope.path, suite.title], generated: scope.generated, subjects: new Set(scope.subjects), mocks: new Set(scope.mocks) };
        visit(statementsOf(blockBody(block)), inner);
      } else if (receiver === null && own(EXAMPLE_METHODS, method) !== undefined && (block || args.some((arg) => arg.type === 'string'))) {
        addTest(call, scope);
      } else if (receiver === null && block && own(HOOK_METHODS, method)) {
        const when = own(HOOK_METHODS, method)!;
        const range = own(HOOK_SCOPES, stringValue(args[0]) ?? 'each') ?? 'each';
        const hook: NHook = {
          span: spanOfNode(node), kind: own(HOOK_KINDS, `${when} ${range}`) ?? 'beforeAll', scope: range === 'suite' ? 'global' : 'suite', releases: [], assertions: [], waits: [], selectors: [], data: [],
        };
        (scope.suite ? scope.suite.hooks : model.fileHooks).push(hook);
        const body = blockBody(block);
        if (body) work.push({ target: hook, body, scope, restores: when === 'after' });
      } else if (receiver === null && block && has(LET_METHODS, method)) {
        const name = stringValue(args[0]) ?? 'subject';
        const value = statementsOf(blockBody(block));
        const made = value.length === 1 ? callOf(value[0]) : null;
        if (has(SUBJECT_METHODS, method) || (made?.method === 'new' && (has(SUBJECT_REFERENCES, made.receiver?.text) || (made.receiver !== null && made.receiver.text === subjectConst)))) scope.subjects.add(name);
        if (made && made.receiver === null && own(DOUBLES, made.method)) scope.mocks.add(name);
        const body = blockBody(block);
        if (body) work.push({ target: null, body, scope, restores: false });
      } else if (receiver && block && has(ITERATORS, method)) {
        // `%w[a b].each do |user| it "..." end`: the examples inside are one test run once per item.
        visit(statementsOf(blockBody(block)), { ...scope, generated: { source: 'loop', cases: itemsOf(receiver) } });
      }
    }
  };
  visit(statementsOf(root), { suite: null, group: null, path: [], generated: null, subjects: new Set(), mocks: new Set() });
  if (subjectConst !== null) model.subject = { module: subjectConst, via: 'class-under-test' };

  // What each body checks and does. Resources are given back in their own body or in an after hook around it.
  const taken: Array<{ held: Held[]; releases: string[]; group: Group | null; into: NFile['fileResources'] }> = [];
  const tests: Array<{ test: NTest; group: Group | null }> = [];
  for (const { target, body, scope, restores } of work) {
    const isTest = target !== null && 'id' in target;
    const context: BodyContext = { isHelper, subjectConst, subjectNames: scope.subjects, mockNames: scope.mocks, restores, acquiredIn: isTest ? 'test' : 'hook' };
    const facts = readBody(body, context);
    if (target === null) {
      model.fileMocks.push(...facts.mocks);
      continue;
    }
    target.assertions = facts.assertions;
    Object.assign(target, { waits: facts.waits, selectors: facts.selectors, data: facts.data });
    if (isTest) Object.assign(target, { expectsException: facts.expectsException, tryBlocks: facts.tryBlocks, mocks: facts.mocks });
    else {
      // A stub set in a hook holds for the examples of its group only. Doubles stay with the file.
      const stubs = facts.mocks.filter((mock) => mock.kind === 'function' || mock.kind === 'network');
      (scope.group ? scope.group.mocks : model.fileMocks).push(...stubs);
      model.fileMocks.push(...facts.mocks.filter((mock) => !stubs.includes(mock)));
      (target as NHook).releases = [...new Set(facts.releases)];
      if (restores && scope.group) scope.group.releases.push(...facts.releases);
    }
    taken.push({ held: facts.held, releases: facts.releases, group: scope.group, into: isTest ? (target as NTest).resources : model.fileResources });
    if (isTest) tests.push({ test: target as NTest, group: scope.group });
  }
  for (const { test, group } of tests) {
    const inherited: NMock[] = [];
    for (let at = group; at; at = at.parent) inherited.unshift(...at.mocks);
    test.mocks = [...inherited, ...test.mocks];
  }
  for (const { held, releases, group, into } of taken) {
    const later: string[] = [];
    for (let at = group; at; at = at.parent) later.push(...at.releases);
    for (const { resource, token } of held) into.push({ ...resource, released: token !== null && (releases.includes(token) || later.includes(token)) });
  }
  if (model.tests.length > 0) model.role = 'test';
  return model;
}
