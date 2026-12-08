// C#: from a syntax tree to the normalized model (SPEC.md Sections 8.1 and 9.4). This file finds
// the structure of a file: classes (suites, nested ones too), tests, hooks, skips, data-driven
// cases, usings and suppression comments. body.ts reads what each body checks and does. This
// file puts the two together and matches each resource with the teardown that gives it back.
import path from 'node:path';
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, FrameworkId, NFile, NHook, NImport, NSuite, NSuppression, NTest, Span } from '../../model/types.js';
import { JAVA_LEXICAL, scanLines, type ScannedLine } from '../../parse/lexical.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { matchGlob } from '../../util/glob.js';
import type { AdapterContext, FrameworkGuess, HelperDef, ParsedFile, SourceFile } from '../types.js';
import { readBody, readCalls, type BodyContext, type BodyFacts, type Held } from './body.js';
import { argumentName, copyEnv, emptyEnv, includes, isComment, learnNames, own, simpleName, stringValue, tokensOf, type Env } from './syntax.js';
import {
  CASE_ATTRIBUTES, CONDITIONAL_SKIP_ATTRIBUTES, DISPLAY_NAME_ARGUMENT, EXPECTED_EXCEPTION_ATTRIBUTE, FRAMEWORK_NAMESPACES, HOOK_ATTRIBUTES, HOOK_METHODS, LIBRARY_NAMESPACES, LIFETIME_INTERFACES, RUNNERS,
  SKIP_ARGUMENT, SKIP_ATTRIBUTES, SKIP_CONDITION_ARGUMENTS, TEST_ATTRIBUTES, TEST_CLASS_SUFFIXES,
} from './vocab.js';

export const DOTNET_CAPABILITIES: Capability[] = [
  'tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'mocks', 'subject', 'network', 'data', 'resources',
  'body-hash', 'helpers', 'reachability',
];
const LEXICAL_CAPABILITIES: Capability[] = ['tests', 'modifiers', 'assertions', 'waits'];
const TYPES = /^(class|struct|record)_declaration$/;

export interface Attribute { name: string; args: SyntaxNode[] }
/** `[Test, Ignore("why")]`: the attributes of a declaration, by simple name without `Attribute`. */
export function attributesOf(declaration: SyntaxNode): Attribute[] {
  return declaration.namedChildren.filter((child) => child.type === 'attribute_list').flatMap((list) => list.namedChildren.filter((child) => child.type === 'attribute')).map((attribute) => ({
    name: simpleName(attribute.childForFieldName('name')).replace(/Attribute$/, ''),
    args: (attribute.namedChildren.find((child) => child.type === 'attribute_argument_list')?.namedChildren ?? []).filter((arg) => arg.type === 'attribute_argument').map((arg) => arg.namedChildren.at(-1)!),
  }));
}
const named = (mark: Attribute, name: string): SyntaxNode | undefined => mark.args.find((arg) => argumentName(arg) === name);
const firstText = (mark: Attribute | undefined): string | null => (mark ? mark.args.filter((arg) => argumentName(arg) === null).map((arg) => stringValue(arg)).find((text) => text !== null) ?? null : null);
/** What runs when a method is called: its block, or the expression after `=>`. */
export const bodyOf = (method: SyntaxNode): SyntaxNode | null => method.childForFieldName('body') ?? method.namedChildren.find((child) => child.type === 'arrow_expression_clause') ?? null;
const methodName = (method: SyntaxNode): string => method.childForFieldName('name')?.text ?? '';
const isTestMethod = (marks: readonly Attribute[]): boolean => marks.some((mark) => mark.name in TEST_ATTRIBUTES);
const hookOf = (method: SyntaxNode, marks: readonly Attribute[], lifetime: boolean): { kind: NHook['kind']; global?: true } | null => {
  const marked = marks.map((mark) => own(HOOK_ATTRIBUTES, mark.name)).find((hook) => hook !== undefined);
  if (marked) return marked;
  if (!lifetime) return null;
  if (method.type === 'constructor_declaration') return { kind: 'beforeEach' };
  const kind = own(HOOK_METHODS, methodName(method));
  return kind && (method.childForFieldName('parameters')?.namedChildCount ?? 0) === 0 ? { kind } : null;
};

/** The usings of a file. A namespace import names every type in it, which is written `*`. */
export function readUsings(root: SyntaxNode): NImport[] {
  return root.descendantsOfType('using_directive').filter((node): node is SyntaxNode => node !== null).map((node) => {
    const target = node.namedChildren.at(-1)!;
    const alias = node.namedChildren.length > 1 && node.namedChildren[0]!.type === 'identifier' ? node.namedChildren[0]!.text : null;
    const source = target.text.replace(/\s+/g, '');
    return { span: spanOfNode(node), source, names: [alias ?? '*'], typeOnly: false, framework: LIBRARY_NAMESPACES.some((home) => source.startsWith(home)) };
  });
}

/** The class under test, from `subjectMap` or from the name of the test class: `CartServiceTests` tests `CartService`. */
function findSubject(file: SourceFile, className: string | null, ctx: AdapterContext): { subject: NFile['subject']; name: string | null } {
  const map = ctx.config.rules['QCR-M001']?.options['subjectMap'];
  for (const [glob, module] of Object.entries(map !== null && typeof map === 'object' ? map : {})) {
    if (typeof module === 'string' && matchGlob(glob, file.path)) return { subject: { module, via: 'subjectMap' }, name: module.slice(module.lastIndexOf('.') + 1) };
  }
  const suffix = TEST_CLASS_SUFFIXES.find((ending) => className?.endsWith(ending) && className.length > ending.length);
  return suffix ? { subject: { module: className!.slice(0, -suffix.length), via: 'class-under-test' }, name: className!.slice(0, -suffix.length) } : { subject: null, name: null };
}

export function emptyModel(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext, parseStatus: NFile['parseStatus']): NFile {
  return {
    path: file.path, language: 'csharp', languageHint: null, adapter: 'dotnet', tier: 2, runner: ctx.config.framework === 'auto' ? frameworks.runner : ctx.config.framework,
    libraries: frameworks.libraries, role: 'support', parseStatus, capabilities: [], suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

/** The base context for reading the bodies of one file: the names its fields and assignments make known. */
export function fileEnv(root: SyntaxNode): Env {
  const env = emptyEnv();
  for (const node of root.descendantsOfType(['field_declaration', 'property_declaration', 'assignment_expression'])) if (node) learnNames(node, env, false);
  return env;
}

/**
 * Methods whose own body holds an assertion, for the helper index: a page object's `ExpectLoadedAsync`, a private `ExpectPriceAsync`.
 * Tests and hooks are left out: nothing calls them.
 */
export function collectHelpers(root: SyntaxNode, file: string, runner: FrameworkId): HelperDef[] {
  const env = fileEnv(root);
  const helpers: HelperDef[] = [];
  for (const method of root.descendantsOfType('method_declaration')) {
    const body = method && bodyOf(method);
    if (!method || !body || isTestMethod(attributesOf(method)) || attributesOf(method).some((mark) => mark.name in HOOK_ATTRIBUTES)) continue;
    const local = copyEnv(env);
    learnNames(method, local, true);
    const facts = readBody(body, { env: local, runner, nsubstitute: false, isHelper: () => false, subject: null, acquiredIn: 'file', restores: false, testIdAttributes: [] });
    if (!facts.assertions.some((assertion) => assertion.library !== 'throw') && !facts.expectsException) continue;
    let owner = method.parent;
    while (owner && !TYPES.test(owner.type)) owner = owner.parent;
    helpers.push({ name: methodName(method), owner: owner?.childForFieldName('name')?.text ?? null, file, span: spanOfNode(method) });
  }
  return helpers;
}

/**
 * Where the helpers of a file may be: a class it names in its own folder, or in the folder that a `using` of the same root namespace
 * points to (`using Shop.E2E.Pages;` in `Shop.E2E` is the `Pages` folder). Root-relative guesses; not all of them exist.
 */
export function supportFilesOf(file: SourceFile, root: SyntaxNode): string[] {
  const dir = path.posix.dirname(file.path);
  const own = (root.descendantsOfType(['file_scoped_namespace_declaration', 'namespace_declaration'])[0]?.childForFieldName('name')?.text ?? '').split('.').filter(Boolean);
  const folders = [dir];
  for (const using of readUsings(root).filter((entry) => !entry.framework)) {
    const parts = using.source.split('.');
    let common = 0;
    while (common < own.length && parts[common] === own[common]) common += 1;
    if (common > 0) folders.push(path.posix.join(dir, ...Array<string>(own.length - common).fill('..'), ...parts.slice(common)));
  }
  const names = new Set<string>();
  for (const node of root.descendantsOfType(['object_creation_expression', 'variable_declaration', 'parameter', 'base_list'])) {
    for (const type of node?.descendantsOfType('identifier') ?? []) if (type && /^[A-Z]\w*$/.test(type.text)) names.add(type.text);
  }
  const guesses = folders.flatMap((folder) => [...names].map((name) => path.posix.normalize(path.posix.join(folder, `${name}.cs`))));
  return [...new Set(guesses)].filter((guess) => !guess.startsWith('..') && guess !== file.path);
}

export function normalizeDotnet(parsed: ParsedFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const { file } = parsed;
  const model = emptyModel(file, frameworks, ctx, parsed.parseStatus);
  model.capabilities = [...DOTNET_CAPABILITIES];
  const root = parsed.tree!.rootNode;
  model.imports = readUsings(root);
  const firstCode = root.namedChildren.find((node) => !isComment(node));
  model.suppressions = root.descendantsOfType('comment').flatMap((comment): NSuppression[] => {
    const found = comment && parseSuppression(comment.text, spanOfNode(comment));
    return found && !(found.scope === 'file' && firstCode && comment.startIndex > firstCode.startIndex) ? [found] : [];
  });
  const shared = fileEnv(root);
  const local = new Set(collectHelpers(root, file.path, model.runner).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  const nsubstitute = model.imports.some((entry) => entry.source.startsWith('NSubstitute'));
  const types: SyntaxNode[] = [];
  const findTypes = (node: SyntaxNode): void => {
    for (const child of node.namedChildren) {
      if (TYPES.test(child.type)) types.push(child);
      else if (/namespace_declaration$|^declaration_list$/.test(child.type)) findTypes(child);
    }
  };
  findTypes(root);
  const firstTestClass = types.find((type) => type.descendantsOfType('method_declaration').some((method) => method !== null && isTestMethod(attributesOf(method))));
  const found = findSubject(file, firstTestClass?.childForFieldName('name')?.text ?? null, ctx);
  model.subject = found.subject;
  const base = (acquiredIn: BodyContext['acquiredIn'], env: Env, restores = false): BodyContext => ({
    env, runner: model.runner, nsubstitute, isHelper, subject: found.name, acquiredIn, restores, testIdAttributes: [ctx.config.testIdAttribute, 'data-testid', 'data-test', 'data-qa'],
  });
  const seen = new Map<string, number>();
  const taken: Array<{ held: Held[]; releases: string[]; into: NFile['fileResources']; at: SyntaxNode }> = [];
  const afterReleases: Array<{ covers: SyntaxNode; tokens: string[] }> = [];

  const visitType = (declaration: SyntaxNode, parent: NSuite | null, suitePath: string[]): void => {
    const marks = attributesOf(declaration);
    const title = declaration.childForFieldName('name')?.text ?? path.posix.basename(file.path);
    const suite: NSuite = { title, span: spanOfNode(declaration), modifiers: marks.some((mark) => includes(SKIP_ATTRIBUTES, mark.name)) ? ['skip'] : [], hooks: [], testIds: [], suites: [] };
    const members = declaration.childForFieldName('body')?.namedChildren ?? [];
    const methods = members.filter((member) => member.type === 'method_declaration' || member.type === 'constructor_declaration');
    const hasTests = methods.some((method) => isTestMethod(attributesOf(method)));
    const bases = declaration.namedChildren.find((child) => child.type === 'base_list')?.namedChildren.map((type) => simpleName(type)) ?? [];
    const lifetime = hasTests || bases.some((name) => includes(LIFETIME_INTERFACES, name));
    const classEnv = copyEnv(shared);
    const fieldFacts: BodyFacts = { assertions: [], expectsException: false, tryBlocks: [], skip: null, waits: [], selectors: [], steps: [], data: [], mocks: [], held: [], releases: [] };
    for (const field of members.filter((member) => member.type === 'field_declaration')) readCalls(field, base('file', classEnv), fieldFacts);
    model.fileMocks.push(...fieldFacts.mocks);
    taken.push({ held: fieldFacts.held, releases: fieldFacts.releases, into: model.fileResources, at: declaration });

    for (const method of methods) {
      const methodMarks = attributesOf(method);
      const body = bodyOf(method);
      if (!body) continue;
      const env = copyEnv(classEnv);
      learnNames(method, env, true);
      const hook = hookOf(method, methodMarks, lifetime);
      if (hook) {
        const restores = hook.kind === 'afterEach' || hook.kind === 'afterAll';
        const facts = readBody(body, base('hook', env, restores));
        suite.hooks.push({ span: spanOfNode(method), kind: hook.kind, scope: hook.global ? 'global' : 'suite', releases: [...new Set(facts.releases)], assertions: facts.assertions, waits: facts.waits, selectors: facts.selectors, data: facts.data });
        model.fileMocks.push(...facts.mocks);
        taken.push({ held: facts.held, releases: facts.releases, into: model.fileResources, at: method });
        if (restores) afterReleases.push({ covers: declaration, tokens: facts.releases });
        continue;
      }
      const testMark = methodMarks.find((mark) => mark.name in TEST_ATTRIBUTES);
      if (!testMark) continue;
      const name = stringValue(named(testMark, DISPLAY_NAME_ARGUMENT)) ?? (testMark.name.startsWith('TestMethod') ? firstText(testMark) : null) ?? methodName(method);
      const fullTitle = [...suitePath, title, name].join(' > ');
      const occurrence = seen.get(fullTitle) ?? 0;
      seen.set(fullTitle, occurrence + 1);
      const test: NTest = emptyTest({ id: testId(file.path, fullTitle, occurrence), title: name, fullTitle, suitePath: [...suitePath, title], span: spanOfNode(method), bodySpan: spanOfNode(body) });
      const facts = readBody(body, base('test', env));
      const ignored = methodMarks.find((mark) => includes(SKIP_ATTRIBUTES, mark.name));
      const skipArgument = methodMarks.map((mark) => named(mark, SKIP_ARGUMENT)).find((arg) => arg !== undefined);
      const conditional = methodMarks.some((mark) => includes(CONDITIONAL_SKIP_ATTRIBUTES, mark.name) || SKIP_CONDITION_ARGUMENTS.some((arg) => named(mark, arg)));
      if (ignored || (skipArgument && !conditional)) {
        test.skip = { unconditional: true, conditional: false, reason: ignored ? firstText(ignored) : stringValue(skipArgument) };
        test.modifiers = ['skip'];
      } else if (conditional) test.skip = { unconditional: false, conditional: true, reason: stringValue(skipArgument) };
      else test.skip = facts.skip;
      const cases = methodMarks.filter((mark) => mark.name in CASE_ATTRIBUTES);
      if (cases.length > 0) {
        const fromMember = cases.some((mark) => CASE_ATTRIBUTES[mark.name] === 'DataProvider');
        test.parameterized = { source: fromMember ? 'DataProvider' : 'table', cases: fromMember ? null : cases.length };
      }
      test.expectsException = facts.expectsException || methodMarks.some((mark) => mark.name === EXPECTED_EXCEPTION_ATTRIBUTE);
      Object.assign(test, { assertions: facts.assertions, tryBlocks: facts.tryBlocks, waits: facts.waits, selectors: facts.selectors, steps: facts.steps, data: facts.data, mocks: facts.mocks });
      test.statementCount = body.type === 'block' ? body.namedChildren.filter((node) => !isComment(node)).length : 1;
      test.bodyHash = bodyHash(tokensOf(body));
      taken.push({ held: facts.held, releases: facts.releases, into: test.resources, at: method });
      model.tests.push(test);
      suite.testIds.push(test.id);
    }
    for (const inner of members.filter((member) => TYPES.test(member.type))) visitType(inner, suite, [...suitePath, title]);
    if (suite.testIds.length > 0 || suite.hooks.length > 0 || suite.suites.length > 0) (parent ? parent.suites : model.suites).push(suite);
  };
  for (const type of types) visitType(type, null, []);

  // A resource is given back in its own body, or in a teardown of its class or of a class around it.
  for (const { held, releases, into, at } of taken) {
    const later = afterReleases.filter(({ covers }) => covers.startIndex <= at.startIndex && at.endIndex <= covers.endIndex).flatMap(({ tokens }) => tokens);
    for (const { resource, tokens } of held) into.push({ ...resource, released: resource.released || tokens.some((token) => releases.includes(token) || later.includes(token)) });
  }
  const byPosition = (a: { span: Span }, b: { span: Span }): number => a.span.startLine - b.span.startLine || a.span.startColumn - b.span.startColumn;
  model.fileMocks.sort(byPosition);
  model.fileResources.sort(byPosition);
  model.tests.sort(byPosition);
  if (model.tests.length > 0) model.role = 'test';
  return model;
}

// Without a syntax tree (SPEC.md Section 7.2): the lexical scanner finds the test methods by their attributes, the lines that
// check something and the fixed sleeps. It works on lines and on the nesting of braces.
const LEXICAL_TEST = new RegExp(`[[,]\\s*(?:${Object.keys(TEST_ATTRIBUTES).join('|')})(?:Attribute)?\\s*[\\](,]`);
const LEXICAL_ATTRIBUTE = /^\s*\[/;
const LEXICAL_SKIP = /[[,]\s*(?:Ignore|Explicit)\b|\bSkip\s*=/;
const LEXICAL_ASSERTION = /\b(?:Assert|ClassicAssert|StringAssert|CollectionAssert)\.\w+|\.Should\(\)\.|\bExpect\(|\.Verify\(|\.Received\(/;
const LEXICAL_SLEEP = /\b(?:Thread\.Sleep|Task\.Delay|WaitForTimeoutAsync)\(\s*(\d+)\s*\)/;

export function normalizeDotnetLexical(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const lines = scanLines(file.text, JAVA_LEXICAL);
  const model = emptyModel(file, frameworks, ctx, 'failed');
  const span = (first: ScannedLine, last: ScannedLine = first): Span => ({ startLine: first.line, startColumn: first.indent + 1, endLine: last.line, endColumn: last.text.length + 1 });
  model.suppressions = lines.flatMap((line) => line.comments.flatMap((comment) => parseSuppression(comment.text, { ...span(line), startColumn: comment.column }) ?? []));
  const seen = new Map<string, number>();
  lines.forEach((line, index) => {
    if (!LEXICAL_TEST.test(line.codeNoStrings)) return;
    let first = index;
    while (first > 0 && LEXICAL_ATTRIBUTE.test(lines[first - 1]!.codeNoStrings)) first -= 1;
    let at = index;
    while (at < lines.length && LEXICAL_ATTRIBUTE.test(lines[at]!.codeNoStrings)) at += 1;
    const name = /(\w+)\s*\(/.exec(lines[at]?.codeNoStrings ?? '')?.[1];
    let depth = 0;
    let end = -1;
    for (let next = at; next < lines.length && end < 0; next += 1) {
      const code = lines[next]!.codeNoStrings;
      depth += code.split('{').length - code.split('}').length;
      if (depth <= 0 && code.includes('}')) end = next;
    }
    if (!name || end < 0) return;
    const body = lines.slice(at + 1, end).filter((candidate) => candidate.codeNoStrings.trim() !== '' && !/^[{}]$/.test(candidate.codeNoStrings.trim()));
    const occurrence = seen.get(name) ?? 0;
    seen.set(name, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, name, occurrence), title: name, fullTitle: name, suitePath: [], span: span(lines[first]!, lines[end]), bodySpan: span(lines[at]!, lines[end]) });
    if (lines.slice(first, at).some((mark) => LEXICAL_SKIP.test(mark.codeNoStrings))) Object.assign(test, { modifiers: ['skip'], skip: { unconditional: true, conditional: false, reason: null } });
    test.statementCount = body.length;
    for (const candidate of body) {
      const where = { span: span(candidate), text: clipText(candidate.text.trim()) };
      if (LEXICAL_ASSERTION.test(candidate.codeNoStrings)) {
        test.assertions.push({ ...where, kind: 'other', library: 'unknown', actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null });
      }
      const sleep = LEXICAL_SLEEP.exec(candidate.codeNoStrings);
      if (sleep) test.waits.push({ ...where, kind: 'fixed-sleep', ms: Number(sleep[1]) });
    }
    model.tests.push(test);
  });
  if (model.tests.length > 0) Object.assign(model, { role: 'test', parseStatus: 'partial', capabilities: [...LEXICAL_CAPABILITIES] });
  return model;
}

/** Which runner and libraries one file uses, from its text: test attributes first, then usings, then the project. */
export function detectDotnetFrameworks(file: SourceFile): FrameworkGuess {
  const code = scanLines(file.text, JAVA_LEXICAL).map((line) => line.codeNoStrings).join('\n');
  const declared = file.project?.frameworks ?? [];
  const usings = Object.entries(FRAMEWORK_NAMESPACES).filter(([home]) => new RegExp(`\\busing\\s+(?:static\\s+)?${home.replace(/\./g, '\\.')}\\b`).test(code)).map(([, id]) => id);
  const marked = [...new Set(Object.entries(TEST_ATTRIBUTES).filter(([name]) => new RegExp(`[\\[,]\\s*(?:[\\w.]+\\.)?${name}(?:Attribute)?\\s*[\\](,]`).test(code)).map(([, runner]) => runner))];
  const runners = [...marked, ...usings.filter((id) => RUNNERS.includes(id)), ...declared.filter((id) => RUNNERS.includes(id))];
  const runner: FrameworkId = file.project?.evidence[0]?.startsWith('config: ') && runners.length > 0 ? declared.find((id) => runners.includes(id)) ?? runners[0]! : runners[0] ?? 'unknown';
  const libraries = [...new Set([...usings, ...declared])].filter((id) => id === 'playwright-dotnet' || id === 'selenium');
  if (/\bExpect\(|\b(?:Page|Context|Browser)Test\b/.test(code) && /Playwright/.test(code) && !libraries.includes('playwright-dotnet')) libraries.push('playwright-dotnet');
  return { runner, libraries, confidence: marked.length === 1 ? 'high' : runners.length > 0 ? 'medium' : 'low' };
}

