// Go: from a syntax tree to the normalized model (SPEC.md Sections 8.1 and 9.4).
//
// This file finds the structure of a test file: `func TestX(t *testing.T)` tests, `t.Run`
// subtests, table-driven tests, testify suites with their hooks, `TestMain`, imports and
// suppression comments. What each body checks and does is read by body.ts. This file puts the
// two together and matches each resource with its release.
import { emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, FrameworkId, NFile, NHook, NImport, NResource, NSuite, NTest } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import type { AdapterContext, FrameworkGuess, HelperDef, ParsedFile, SourceFile } from '../types.js';
import { localHelpers, readBody, stringOf, tNamesOf, type BodyFacts, type GoAssertion, type GoFile, type Held, type Scope } from './body.js';
import {
  BUILD_CONSTRAINTS, CHECK_PACKAGES, MAIN_TEST, MOCK_PACKAGES, RUN_METHOD, SUITE_HOOKS, SUITE_PACKAGE, SUITE_RUN, TESTIFY_PACKAGE, TESTING_PACKAGE, TEST_PREFIX, TEST_TYPE,
} from './vocab.js';

/** What the adapter fills in from a syntax tree. There is no try block in Go, and no selector or data vocabulary yet. */
export const GO_CAPABILITIES: Capability[] = [
  'tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'mocks', 'resources', 'body-hash', 'helpers', 'reachability',
];

const lastPart = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
/** `TestCart` and `Test_cart` are tests. `Testify` is not: the letter after `Test` must not be lower case. */
export const isTestName = (name: string): boolean => name.startsWith(TEST_PREFIX) && !/^[a-z]/.test(name.slice(TEST_PREFIX.length));
const paramsOf = (fn: SyntaxNode): SyntaxNode[] => fn.childForFieldName('parameters')?.namedChildren.filter((node) => node.type === 'parameter_declaration') ?? [];
const statementsOf = (block: SyntaxNode | null): SyntaxNode[] => block?.namedChildren.find((node) => node.type === 'statement_list')?.namedChildren.filter((node) => node.type !== 'comment') ?? [];
/** The receiver of a method: its name and its type, without the `*`. */
function receiverOf(method: SyntaxNode): { name: string | null; type: string } {
  const parameter = method.childForFieldName('receiver')?.namedChildren.find((node) => node.type === 'parameter_declaration');
  const type = parameter?.childForFieldName('type');
  return { name: parameter?.childForFieldName('name')?.text ?? null, type: (type?.type === 'pointer_type' ? type.namedChildren[0] : type)?.text.replace(/\[.*$/, '') ?? '' };
}
/** The tokens of a node, without comments: two bodies that differ only in comments and spacing are the same. */
function tokensOf(node: SyntaxNode): string[] {
  if (node.type === 'comment') return [];
  if (node.childCount === 0 || node.type.endsWith('string_literal')) return [node.text];
  return node.children.flatMap((child) => (child ? tokensOf(child) : []));
}

export interface GoNames { file: GoFile; imports: NImport[] }

/** The imports of a file, and the tables written out at its top level. */
export function readNames(root: SyntaxNode): GoNames {
  const imports: NImport[] = [];
  const packages = new Map<string, string>();
  for (const spec of root.descendantsOfType('import_spec')) {
    const path = stringOf(spec!.childForFieldName('path') ?? undefined) ?? '';
    const alias = spec!.childForFieldName('name')?.text;
    const canonical = CHECK_PACKAGES[path] ?? lastPart(path);
    if (alias !== '_' && alias !== '.') packages.set(alias ?? lastPart(path), canonical);
    const framework = path === TESTING_PACKAGE || path.startsWith(`${TESTIFY_PACKAGE}/`) || (MOCK_PACKAGES as readonly string[]).includes(path);
    imports.push({ span: spanOfNode(spec!), source: path, names: [alias ?? lastPart(path)], typeOnly: false, framework });
  }
  const tables = new Map<string, SyntaxNode>();
  for (const spec of root.namedChildren.filter((node) => node.type === 'var_declaration').flatMap((node) => node.descendantsOfType('var_spec'))) {
    const names = spec!.childrenForFieldName('name');
    const value = spec!.childForFieldName('value')?.namedChildren[0];
    if (names.length === 1 && value?.type === 'composite_literal') tables.set(names[0]!.text, value);
  }
  return { imports, file: { packageOf: (name) => packages.get(name) ?? null, tables } };
}

/** Suppression comments. The whole-file form only counts before the `package` line. */
function readSuppressions(root: SyntaxNode): NFile['suppressions'] {
  const first = root.namedChildren.find((node) => node.type !== 'comment');
  return root.descendantsOfType('comment').flatMap((comment) => {
    const found = parseSuppression(comment!.text, spanOfNode(comment!));
    return found && !(found.scope === 'file' && first && comment!.startIndex > first.startIndex) ? [found] : [];
  });
}

/** The tag of a `//go:build` line above the package: the tests run only when it is set. */
function buildConstraint(root: SyntaxNode): string | null {
  for (const node of root.namedChildren) {
    if (node.type !== 'comment') return null;
    const prefix = BUILD_CONSTRAINTS.find((candidate) => node.text.startsWith(candidate));
    if (prefix) return node.text.slice(prefix.length).trim();
  }
  return null;
}

/** A function `TestX(t *testing.T)`. */
function isTestFunction(fn: SyntaxNode, names: GoNames, type = TEST_TYPE): boolean {
  const params = paramsOf(fn);
  const pointer = params.length === 1 ? params[0]!.childForFieldName('type') : null;
  const named = pointer?.type === 'pointer_type' ? pointer.namedChildren[0] : null;
  return named?.type === 'qualified_type' && names.file.packageOf(named.childForFieldName('package')?.text ?? '') === TESTING_PACKAGE && named.childForFieldName('name')?.text === type;
}

/** `t.Run("adds an item", func(t *testing.T) { ... })` written in the body itself, not in a loop or another closure. */
function literalSubtests(fn: SyntaxNode): Array<{ call: SyntaxNode; title: string; closure: SyntaxNode }> | null {
  const body = fn.childForFieldName('body')!;
  const runs = body.descendantsOfType('call_expression').filter((call) => call!.childForFieldName('function')?.childForFieldName('field')?.text === RUN_METHOD);
  const found = runs.flatMap((call) => {
    const args = call!.childForFieldName('arguments')!.namedChildren;
    const title = stringOf(args[0]);
    let nested = false;
    for (let at = call!.parent; at && at.id !== body.id; at = at.parent) if (at.type === 'for_statement' || at.type === 'func_literal') nested = true;
    return title !== null && args[1]?.type === 'func_literal' && !nested ? [{ call: call!, title, closure: args[1] }] : [];
  });
  // Subtests in a loop make a table test of the whole function. A mix stays one test too.
  const outer = runs.filter((call) => !found.some((entry) => entry.call.id === call!.id) && !found.some((entry) => entry.closure.startIndex <= call!.startIndex && call!.endIndex <= entry.closure.endIndex));
  return found.length > 0 && outer.length === 0 ? found : null;
}

/** The model of a file with no syntax tree. */
export function unparsedGo(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext, parseStatus: NFile['parseStatus']): NFile {
  return {
    path: file.path, language: 'go', languageHint: null, adapter: 'go', tier: 2, runner: ctx.config.framework === 'auto' ? frameworks.runner : ctx.config.framework as FrameworkId,
    libraries: frameworks.libraries, role: 'support', parseStatus, capabilities: [], suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

/** What every body of a file needs to know: the names, and which calls are assertion helpers. */
export function scopeOf(names: GoNames, isHelper: (name: string) => boolean, receiver: string | null = null): Scope {
  return { file: names.file, receiver, isHelper };
}

/**
 * The functions and methods of a file that check something, for the helper index. A helper
 * that only stops the test when its setup returns an error (`newCart(t)` with `t.Fatal(err)`)
 * makes the test it serves no check, so it is not one.
 */
export function collectGoHelpers(root: SyntaxNode, filePath: string, names: GoNames): HelperDef[] {
  const helpers: HelperDef[] = [];
  for (const fn of root.namedChildren.filter((node) => node.type === 'function_declaration' || node.type === 'method_declaration')) {
    const name = fn.childForFieldName('name')?.text ?? '';
    const receiver = fn.type === 'method_declaration' ? receiverOf(fn) : null;
    if (name === MAIN_TEST || (isTestName(name) && (receiver !== null || isTestFunction(fn, names))) || name in SUITE_HOOKS) continue;
    const facts = readBody(fn, scopeOf(names, () => false, receiver?.name ?? null));
    if (facts.assertions.some((assertion) => !assertion.errorCheck)) helpers.push({ name, owner: receiver?.type ?? null, file: filePath, span: spanOfNode(fn) });
  }
  return helpers;
}

export function normalizeGo(parsed: ParsedFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const { file } = parsed;
  const model = unparsedGo(file, frameworks, ctx, parsed.parseStatus);
  model.capabilities = [...GO_CAPABILITIES];
  const root = parsed.tree!.rootNode; // the adapter calls this only with a tree
  const names = readNames(root);
  model.imports = names.imports;
  model.suppressions = readSuppressions(root);
  const local = new Set(collectGoHelpers(root, file.path, names).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  const constraint = buildConstraint(root);
  const seen = new Map<string, number>();
  /** Resources and the tokens that give them back, with the after hooks that cover them. */
  const holdings: Array<{ held: Held[]; releases: string[]; into: NResource[]; acquiredIn: NResource['acquiredIn']; group: string }> = [];
  const afterReleases = new Map<string, string[]>();
  const addAfter = (group: string, tokens: string[]): void => void afterReleases.set(group, [...(afterReleases.get(group) ?? []), ...tokens]);

  const makeTest = (title: string, suitePath: string[], span: SyntaxNode, body: SyntaxNode, facts: BodyFacts, group: string): NTest => {
    const fullTitle = [...suitePath, title].join(' > ');
    const occurrence = seen.get(fullTitle) ?? 0;
    seen.set(fullTitle, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, fullTitle, occurrence), title, fullTitle, suitePath, span: spanOfNode(span), bodySpan: spanOfNode(body) });
    test.assertions = facts.assertions.map(strip);
    test.waits = facts.waits;
    test.mocks = facts.mocks;
    test.skip = facts.skip ?? (constraint ? { unconditional: false, conditional: true, reason: `build constraint: ${constraint}` } : null);
    if (facts.parallel) test.modifiers = ['concurrent'];
    if (facts.table) test.parameterized = { source: 'table', cases: facts.table.cases };
    test.statementCount = statementsOf(body).length;
    test.bodyHash = bodyHash(tokensOf(body));
    holdings.push({ held: facts.held, releases: facts.releases, into: test.resources, acquiredIn: 'test', group });
    model.tests.push(test);
    return test;
  };
  const makeHook = (kind: NHook['kind'], scope: NHook['scope'], at: SyntaxNode, facts: BodyFacts, group: string): NHook => {
    const hook: NHook = { span: spanOfNode(at), kind, scope, releases: [...new Set(facts.releases)], assertions: facts.assertions.map(strip), waits: facts.waits, selectors: [], data: [] };
    holdings.push({ held: facts.held, releases: facts.releases, into: model.fileResources, acquiredIn: 'hook', group });
    model.fileMocks.push(...facts.mocks);
    if (kind === 'afterEach' || kind === 'afterAll') addAfter(group, facts.releases);
    return hook;
  };

  const functions = root.namedChildren.filter((node) => node.type === 'function_declaration');
  for (const fn of functions) {
    const name = fn.childForFieldName('name')?.text ?? '';
    const body = fn.childForFieldName('body');
    if (!body) continue;
    // `TestMain(m *testing.M)` sets up and tears down around every test of the package.
    if (name === MAIN_TEST && isTestFunction(fn, names, 'M')) {
      const facts = readBody(fn, scopeOf(names, isHelper));
      model.fileHooks.push(makeHook('beforeAll', 'global', fn, facts, ''));
      if (facts.releases.length > 0) model.fileHooks.push(makeHook('afterAll', 'global', fn, { ...facts, held: [], assertions: [], waits: [], mocks: [] }, ''));
      continue;
    }
    if (!isTestName(name) || !isTestFunction(fn, names)) continue;
    // `suite.Run(t, new(CartSuite))` only starts a testify suite: its tests are the methods.
    const runsSuite = body.descendantsOfType('call_expression').some((call) => {
      const callee = call!.childForFieldName('function');
      return callee?.type === 'selector_expression' && callee.childForFieldName('field')?.text === SUITE_RUN
        && names.imports.some((entry) => entry.source === SUITE_PACKAGE && entry.names[0] === callee.childForFieldName('operand')?.text);
    });
    if (runsSuite) continue;
    const subtests = literalSubtests(fn);
    if (!subtests) {
      makeTest(name, [], fn, body, readBody(fn, scopeOf(names, isHelper)), name);
      continue;
    }
    // A test of named subtests is a suite. What it does around them is a hook of that suite.
    const parent = readBody(fn, scopeOf(names, isHelper), new Set(subtests.map((entry) => entry.closure.id)));
    const suite: NSuite = { title: name, span: spanOfNode(fn), modifiers: parent.skip?.unconditional ? ['skip'] : [], hooks: [], testIds: [], suites: [] };
    const ownStatements = statementsOf(body).filter((statement) => !subtests.some((entry) => entry.call.startIndex >= statement.startIndex && entry.call.endIndex <= statement.endIndex));
    if (ownStatements.length > 0) suite.hooks.push(makeHook('beforeAll', 'suite', fn, parent, name));
    addAfter(name, parent.releases);
    // Closures the parent keeps in variables are helpers of its subtests.
    const closures = localHelpers(fn, scopeOf(names, isHelper));
    const outerT = tNamesOf(fn, scopeOf(names, isHelper));
    for (const { call, title, closure } of subtests) {
      const facts = readBody(closure, scopeOf(names, (helper) => isHelper(helper) || closures.has(helper)), new Set(), outerT);
      suite.testIds.push(makeTest(title, [name], call.parent?.type === 'expression_statement' ? call.parent : call, closure.childForFieldName('body')!, facts, name).id);
    }
    model.suites.push(suite);
  }

  // testify suites: `func (s *CartSuite) TestAdd()` is a test of the suite `CartSuite`; SetupTest and the like are its hooks.
  const suites = new Map<string, NSuite>();
  const typeSpecs = root.descendantsOfType('type_spec');
  for (const method of root.namedChildren.filter((node) => node.type === 'method_declaration')) {
    const name = method.childForFieldName('name')?.text ?? '';
    const hookKind = SUITE_HOOKS[name];
    if (!(isTestName(name) && paramsOf(method).length === 0) && !hookKind) continue;
    const receiver = receiverOf(method);
    let suite = suites.get(receiver.type);
    if (!suite) {
      const declared = typeSpecs.find((spec) => spec!.childForFieldName('name')?.text === receiver.type);
      suite = { title: receiver.type, span: spanOfNode(declared ?? method), modifiers: [], hooks: [], testIds: [], suites: [] };
      suites.set(receiver.type, suite);
    }
    const facts = readBody(method, scopeOf(names, isHelper, receiver.name));
    if (hookKind) suite.hooks.push(makeHook(hookKind, 'suite', method, facts, receiver.type));
    else suite.testIds.push(makeTest(name, [receiver.type], method, method.childForFieldName('body')!, facts, receiver.type).id);
  }
  // A type with hooks and no test here is a suite too: its tests may be in another file of the package.
  model.suites.push(...suites.values());

  // A resource is given back in its own body, in an after hook of its suite, or in TestMain.
  for (const { held, releases, into, acquiredIn, group } of holdings) {
    const later = [...(afterReleases.get(group) ?? []), ...(afterReleases.get('') ?? [])];
    for (const { resource, token } of held) {
      into.push({ ...resource, acquiredIn, released: resource.released || (token !== null && (releases.includes(token) || later.includes(token))) });
    }
  }
  const byPosition = (a: { span: NTest['span'] }, b: { span: NTest['span'] }): number => a.span.startLine - b.span.startLine || a.span.startColumn - b.span.startColumn;
  model.tests.sort(byPosition);
  model.suites.sort(byPosition);
  model.fileResources.sort(byPosition);
  if (model.tests.length > 0) model.role = 'test';
  return model;
}

const strip = ({ errorCheck: _, ...assertion }: GoAssertion): NTest['assertions'][number] => assertion;
