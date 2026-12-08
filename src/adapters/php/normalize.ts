// PHP: from a syntax tree to the normalized model (SPEC.md Sections 8.1 and 9.4). This file finds
// the structure of a file: test classes (suites), tests, hooks, skips, data providers, `use`
// statements and suppression comments, from attributes and docblock tags alike. body.ts reads
// what each body checks and does. This file puts the two together and matches each resource
// with the teardown that gives it back.
import path from 'node:path';
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, FrameworkId, NFile, NHook, NImport, NSuite, NSuppression, NTest, Span } from '../../model/types.js';
import { lexicalSyntaxFor, scanLines, type ScannedLine } from '../../parse/lexical.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { matchGlob } from '../../util/glob.js';
import type { AdapterContext, FrameworkGuess, HelperDef, ParsedFile, SourceFile } from '../types.js';
import { readBody, type BodyContext, type Held } from './body.js';
import { chainOf, classNameOf, copyEnv, emptyEnv, includes, isComment, lastName, learnNames, onlyCallName, own, stringValue, tokensOf, type Env } from './syntax.js';
import {
  CASE_ATTRIBUTES, CASE_TAG, CODECEPTION_ACTORS, CODECEPTION_CLASS_SUFFIXES, CONDITION_ATTRIBUTES, CONDITION_TAG, COVERS_ATTRIBUTES, COVERS_TAGS, DATABASE_RESET_TRAITS,
  EXPECTED_EXCEPTION_TAG, FRAMEWORK_NAMESPACES, NO_ASSERTIONS_ATTRIBUTE, NO_ASSERTIONS_TAG, HOOK_ATTRIBUTES, HOOK_METHODS, HOOK_TAGS, LIBRARY_NAMESPACES, MOCKERY_CLASS, MOCKERY_FACTORIES, MOCK_METHODS, PEST_FUNCTIONS,
  PROVIDER_ATTRIBUTES, PROVIDER_TAG, TEST_ATTRIBUTES, TEST_CLASS_SUFFIX, TEST_PREFIX, TEST_TAGS, TITLE_ATTRIBUTE, TITLE_TAG,
} from './vocab.js';

export const PHP_CAPABILITIES: Capability[] = [
  'tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'mocks', 'subject', 'network', 'data', 'resources',
  'body-hash', 'helpers', 'reachability',
];
const LEXICAL_CAPABILITIES: Capability[] = ['tests', 'modifiers', 'assertions', 'waits'];
/** No `#` here: `#[Test]` is an attribute, not a comment. A `# comment` is read as code, which only matters for the fallback scanner. */
export const PHP_LEXICAL = lexicalSyntaxFor({ line: ['//'], block: [['/*', '*/']] });

interface Attribute { name: string; args: SyntaxNode[] }
/** `#[Test, DataProvider('cases')]`: the attributes of a declaration, by short name. */
export function attributesOf(declaration: SyntaxNode): Attribute[] {
  return (declaration.childForFieldName('attributes')?.descendantsOfType('attribute') ?? []).filter((node): node is SyntaxNode => node !== null).map((attribute) => ({
    name: lastName(attribute.namedChildren[0]?.text ?? ''),
    args: (attribute.childForFieldName('parameters')?.namedChildren ?? []).filter((arg) => arg.type === 'argument').map((arg) => arg.namedChildren.at(-1)!),
  }));
}
/** The docblock right above a declaration: `/** @test *\/`. */
export function docblockOf(declaration: SyntaxNode): SyntaxNode | null {
  let next = declaration;
  let before = declaration.previousNamedSibling;
  // A line comment between the docblock and the method, or after the docblock on its last line, does not hide it.
  while (before && isComment(before) && !before.text.startsWith('/**') && before.endPosition.row >= next.startPosition.row - 1) {
    next = before;
    before = before.previousNamedSibling;
  }
  return before && isComment(before) && before.text.startsWith('/**') && before.endPosition.row >= next.startPosition.row - 1 ? before : null;
}
/** The tags of a docblock, with the text after each: `@dataProvider cases` gives ['dataProvider', 'cases']. */
export function tagsOf(declaration: SyntaxNode): Array<[string, string]> {
  const text = docblockOf(declaration)?.text ?? '';
  return [...text.matchAll(/@(\w+)[ \t]*([^\n]*)/g)].map((match) => [match[1]!, match[2]!.replace(/\*\/\s*$/, '').trim()]);
}
const tagged = (tags: ReadonlyArray<[string, string]>, names: readonly string[] | string): Array<[string, string]> => tags.filter(([tag]) => (typeof names === 'string' ? tag === names : names.includes(tag)));

const methodName = (method: SyntaxNode): string => method.childForFieldName('name')?.text ?? '';
const modifiers = (declaration: SyntaxNode): string[] => declaration.namedChildren.filter((child) => /_modifier$/.test(child.type)).map((child) => child.text.toLowerCase());
/** PHPUnit runs public, non-static methods named `test...`, or marked `#[Test]` or `@test`. */
export function isTestMethod(method: SyntaxNode): boolean {
  const flags = modifiers(method);
  if (flags.includes('static') || flags.includes('private') || flags.includes('protected') || flags.includes('abstract')) return false;
  return methodName(method).startsWith(TEST_PREFIX) || attributesOf(method).some((mark) => includes(TEST_ATTRIBUTES, mark.name)) || tagged(tagsOf(method), TEST_TAGS).length > 0;
}
function hookOf(method: SyntaxNode): NHook['kind'] | null {
  return own(HOOK_METHODS, methodName(method)) ?? attributesOf(method).map((mark) => own(HOOK_ATTRIBUTES, mark.name)).find(Boolean) ?? tagsOf(method).map(([tag]) => own(HOOK_TAGS, tag)).find(Boolean) ?? null;
}
const bodyOf = (method: SyntaxNode): SyntaxNode | null => method.childForFieldName('body');
const membersOf = (type: SyntaxNode): SyntaxNode[] => type.childForFieldName('body')?.namedChildren ?? [];

/** Every class and trait of a file, in namespaces with or without braces. */
function typesOf(root: SyntaxNode): SyntaxNode[] {
  return root.descendantsOfType(['class_declaration', 'trait_declaration']).filter((node): node is SyntaxNode => node !== null);
}

/** The `use` statements of a file. */
export function readUses(root: SyntaxNode): NImport[] {
  const imports: NImport[] = [];
  for (const statement of root.namedChildren.flatMap((node) => (node.type === 'namespace_definition' ? node.childForFieldName('body')?.namedChildren ?? [] : [node])).filter((node) => node.type === 'namespace_use_declaration')) {
    const group = statement.namedChildren.find((child) => child.type === 'namespace_name' || child.type === 'qualified_name' || child.type === 'name');
    const prefix = statement.namedChildren.some((child) => child.type === 'namespace_use_group') && group ? `${group.text.replace(/^\\/, '')}\\` : '';
    for (const clause of statement.descendantsOfType('namespace_use_clause')) {
      if (!clause) continue;
      const target = clause.namedChildren[0]!;
      const source = `${prefix}${target.text.replace(/^\\/, '')}`;
      const alias = clause.childForFieldName('alias')?.text ?? null;
      imports.push({ span: spanOfNode(clause), source, names: [alias ?? lastName(source)], typeOnly: false, framework: FRAMEWORK_NAMESPACES.some((home) => source === home || source.startsWith(`${home}\\`)) });
    }
  }
  return imports;
}
const namespaceOf = (root: SyntaxNode): string => root.descendantsOfType('namespace_definition')[0]?.childForFieldName('name')?.text ?? '';

/** The full name of a class as the file writes it: `\Exception`, an imported `Exception`, or a name in the file's own namespace. */
export function resolver(root: SyntaxNode): (name: string) => string {
  const imported = new Map(readUses(root).map((entry) => [entry.names[0]!, entry.source]));
  const namespace = namespaceOf(root);
  return (name) => {
    if (name.startsWith('\\')) return name.slice(1);
    const [head, ...rest] = name.split('\\');
    if (imported.has(head!)) return [imported.get(head!)!, ...rest].join('\\');
    return namespace ? `${namespace}\\${name}` : name;
  };
}

/** The class under test: the config's `subjectMap`, then `#[CoversClass]` or `@covers`, then the name of the test class. */
function findSubject(file: SourceFile, type: SyntaxNode | null, ctx: AdapterContext): { subject: NFile['subject']; name: string | null } {
  const map = ctx.config.rules['QCR-M001']?.options['subjectMap'];
  for (const [glob, module] of Object.entries(map !== null && typeof map === 'object' ? map : {})) {
    if (typeof module === 'string' && matchGlob(glob, file.path)) return { subject: { module, via: 'subjectMap' }, name: lastName(module.replace(/\./g, '\\')) };
  }
  if (!type) return { subject: null, name: null };
  const covered = attributesOf(type).filter((mark) => includes(COVERS_ATTRIBUTES, mark.name)).map((mark) => classNameOf(mark.args[0])).find(Boolean)
    ?? tagged(tagsOf(type), COVERS_TAGS).map(([, text]) => /^\\?([A-Za-z_][\w\\]*)\s*$/.exec(text)?.[1]).find(Boolean);
  if (covered) return { subject: { module: covered, via: 'class-under-test' }, name: lastName(covered) };
  const name = type.childForFieldName('name')?.text ?? '';
  return name.endsWith(TEST_CLASS_SUFFIX) && name.length > TEST_CLASS_SUFFIX.length ? { subject: { module: name.slice(0, -TEST_CLASS_SUFFIX.length), via: 'class-under-test' }, name: name.slice(0, -TEST_CLASS_SUFFIX.length) } : { subject: null, name: null };
}

export function emptyModel(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext, parseStatus: NFile['parseStatus']): NFile {
  return {
    path: file.path, language: 'php', languageHint: null, adapter: 'php', tier: 2, runner: ctx.config.framework === 'auto' ? frameworks.runner : ctx.config.framework, libraries: frameworks.libraries,
    role: 'support', parseStatus, capabilities: [], suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

/** The class a value mocks, when it makes one: `$this->createMock(Cart::class)`, `Mockery::mock(Cart::class)`. */
function mockOf(mockeryNames: readonly string[]): (value: SyntaxNode) => string | null {
  return (value) => {
    let node = value;
    // `Mockery::mock(Cart::class)->makePartial()` and `getMockBuilder(Cart::class)->getMock()`: the factory starts the chain.
    while (/member_call_expression$/.test(node.type) && /call_expression$/.test(node.childForFieldName('object')?.type ?? '')) node = node.childForFieldName('object')!;
    const links = chainOf(node);
    const call = links.at(-1)!;
    const factory = links.length === 1 && call.args && (call.object === null || call.object.type === 'relative_scope' || call.object.text === '$this') && own(MOCK_METHODS, call.name);
    const mockery = links.length === 2 && links[0]!.scope && includes(mockeryNames, links[0]!.name) && own(MOCKERY_FACTORIES, call.name);
    return factory || mockery ? classNameOf(call.args?.[0]) ?? call.name : null;
  };
}

/** The names of one file: those its properties and assignments make known. */
export function fileEnv(root: SyntaxNode, mockeryNames: readonly string[]): Env {
  const env = emptyEnv();
  learnNames(root, env, false, mockOf(mockeryNames));
  return env;
}
const mockeryNamesOf = (imports: readonly NImport[]): string[] => [MOCKERY_CLASS, ...imports.filter((entry) => entry.source === MOCKERY_CLASS).map((entry) => entry.names[0]!)];

type SharedContext = Omit<BodyContext, 'env' | 'acquiredIn' | 'restores' | 'subject' | 'resetsDatabase'>;
/** A file drives a browser when it imports php-webdriver, Dusk or Panther itself. A Laravel project with Dusk also has API tests, where `filter('x')` is no selector. */
function contextFor(root: SyntaxNode, testIds: readonly string[], isHelper: (name: string) => boolean): SharedContext {
  const uses = readUses(root);
  const browser = uses.some((entry) => Object.keys(LIBRARY_NAMESPACES).some((home) => entry.source.startsWith(`${home}\\`)));
  return { isHelper, testIdAttributes: testIds, browser, resolve: resolver(root), mockeryNames: mockeryNamesOf(uses) };
}

/**
 * Methods whose own body holds an assertion, for the helper index: a page object's `assertLoaded()`, a trait's `checkMoney()`.
 * Tests and hooks are left out: nothing calls them.
 */
export function collectHelpers(root: SyntaxNode, file: SourceFile): HelperDef[] {
  const base = contextFor(root, [], () => false);
  const env = fileEnv(root, base.mockeryNames);
  const helpers: HelperDef[] = [];
  for (const type of typesOf(root)) {
    for (const method of membersOf(type).filter((member) => member.type === 'method_declaration')) {
      const body = bodyOf(method);
      if (!body || isTestMethod(method) || hookOf(method)) continue;
      const local = copyEnv(env);
      learnNames(method, local, true, mockOf(base.mockeryNames));
      const facts = readBody(body, { ...base, env: local, subject: null, acquiredIn: 'file', restores: false, resetsDatabase: false });
      if (!facts.assertions.some((assertion) => assertion.library !== 'throw') && !facts.expectsException) continue;
      helpers.push({ name: methodName(method), owner: type.childForFieldName('name')?.text ?? null, file: file.path, span: spanOfNode(method) });
    }
  }
  return helpers;
}

/**
 * Where the helpers of a file may be: a class it names in its own folder, or in the folder that a `use` of the same root namespace
 * points to (`use Shop\Tests\Support\Pages\LoginPage;` in `Shop\Tests\Ui` is `../Support/Pages/LoginPage.php`). Root-relative guesses.
 */
export function supportFilesOf(file: SourceFile, root: SyntaxNode): string[] {
  const dir = path.posix.dirname(file.path);
  const own = namespaceOf(root).split('\\').filter(Boolean);
  const guesses: string[] = [];
  for (const entry of readUses(root).filter((use) => !use.framework)) {
    const parts = entry.source.split('\\');
    let common = 0;
    while (common < own.length && parts[common] === own[common]) common += 1;
    // Composer maps each root namespace to a folder of its own: `Shop\` to `src/`, `App\` to `app/`, `Shop\Tests\` to `tests/`.
    const base = path.posix.join(dir, ...Array<string>(own.length - common).fill('..'));
    const rest = parts.slice(common);
    guesses.push(path.posix.join(base, ...rest), path.posix.join(base, 'src', ...rest));
    if (common === 0 && rest.length > 1) guesses.push(path.posix.join(base, rest[0]!.toLowerCase(), ...rest.slice(1)), path.posix.join(base, 'src', ...rest.slice(1)));
  }
  for (const node of root.descendantsOfType(['base_clause', 'use_declaration', 'object_creation_expression'])) {
    for (const name of node?.namedChildren.filter((child) => child.type === 'name') ?? []) guesses.push(path.posix.join(dir, name.text));
  }
  return [...new Set(guesses.map((guess) => `${path.posix.normalize(guess)}.php`))].filter((guess) => !guess.startsWith('..') && guess !== file.path);
}

/** How many cases a data provider of the same class gives: the items of the array it returns, or its `yield` statements. Null when that cannot be read. */
function casesOf(provider: SyntaxNode | undefined): number | null {
  const body = provider && bodyOf(provider);
  if (!body) return null;
  const statements = body.namedChildren.filter((node) => !isComment(node));
  const returned = statements.length === 1 && statements[0]!.type === 'return_statement' ? statements[0]!.namedChildren[0] : null;
  if (returned?.type === 'array_creation_expression') return returned.namedChildCount;
  const yields = statements.filter((node) => node.type === 'expression_statement' && node.namedChildren[0]?.type === 'yield_expression');
  return yields.length > 0 && yields.length === statements.length ? yields.length : null;
}

/** A file of another PHP test runner, which this adapter lists for LLM review: Pest's `it('...', fn () => ...)`, or a Codeception Cest class. */
export function otherRunner(root: SyntaxNode): 'pest' | 'codeception' | null {
  const statements = root.namedChildren.flatMap((node) => (node.type === 'namespace_definition' ? node.childForFieldName('body')?.namedChildren ?? [] : [node]));
  const pest = statements.some((node) => {
    const call = node.type === 'expression_statement' ? node.namedChildren[0] : null;
    let start = call;
    while (start && /member_call_expression$/.test(start.type)) start = start.childForFieldName('object');
    return start?.type === 'function_call_expression' && includes(PEST_FUNCTIONS, onlyCallName(start)) && start.descendantsOfType(['anonymous_function', 'arrow_function']).length > 0;
  });
  if (pest) return 'pest';
  const cest = typesOf(root).some((type) => CODECEPTION_CLASS_SUFFIXES.some((suffix) => (type.childForFieldName('name')?.text ?? '').endsWith(suffix))
    || membersOf(type).some((member) => member.type === 'method_declaration' && member.descendantsOfType('simple_parameter').some((param) => CODECEPTION_ACTORS.test(lastName(param?.childForFieldName('type')?.text ?? '')))));
  return cest ? 'codeception' : null;
}

export function normalizePhp(parsed: ParsedFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const { file } = parsed;
  const root = parsed.tree!.rootNode;
  const model = emptyModel(file, frameworks, ctx, parsed.parseStatus);
  model.capabilities = [...PHP_CAPABILITIES];
  model.imports = readUses(root);
  const firstCode = root.namedChildren.find((node) => !isComment(node) && node.type !== 'php_tag');
  model.suppressions = root.descendantsOfType('comment').flatMap((comment): NSuppression[] => {
    const found = comment && parseSuppression(comment.text, spanOfNode(comment));
    return found && !(found.scope === 'file' && firstCode && comment.startIndex > firstCode.startIndex) ? [found] : [];
  });
  const local = new Set(collectHelpers(root, file).map((helper) => helper.name));
  const shared = contextFor(root, [ctx.config.testIdAttribute, 'data-testid', 'data-test', 'data-qa'], (name) => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name));
  const env0 = fileEnv(root, shared.mockeryNames);
  const classes = typesOf(root).filter((type) => type.type === 'class_declaration' && !modifiers(type).includes('abstract'));
  const testClasses = classes.filter((type) => membersOf(type).some((member) => member.type === 'method_declaration' && isTestMethod(member))
    && (type.namedChildren.some((child) => child.type === 'base_clause') || (type.childForFieldName('name')?.text ?? '').endsWith(TEST_CLASS_SUFFIX)));
  const found = findSubject(file, testClasses[0] ?? null, ctx);
  model.subject = found.subject;
  const seen = new Map<string, number>();
  const taken: Array<{ held: Held[]; releases: string[]; into: NFile['fileResources']; at: SyntaxNode }> = [];
  const afterReleases: Array<{ covers: SyntaxNode; tokens: string[] }> = [];

  for (const type of testClasses) {
    const title = type.childForFieldName('name')?.text ?? path.posix.basename(file.path);
    const members = membersOf(type);
    const traits = members.filter((member) => member.type === 'use_declaration').flatMap((use) => use.namedChildren.map((name) => lastName(name.text)));
    const base = (acquiredIn: BodyContext['acquiredIn'], env: Env, restores = false): BodyContext => ({
      ...shared, env, subject: found.name, acquiredIn, restores, resetsDatabase: traits.some((name) => includes(DATABASE_RESET_TRAITS, name)),
    });
    const suite: NSuite = { title, span: spanOfNode(type), modifiers: [], hooks: [], testIds: [], suites: [] };
    const methods = members.filter((member) => member.type === 'method_declaration');
    for (const method of methods) {
      const body = bodyOf(method);
      if (!body) continue;
      const env = copyEnv(env0);
      learnNames(method, env, true, mockOf(shared.mockeryNames));
      const hook = hookOf(method);
      if (hook) {
        const restores = hook === 'afterEach' || hook === 'afterAll';
        const facts = readBody(body, base('hook', env, restores));
        suite.hooks.push({ span: spanOfNode(method), kind: hook, scope: 'suite', releases: [...new Set(facts.releases)], assertions: facts.assertions, waits: facts.waits, selectors: facts.selectors, data: facts.data });
        // A setup that always skips switches off every test of the class.
        if ((hook === 'beforeEach' || hook === 'beforeAll') && facts.skip?.unconditional) suite.modifiers = [facts.skip.todo ? 'todo' : 'skip'];
        model.fileMocks.push(...facts.mocks);
        taken.push({ held: facts.held, releases: facts.releases, into: model.fileResources, at: method });
        if (restores) afterReleases.push({ covers: type, tokens: facts.releases });
        continue;
      }
      if (!isTestMethod(method)) continue;
      const marks = attributesOf(method);
      const tags = tagsOf(method);
      const name = stringValue(marks.find((mark) => mark.name === TITLE_ATTRIBUTE)?.args[0]) ?? (tagged(tags, TITLE_TAG)[0]?.[1] || null) ?? methodName(method);
      const fullTitle = [title, name].join(' > ');
      const occurrence = seen.get(fullTitle) ?? 0;
      seen.set(fullTitle, occurrence + 1);
      const docblock = docblockOf(method);
      const whole = spanOfNode(method);
      const span = docblock ? { ...whole, startLine: docblock.startPosition.row + 1, startColumn: docblock.startPosition.column + 1 } : whole;
      const test: NTest = emptyTest({ id: testId(file.path, fullTitle, occurrence), title: name, fullTitle, suitePath: [title], span, bodySpan: spanOfNode(body) });
      const facts = readBody(body, base('test', env));
      if (facts.skip) {
        const { todo, ...skip } = facts.skip;
        test.skip = skip;
        if (skip.unconditional) test.modifiers = [todo ? 'todo' : 'skip'];
      } else if (marks.some((mark) => includes(CONDITION_ATTRIBUTES, mark.name)) || tagged(tags, CONDITION_TAG).length > 0) {
        test.skip = { unconditional: false, conditional: true, reason: tagged(tags, CONDITION_TAG)[0]?.[1] || null };
      }
      const provider = marks.find((mark) => includes(PROVIDER_ATTRIBUTES, mark.name));
      const providerName = provider ? (provider.name === PROVIDER_ATTRIBUTES[0] ? stringValue(provider.args[0]) : null) : tagged(tags, PROVIDER_TAG)[0]?.[1].split(/\s+/)[0] ?? null;
      // `@testWith` gives one case per line: the line of the tag, and each line under it that starts with `[`.
      const continued = [...(docblock?.text ?? '').matchAll(new RegExp(`@${CASE_TAG}[^\\n]*((?:\\n\\s*\\*\\s*\\[[^\\n]*)*)`, 'g'))].reduce((sum, match) => sum + match[1]!.split('\n').length - 1, 0);
      const rows = marks.filter((mark) => includes(CASE_ATTRIBUTES, mark.name)).length + tags.filter(([tag]) => tag === CASE_TAG).length + continued;
      if (provider || providerName) test.parameterized = { source: 'DataProvider', cases: casesOf(methods.find((candidate) => methodName(candidate) === providerName)) };
      else if (rows > 0) test.parameterized = { source: 'table', cases: rows };
      test.expectsException = facts.expectsException || tagged(tags, EXPECTED_EXCEPTION_TAG).length > 0;
      // `#[DoesNotPerformAssertions]`: the test says that not throwing is its check, as `expectNotToPerformAssertions()` does in the body.
      if (marks.some((mark) => mark.name === NO_ASSERTIONS_ATTRIBUTE) || tagged(tags, NO_ASSERTIONS_TAG).length > 0) {
        facts.assertions.unshift({
          span: { ...span, endLine: span.startLine }, text: NO_ASSERTIONS_ATTRIBUTE, kind: 'throws', library: 'phpunit', actual: null, expected: null, matcher: NO_ASSERTIONS_ATTRIBUTE, negated: true,
          soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null,
        });
      }
      Object.assign(test, { assertions: facts.assertions, tryBlocks: facts.tryBlocks, waits: facts.waits, selectors: facts.selectors, steps: facts.steps, data: facts.data, mocks: facts.mocks });
      test.statementCount = body.namedChildren.filter((node) => !isComment(node)).length;
      test.bodyHash = bodyHash(tokensOf(body));
      taken.push({ held: facts.held, releases: facts.releases, into: test.resources, at: method });
      model.tests.push(test);
      suite.testIds.push(test.id);
    }
    model.suites.push(suite);
  }

  // A resource is given back in its own body, or in a teardown of its class.
  for (const { held, releases, into, at } of taken) {
    const later = afterReleases.filter(({ covers }) => covers.startIndex <= at.startIndex && at.endIndex <= covers.endIndex).flatMap(({ tokens }) => tokens);
    for (const { resource, tokens } of held) into.push({ ...resource, released: resource.released || tokens.some((token) => releases.includes(token) || later.includes(token)) });
  }
  const byPosition = (a: { span: Span }, b: { span: Span }): number => a.span.startLine - b.span.startLine || a.span.startColumn - b.span.startColumn;
  model.fileMocks.sort(byPosition);
  model.fileResources.sort(byPosition);
  model.tests.sort(byPosition);
  if (model.tests.length > 0) model.role = 'test';
  else if (otherRunner(root)) Object.assign(model, { role: 'test', parseStatus: 'llm-only', capabilities: [], runner: 'unknown', suppressions: model.suppressions });
  return model;
}

// Without a syntax tree (SPEC.md Section 7.2): the lexical scanner finds the test methods by their name, attribute or docblock tag,
// the lines that check something and the fixed sleeps. It works on lines and on the nesting of braces.
const LEXICAL_FUNCTION = /\bfunction\s+(\w+)\s*\(/;
const LEXICAL_MARK = /#\[\s*(?:\\?[\w\\]*\\)?Test\b|@test\b/;
const LEXICAL_SKIP = /->markTest(?:Skipped|Incomplete)\s*\(|::markTest(?:Skipped|Incomplete)\s*\(/;
const LEXICAL_ASSERTION = /(?:->|::)(?:assert\w+|fail|expectException\w*)\s*\(|->(?:shouldReceive|expects)\s*\(/;
const LEXICAL_SLEEP = /\b(u?sleep)\s*\(\s*(\d+)\s*\)/;

export function normalizePhpLexical(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const lines = scanLines(file.text, PHP_LEXICAL);
  const model = emptyModel(file, frameworks, ctx, 'failed');
  const span = (first: ScannedLine, last: ScannedLine = first): Span => ({ startLine: first.line, startColumn: first.indent + 1, endLine: last.line, endColumn: last.text.length + 1 });
  model.suppressions = lines.flatMap((line) => line.comments.flatMap((comment) => parseSuppression(comment.text, { ...span(line), startColumn: comment.column }) ?? []));
  const seen = new Map<string, number>();
  lines.forEach((line, at) => {
    const name = LEXICAL_FUNCTION.exec(line.codeNoStrings)?.[1];
    const marked = at > 0 && (LEXICAL_MARK.test(lines[at - 1]!.text) || LEXICAL_MARK.test(line.text));
    if (!name || (!name.startsWith(TEST_PREFIX) && !marked) || /\b(static|private|protected)\b/.test(line.codeNoStrings)) return;
    let depth = 0;
    let end = -1;
    for (let next = at; next < lines.length && end < 0; next += 1) {
      const code = lines[next]!.codeNoStrings;
      depth += code.split('{').length - code.split('}').length;
      if (depth <= 0 && code.includes('}')) end = next;
    }
    if (end < 0) return;
    const body = lines.slice(at + 1, end).filter((candidate) => candidate.codeNoStrings.trim() !== '' && !/^[{}]$/.test(candidate.codeNoStrings.trim()));
    const occurrence = seen.get(name) ?? 0;
    seen.set(name, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, name, occurrence), title: name, fullTitle: name, suitePath: [], span: span(line, lines[end]), bodySpan: span(line, lines[end]) });
    test.statementCount = body.length;
    for (const candidate of body) {
      const where = { span: span(candidate), text: clipText(candidate.text.trim()) };
      if (LEXICAL_SKIP.test(candidate.codeNoStrings) && test.skip === null) Object.assign(test, { modifiers: ['skip'], skip: { unconditional: true, conditional: false, reason: null } });
      if (LEXICAL_ASSERTION.test(candidate.codeNoStrings)) {
        test.assertions.push({ ...where, kind: 'other', library: 'unknown', actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null });
      }
      const sleep = LEXICAL_SLEEP.exec(candidate.codeNoStrings);
      if (sleep) test.waits.push({ ...where, kind: 'fixed-sleep', ms: sleep[1] === 'sleep' ? Number(sleep[2]) * 1000 : Math.round(Number(sleep[2]) / 1000) });
    }
    model.tests.push(test);
  });
  if (model.tests.length > 0) Object.assign(model, { role: 'test', parseStatus: 'partial', capabilities: [...LEXICAL_CAPABILITIES] });
  return model;
}

/** Which runner and libraries one file uses: PHPUnit for every test class, and browser libraries from the `use` statements and the project. */
export function detectPhpFrameworks(file: SourceFile): FrameworkGuess {
  const code = scanLines(file.text, PHP_LEXICAL).map((line) => line.codeNoStrings).join('\n');
  const declared = file.project?.frameworks ?? [];
  const uses = Object.keys(LIBRARY_NAMESPACES).some((home) => new RegExp(`\\buse\\s+\\\\?${home.replace(/\\/g, '\\\\')}\\\\`).test(code));
  const libraries = [...new Set([...(uses ? ['selenium' as const] : []), ...declared.filter((id) => id === 'selenium')])];
  const direct = /\bextends\s+\\?(?:PHPUnit\\Framework\\)?TestCase\b|\buse\s+PHPUnit\\Framework\\TestCase\b/.test(code);
  return { runner: 'phpunit', libraries, confidence: direct ? 'high' : declared.includes('phpunit') ? 'medium' : 'low' };
}

