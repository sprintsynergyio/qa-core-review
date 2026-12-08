// Kotlin: from a syntax tree to the normalized model (SPEC.md Sections 8.1 and 9.4). This file
// finds the structure of a file: JUnit and kotlin.test classes (suites, `@Nested inner` ones
// too), Kotest specs with their groups, tests and hooks, skips and focus, data-driven cases,
// imports and suppression comments. body.ts reads what each body checks and does. This file puts
// the two together and matches each resource with the teardown that gives it back.
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, FrameworkId, NFile, NHook, NImport, NSuite, NSuppression, NTest, Span } from '../../model/types.js';
import { JAVA_LEXICAL, scanLines, type ScannedLine } from '../../parse/lexical.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { matchGlob } from '../../util/glob.js';
import type { AdapterContext, FrameworkGuess, HelperDef, ParsedFile, SourceFile } from '../types.js';
import { emptyFacts, readBody, readCalls, type BodyContext, type Held } from './body.js';
import { argumentsOf, bare, chainOf, copyEnv, declarationOf, emptyEnv, includes, isComment, learnNames, named, own, stringValue, tokensOf, unwrap, type Env, type Link } from './syntax.js';
import {
  ARGUMENT_SOURCES, BANG, BODY_WRAPPERS, CONDITION_ANNOTATIONS, CONDITION_ARGUMENTS, CONDITION_REASON_ELEMENT, CONFIG_CALL, CONTAINERS, DATA_TESTS, DISPLAY_NAME_ANNOTATION, ENABLED_ARGUMENT,
  FLUENT_HOMES, FOCUS_NAME, FOCUS_PREFIX, FRAMEWORK_PACKAGES, HOOK_ANNOTATIONS, INJECT_ANNOTATIONS, KOTEST_HOOKS, LEXICAL_ASSERTION, LEXICAL_FOCUS, LEXICAL_SKIP, LEXICAL_SLEEP, LEXICAL_TEST, MOCK_ANNOTATIONS,
  NESTED_ANNOTATION, SKIP_ANNOTATIONS, SKIP_PREFIX, SPEC_STYLES, SPY_ANNOTATIONS, STRING_CONTAINERS, TESTS, TEST_ANNOTATIONS, TEST_FILE_SUFFIXES, TEST_LIBRARY_PACKAGES,
} from './vocab.js';

export const KOTLIN_CAPABILITIES: Capability[] = [
  'tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'mocks', 'subject', 'data', 'resources', 'body-hash', 'helpers',
  'reachability',
];
const LEXICAL_CAPABILITIES: Capability[] = ['tests', 'modifiers', 'assertions', 'waits'];
const TYPES = /^(class|object)_declaration$/;
const KNOWN = new Set([...Object.keys(TEST_ANNOTATIONS), ...Object.keys(HOOK_ANNOTATIONS), ...Object.keys(SKIP_ANNOTATIONS), ...Object.keys(ARGUMENT_SOURCES), NESTED_ANNOTATION, DISPLAY_NAME_ANNOTATION]);
const isString = (node: SyntaxNode | null | undefined): boolean => node?.type === 'string_literal' || node?.type === 'multiline_string_literal';

/** The framework a qualified name belongs to: the longest package it starts with. */
export function frameworkOf(name: string): FrameworkId | null {
  const home = Object.keys(FRAMEWORK_PACKAGES).filter((candidate) => name === candidate || name.startsWith(`${candidate}.`)).sort((a, b) => b.length - a.length)[0];
  return home === undefined ? null : FRAMEWORK_PACKAGES[home]!;
}

interface Names { imports: NImport[]; resolve(written: string): string }
/** The imports of a file, and a way to name an annotation in full: `Test` after `import org.junit.jupiter.api.Test` is `org.junit.jupiter.api.Test`. */
export function readImports(root: SyntaxNode, runner: FrameworkId): Names {
  const imports: NImport[] = [];
  const names = new Map<string, string>();
  const wildcards: string[] = [];
  for (const node of root.namedChildren.filter((child) => child.type === 'import')) {
    const path = node.namedChildren.find((child) => child.type === 'qualified_identifier')?.text.replace(/\s+/g, '');
    if (!path) continue;
    const wildcard = node.children.some((child) => child?.type === '*');
    const alias = node.namedChildren.find((child) => child.type === 'identifier')?.text;
    if (wildcard) wildcards.push(path);
    else names.set(alias ?? path.slice(path.lastIndexOf('.') + 1), path);
    const framework = frameworkOf(path) !== null || TEST_LIBRARY_PACKAGES.some((home) => path === home || path.startsWith(`${home}.`));
    imports.push({ span: spanOfNode(node), source: path, names: [wildcard ? '*' : alias ?? path.slice(path.lastIndexOf('.') + 1)], typeOnly: false, framework });
  }
  const resolve = (written: string): string => {
    if (names.has(written)) return names.get(written)!;
    if (written.includes('.')) return written;
    const through = wildcards.map((home) => `${home}.${written}`).find((name) => KNOWN.has(name));
    if (through) return through;
    // Not imported, as in a file of the same package: a name of the vocabulary, for the runner of the file.
    const candidates = [...KNOWN].filter((name) => name.endsWith(`.${written}`));
    return candidates.find((name) => frameworkOf(name) === runner) ?? candidates[0] ?? written;
  };
  return { imports, resolve };
}

interface Mark { name: string; full: string; args: SyntaxNode[]; names: Map<string, SyntaxNode> }
/** The annotations of a declaration, each with its simple and full name: `@Disabled("why")`, `@ValueSource(strings = ["a"])`. */
function marksOf(declaration: SyntaxNode, names: Names): Mark[] {
  const modifiers = declaration.namedChildren.find((child) => child.type === 'modifiers');
  return (modifiers?.namedChildren ?? []).filter((child) => child.type === 'annotation').map((annotation) => {
    const invoked = annotation.namedChildren.find((child) => child.type === 'constructor_invocation');
    const written = (invoked ?? annotation).namedChildren.find((child) => child.type === 'user_type')?.text.replace(/\s+/g, '') ?? '';
    const { args, names: given } = argumentsOf(invoked?.namedChildren.find((child) => child.type === 'value_arguments'));
    return { name: written.slice(written.lastIndexOf('.') + 1), full: names.resolve(written), args, names: given };
  });
}
const firstString = (mark: Mark | undefined): string | null => mark?.args.map((arg) => stringValue(arg)).find((text) => text !== null) ?? null;
const nameOf = (declaration: SyntaxNode): string => bare(declaration.childForFieldName('name')?.text ?? '');

/** What runs when a function is called: its block, the lambda of `= runTest { }`, or the expression after `=`. */
export function bodyOf(fn: SyntaxNode): SyntaxNode | null {
  const body = fn.namedChildren.find((child) => child.type === 'function_body');
  const inner = body ? named(body)[0] : undefined;
  if (!inner || inner.type === 'block') return inner ?? null;
  const links = inner.type === 'call_expression' ? chainOf(inner) : [];
  return links.length === 1 && includes(BODY_WRAPPERS, links[0]!.name) && links[0]!.lambda ? links[0]!.lambda : inner;
}
const statementCount = (body: SyntaxNode): number => (/^(block|lambda_literal)$/.test(body.type) ? named(body).filter((child) => child.type !== 'lambda_parameters').length : 1);

/** The Kotest style a class extends, and the lambda given to it: `class CartSpec : StringSpec({ ... })`. */
function specOf(declaration: SyntaxNode): { style: string; lambda: SyntaxNode | null } | null {
  for (const spec of declaration.namedChildren.find((child) => child.type === 'delegation_specifiers')?.namedChildren ?? []) {
    const invoked = spec.namedChildren.find((child) => child.type === 'constructor_invocation');
    const style = (invoked ?? spec).descendantsOfType('user_type')[0]?.text.replace(/^.*\./, '') ?? '';
    if (!SPEC_STYLES.includes(style)) continue;
    const { args } = argumentsOf(invoked?.namedChildren.find((child) => child.type === 'value_arguments'));
    return { style, lambda: args.find((arg) => arg.type === 'lambda_literal') ?? null };
  }
  return null;
}

/** A Kotest call: a group, a test, a hook or a data test, with its title, its lambda and `.config(...)`. */
interface KotestCall { kind: 'container' | 'test' | 'hook' | 'data'; title: string; word: string; lambda: SyntaxNode; config: Link | null; args: SyntaxNode[] }
export function kotestCall(node: SyntaxNode): KotestCall | null {
  // FreeSpec `"group" - { }` and WordSpec `"group" should { }`.
  const [left, middle, right] = named(node);
  if (node.type === 'binary_expression' && node.childForFieldName('operator')?.type === '-' && isString(node.childForFieldName('left')) && node.childForFieldName('right')?.type === 'lambda_literal') {
    return { kind: 'container', title: stringValue(node.childForFieldName('left'))!, word: '-', lambda: node.childForFieldName('right')!, config: null, args: [] };
  }
  if (node.type === 'infix_expression' && isString(left) && includes(STRING_CONTAINERS, bare(middle?.text ?? '')) && right?.type === 'lambda_literal') return { kind: 'container', title: stringValue(left)!, word: bare(middle!.text), lambda: right, config: null, args: [] };
  if (node.type !== 'call_expression') return null;
  const links = chainOf(node);
  const lambda = links.at(-1)!.lambda;
  if (!lambda) return null;
  const config = links.length >= 2 && links.at(-1)!.name === CONFIG_CALL ? links.at(-1)! : null;
  const head = config ? links.at(-2)! : links.at(-1)!;
  const text = isString(head.node) ? head.node : head.name === '' && isString(head.object) ? head.object : null;
  if (text) return { kind: 'test', title: stringValue(text)!, word: '', lambda, config, args: [] };
  if (head.object !== null || links.length > (config ? 2 : 1)) return null;
  if (own(KOTEST_HOOKS, head.name) && !config) return { kind: 'hook', title: head.name, word: head.name, lambda, config: null, args: [] };
  if (includes(DATA_TESTS, head.name)) return { kind: 'data', title: `${head.name}(${clipText((head.args ?? []).map((arg) => arg.text).join(', '))})`, word: head.name, lambda, config: null, args: head.args ?? [] };
  const plain = /^[xf][a-zA-Z]/.test(head.name) && [...CONTAINERS, ...TESTS].includes(head.name.slice(1)) ? head.name.slice(1) : head.name;
  const title = stringValue(head.args?.[0]);
  if (title === null) return null;
  if (includes(CONTAINERS, plain)) return { kind: 'container', title, word: head.name, lambda, config, args: [] };
  return includes(TESTS, plain) ? { kind: 'test', title, word: head.name, lambda, config, args: [] } : null;
}

/** Skip and focus of a Kotest call: `xit`, `fit`, a name that starts with `!` or `f:`, `.config(enabled = false)`, `.config(enabledIf = { ... })`. */
function kotestMarks(call: KotestCall): { only: boolean; skip: NTest['skip'] } {
  const word = call.word;
  const prefixed = word.length > 1 && !includes([...CONTAINERS, ...TESTS], word);
  const enabled = call.config?.names.get(ENABLED_ARGUMENT)?.text;
  let skip: NTest['skip'] = null;
  if ((prefixed && word.startsWith(SKIP_PREFIX)) || call.title.startsWith(BANG) || enabled === 'false') skip = { unconditional: true, conditional: false, reason: null };
  else if ((enabled !== undefined && enabled !== 'true') || CONDITION_ARGUMENTS.some((name) => call.config?.names.has(name))) skip = { unconditional: false, conditional: true, reason: null };
  return { only: (prefixed && word.startsWith(FOCUS_PREFIX)) || call.title.startsWith(FOCUS_NAME), skip };
}

export function emptyModel(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext, parseStatus: NFile['parseStatus']): NFile {
  return {
    path: file.path, language: 'kotlin', languageHint: null, adapter: 'kotlin', tier: 2, runner: ctx.config.framework === 'auto' ? frameworks.runner : ctx.config.framework,
    libraries: frameworks.libraries, role: 'support', parseStatus, capabilities: [], suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
}

/** The class under test, from `subjectMap` or from the name of the test class: `CartServiceTest` and `CartServiceSpec` test `CartService`. */
function findSubject(file: SourceFile, className: string | null, ctx: AdapterContext): NFile['subject'] {
  const map = ctx.config.rules['QCR-M001']?.options['subjectMap'];
  for (const [glob, module] of Object.entries(map !== null && typeof map === 'object' ? map : {})) {
    if (typeof module === 'string' && matchGlob(glob, file.path)) return { module, via: 'subjectMap' };
  }
  const suffix = TEST_FILE_SUFFIXES.find((ending) => className?.endsWith(ending) && className.length > ending.length);
  return suffix ? { module: className!.slice(0, -suffix.length), via: 'class-under-test' } : null;
}

interface Setup { names: Names; runner: FrameworkId; fluent: boolean; restassured: boolean }
function setupOf(root: SyntaxNode, runner: FrameworkId): Setup {
  const names = readImports(root, runner);
  const uses = (home: string): boolean => names.imports.some((entry) => entry.source.startsWith(home));
  return { names, runner, fluent: FLUENT_HOMES.some(uses), restassured: uses('io.restassured') };
}
const isTest = (fn: SyntaxNode, names: Names): boolean => marksOf(fn, names).some((mark) => mark.full in TEST_ANNOTATIONS);
const hookOf = (fn: SyntaxNode, names: Names): { kind: NHook['kind']; global?: true } | null =>
  marksOf(fn, names).map((mark) => own(HOOK_ANNOTATIONS, mark.full)).find((hook) => hook !== undefined) ?? (fn.text.includes('override') ? own(KOTEST_HOOKS, nameOf(fn)) && { kind: KOTEST_HOOKS[nameOf(fn)]! } : null) ?? null;

/** The base names of a file: properties marked `@MockK` hold mocks. */
function fileEnv(root: SyntaxNode, names: Names): Env {
  const env = emptyEnv();
  const annotated = (node: SyntaxNode): boolean => marksOf(node, names).some((mark) => includes(MOCK_ANNOTATIONS, mark.name));
  for (const node of root.descendantsOfType('property_declaration')) if (node && !node.parent?.type.match(/^(block|lambda_literal|statement)$/)) learnNames(node, env, false, annotated);
  return env;
}

/** Functions whose own body holds an assertion, for the helper index: a page object's `assertBadge`, a top-level `expectQuantity`. */
export function collectHelpers(root: SyntaxNode, file: string, runner: FrameworkId): HelperDef[] {
  const setup = setupOf(root, runner);
  const env = fileEnv(root, setup.names);
  return root.descendantsOfType('function_declaration').flatMap((fn): HelperDef[] => {
    const body = fn && bodyOf(fn);
    if (!fn || !body || isTest(fn, setup.names) || hookOf(fn, setup.names)) return [];
    const local = copyEnv(env);
    learnNames(fn, local, true);
    const facts = readBody(body, { env: local, runner, fluent: setup.fluent, restassured: setup.restassured, isHelper: () => false, subject: null, acquiredIn: 'file', restores: false, testIdAttributes: [] });
    if (!facts.assertions.some((assertion) => assertion.library !== 'throw') && !facts.expectsException) return [];
    let owner = fn.parent;
    while (owner && !TYPES.test(owner.type)) owner = owner.parent;
    return [{ name: nameOf(fn), owner: owner ? nameOf(owner) : null, file, span: spanOfNode(fn) }];
  });
}

export function normalizeKotlin(parsed: ParsedFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const { file } = parsed;
  const model = emptyModel(file, frameworks, ctx, parsed.parseStatus);
  model.capabilities = [...KOTLIN_CAPABILITIES];
  const root = parsed.tree!.rootNode;
  const setup = setupOf(root, model.runner);
  const { names } = setup;
  model.imports = names.imports;
  const firstCode = root.namedChildren.find((node) => !isComment(node));
  model.suppressions = root.descendantsOfType(['line_comment', 'block_comment']).flatMap((comment): NSuppression[] => {
    const found = comment && parseSuppression(comment.text, spanOfNode(comment));
    return found && !(found.scope === 'file' && firstCode && comment.startIndex > firstCode.startIndex) ? [found] : [];
  });
  const shared = fileEnv(root, names);
  const local = new Set(collectHelpers(root, file.path, model.runner).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  const types: SyntaxNode[] = [];
  const findTypes = (node: SyntaxNode): void => {
    for (const child of node.namedChildren) {
      if (TYPES.test(child.type)) types.push(child);
    }
  };
  findTypes(root);
  const testClass = types.find((type) => specOf(type) || type.descendantsOfType('function_declaration').some((fn) => fn !== null && isTest(fn, names)));
  model.subject = findSubject(file, testClass ? nameOf(testClass) : null, ctx);
  const subject = model.subject?.module.slice(model.subject.module.lastIndexOf('.') + 1) ?? null;
  const base = (acquiredIn: BodyContext['acquiredIn'], env: Env, restores = false): BodyContext => ({
    env, runner: model.runner, fluent: setup.fluent, restassured: setup.restassured, isHelper, subject, acquiredIn, restores, testIdAttributes: [ctx.config.testIdAttribute, 'data-testid', 'data-test', 'data-qa'],
  });
  const seen = new Map<string, number>();
  const taken: Array<{ held: Held[]; releases: string[]; into: NFile['fileResources']; at: SyntaxNode }> = [];
  const afterReleases: Array<{ covers: SyntaxNode; tokens: string[] }> = [];
  const fileFacts = (node: SyntaxNode, env: Env, at: SyntaxNode): void => {
    const facts = emptyFacts();
    learnNames(node, env, false);
    readCalls(node, base('file', env), facts);
    model.fileMocks.push(...facts.mocks);
    taken.push({ held: facts.held, releases: facts.releases, into: model.fileResources, at });
  };

  const addTest = (node: SyntaxNode, body: SyntaxNode, title: string, suitePath: string[], suite: NSuite, env: Env): NTest => {
    const fullTitle = [...suitePath, title].join(' > ');
    const occurrence = seen.get(fullTitle) ?? 0;
    seen.set(fullTitle, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, fullTitle, occurrence), title, fullTitle, suitePath, span: spanOfNode(node), bodySpan: spanOfNode(body) });
    if (node.type !== 'function_declaration') learnNames(body, env, true);
    const facts = readBody(body, base('test', env));
    Object.assign(test, { assertions: facts.assertions, tryBlocks: facts.tryBlocks, waits: facts.waits, selectors: facts.selectors, steps: facts.steps, data: facts.data, mocks: facts.mocks });
    test.expectsException = facts.expectsException;
    test.skip = facts.skip;
    test.statementCount = statementCount(body);
    test.bodyHash = bodyHash(tokensOf(body));
    taken.push({ held: facts.held, releases: facts.releases, into: test.resources, at: node });
    model.tests.push(test);
    suite.testIds.push(test.id);
    return test;
  };
  const addHook = (node: SyntaxNode, body: SyntaxNode, kind: NHook['kind'], global: boolean, suite: NSuite, covers: SyntaxNode, env: Env): void => {
    const restores = kind === 'afterEach' || kind === 'afterAll';
    if (node.type !== 'function_declaration') learnNames(body, env, true);
    const facts = readBody(body, base('hook', env, restores));
    suite.hooks.push({ span: spanOfNode(node), kind, scope: global ? 'global' : 'suite', releases: [...new Set(facts.releases)], assertions: facts.assertions, waits: facts.waits, selectors: facts.selectors, data: facts.data });
    model.fileMocks.push(...facts.mocks);
    taken.push({ held: facts.held, releases: facts.releases, into: model.fileResources, at: node });
    if (restores) afterReleases.push({ covers, tokens: facts.releases });
  };
  const newSuite = (title: string, node: SyntaxNode, modifiers: NSuite['modifiers'] = []): NSuite => ({ title, span: spanOfNode(node), modifiers, hooks: [], testIds: [], suites: [] });
  const keep = (suite: NSuite, into: NSuite[]): void => {
    if (suite.testIds.length > 0 || suite.hooks.length > 0 || suite.suites.length > 0) into.push(suite);
  };

  // Kotest: the calls of a spec or of a group. Anything else in them runs when the spec is set up.
  const visitKotest = (statements: readonly SyntaxNode[], suite: NSuite, path: string[], covers: SyntaxNode, env: Env): void => {
    for (const node of statements) {
      const call = kotestCall(node.type === 'statement' ? named(node)[0] ?? node : node);
      if (!call) {
        fileFacts(node, env, covers);
        continue;
      }
      const marks = kotestMarks(call);
      if (call.kind === 'hook') addHook(node, call.lambda, KOTEST_HOOKS[call.word]!, false, suite, covers, copyEnv(env));
      else if (call.kind === 'container') {
        const group = newSuite(call.title, node, [...(marks.only ? ['only' as const] : []), ...(marks.skip?.unconditional ? ['skip' as const] : [])]);
        visitKotest(named(call.lambda).filter((child) => child.type !== 'lambda_parameters'), group, [...path, call.title], node, copyEnv(env));
        keep(group, suite.suites);
      } else {
        const test = addTest(node, call.lambda, call.title, path, suite, copyEnv(env));
        if (marks.only) test.modifiers.push('only');
        if (marks.skip) test.skip = marks.skip;
        if (marks.skip?.unconditional) test.modifiers.push('skip');
        if (call.kind === 'data') {
          const listed = call.args.length === 1 ? chainOf(unwrap(call.args[0]!)).at(-1) : null;
          const cases = listed && /^(listOf|setOf|arrayOf|mapOf)$/.test(listed.name) ? listed.args?.length ?? null : call.args.length > 1 ? call.args.length : null;
          test.parameterized = { source: 'each', cases };
        }
      }
    }
  };

  const visitType = (declaration: SyntaxNode, into: NSuite[], suitePath: string[], env: Env): void => {
    const marks = marksOf(declaration, names);
    const title = firstString(marks.find((mark) => mark.full === DISPLAY_NAME_ANNOTATION)) ?? nameOf(declaration);
    const suite = newSuite(title, declaration, marks.some((mark) => mark.full in SKIP_ANNOTATIONS) ? ['skip'] : []);
    const members = named(declaration.namedChildren.find((child) => child.type === 'class_body') ?? declaration);
    const classEnv = copyEnv(env);
    const spec = specOf(declaration);
    // Properties: mocks marked `@MockK`, drivers made when the class is made.
    for (const property of members.filter((member) => member.type === 'property_declaration')) {
      const mark = marksOf(property, names).find((candidate) => includes(MOCK_ANNOTATIONS, candidate.name) || includes(INJECT_ANNOTATIONS, candidate.name));
      if (mark && includes(MOCK_ANNOTATIONS, mark.name)) {
        const declared = declarationOf(property);
        const made = declared.value?.type === 'call_expression' ? chainOf(declared.value)[0]?.name ?? '' : '';
        const type = declared.type || (/^[A-Z]/.test(made) ? made : '');
        model.fileMocks.push({
          span: spanOfNode(property), text: clipText(property.text), kind: 'class', target: type, targetsSubject: subject === null || type === '' ? null : type === subject,
          passthrough: includes(SPY_ANNOTATIONS, mark.name), stubbedReturn: false, fulfillsAllNetwork: false,
        });
      } else fileFacts(property, classEnv, declaration);
    }
    if (spec) {
      const blocks = [...(spec.lambda ? [spec.lambda] : []), ...members.filter((member) => member.type === 'anonymous_initializer').flatMap((init) => init.namedChildren.filter((child) => child.type === 'block'))];
      for (const block of blocks) visitKotest(named(block).filter((child) => child.type !== 'lambda_parameters'), suite, [title], declaration, classEnv);
    }
    const companions = members.filter((member) => member.type === 'companion_object').flatMap((companion) => named(companion.namedChildren.find((child) => child.type === 'class_body') ?? companion));
    for (const fn of [...members, ...companions].filter((member) => member.type === 'function_declaration')) {
      const body = bodyOf(fn);
      if (!body) continue;
      const fnEnv = copyEnv(classEnv);
      learnNames(fn, fnEnv, true);
      const hook = hookOf(fn, names);
      if (hook) {
        addHook(fn, body, hook.kind, hook.global === true, suite, declaration, fnEnv);
        continue;
      }
      const fnMarks = marksOf(fn, names);
      if (!fnMarks.some((mark) => mark.full in TEST_ANNOTATIONS)) continue;
      const test = addTest(fn, body, firstString(fnMarks.find((mark) => mark.full === DISPLAY_NAME_ANNOTATION)) ?? nameOf(fn), [...suitePath, title], suite, fnEnv);
      const ignored = fnMarks.find((mark) => mark.full in SKIP_ANNOTATIONS);
      const condition = fnMarks.find((mark) => includes(CONDITION_ANNOTATIONS, mark.name));
      const testMark = fnMarks.find((mark) => mark.full in TEST_ANNOTATIONS)!;
      if (ignored || testMark.names.get('enabled')?.text === 'false') {
        test.skip = { unconditional: true, conditional: false, reason: firstString(ignored) };
        test.modifiers.push('skip');
      } else if (condition) test.skip = { unconditional: false, conditional: true, reason: stringValue(condition.names.get(CONDITION_REASON_ELEMENT)) };
      if (testMark.names.has('expected')) test.expectsException = true;
      // `@ParameterizedTest` with `@ValueSource(strings = ["a", "b"])`, `@CsvSource("a, 1", "b, 2")`, `@MethodSource("rows")`.
      const generated = TEST_ANNOTATIONS[testMark.full]!.generated;
      if (generated) {
        const source = fnMarks.find((mark) => mark.full in ARGUMENT_SOURCES);
        const counted = source ? ARGUMENT_SOURCES[source.full] : null;
        const values = source ? [...source.args, ...source.names.values()].filter((arg) => arg.type === 'collection_literal' || isString(arg)) : [];
        const cases = counted === 'values' ? values.reduce((sum, arg) => sum + (arg.type === 'collection_literal' ? named(arg).length : 1), 0) || null : typeof counted === 'number' ? counted : null;
        test.parameterized = { source: generated === 'ParameterizedTest' ? 'ParameterizedTest' : 'loop', cases };
      }
    }
    for (const inner of members.filter((member) => TYPES.test(member.type))) {
      if (inner.namedChildren.some((child) => child.type === 'modifiers' && /\binner\b/.test(child.text)) || marksOf(inner, names).some((mark) => mark.full === NESTED_ANNOTATION)) visitType(inner, suite.suites, [...suitePath, title], classEnv);
      else visitType(inner, into, suitePath, classEnv);
    }
    keep(suite, into);
  };
  for (const type of types) visitType(type, model.suites, [], shared);

  // A resource is given back in its own body, or in a teardown of its class, spec or group, or of one around it.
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

// Without a syntax tree (SPEC.md Section 7.2): the lexical scanner finds tests by their annotation or their Kotest call, the lines that
// check something and the fixed sleeps. It works on lines and on the nesting of braces.
export function normalizeKotlinLexical(file: SourceFile, frameworks: FrameworkGuess, ctx: AdapterContext): NFile {
  const lines = scanLines(file.text, JAVA_LEXICAL);
  const model = emptyModel(file, frameworks, ctx, 'failed');
  const span = (first: ScannedLine, last: ScannedLine = first): Span => ({ startLine: first.line, startColumn: first.indent + 1, endLine: last.line, endColumn: last.text.length + 1 });
  model.suppressions = lines.flatMap((line) => line.comments.flatMap((comment) => parseSuppression(comment.text, { ...span(line), startColumn: comment.column }) ?? []));
  const seen = new Map<string, number>();
  lines.forEach((line, index) => {
    if (!LEXICAL_TEST.test(line.code)) return;
    let depth = 0;
    let end = -1;
    for (let next = index; next < lines.length && end < 0; next += 1) {
      const code = lines[next]!.codeNoStrings;
      depth += code.split('{').length - code.split('}').length;
      if (depth <= 0 && code.includes('}')) end = next;
    }
    if (end < 0) return;
    const title = /"([^"]*)"|fun\s+`?([^`(]+)`?/.exec(lines.slice(index, index + 3).map((candidate) => candidate.code).join(' '))?.slice(1).find(Boolean) ?? `line ${line.line}`;
    const occurrence = seen.get(title) ?? 0;
    seen.set(title, occurrence + 1);
    const test = emptyTest({ id: testId(file.path, title, occurrence), title, fullTitle: title, suitePath: [], span: span(line, lines[end]), bodySpan: span(line, lines[end]) });
    if (LEXICAL_SKIP.test(line.code)) Object.assign(test, { modifiers: ['skip'], skip: { unconditional: true, conditional: false, reason: null } });
    if (LEXICAL_FOCUS.test(line.code)) test.modifiers.push('only');
    const body = lines.slice(index + 1, end).filter((candidate) => candidate.codeNoStrings.trim() !== '' && !/^[{}()]$/.test(candidate.codeNoStrings.trim()) && !LEXICAL_TEST.test(candidate.code));
    test.statementCount = body.length;
    for (const candidate of body) {
      const where = { span: span(candidate), text: clipText(candidate.text.trim()) };
      if (LEXICAL_ASSERTION.test(` ${candidate.codeNoStrings}`)) {
        test.assertions.push({ ...where, kind: 'other', library: 'unknown', actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null });
      }
      const sleep = LEXICAL_SLEEP.exec(candidate.codeNoStrings);
      if (sleep) test.waits.push({ ...where, kind: 'fixed-sleep', ms: Number(sleep[1]!.replace(/_/g, '')) });
    }
    model.tests.push(test);
  });
  if (model.tests.length > 0) Object.assign(model, { role: 'test', parseStatus: 'partial', capabilities: [...LEXICAL_CAPABILITIES] });
  return model;
}

