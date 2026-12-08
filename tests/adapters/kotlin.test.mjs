// The Kotlin adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities, detection with
// Java in the same Gradle project, the test layouts it reads, robustness, and the JUnit, Kotest,
// MockK and coroutine facts the rules depend on. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as V from '../../dist/adapters/kotlin/vocab.js';
import * as J from '../../dist/adapters/java/vocab.js';
import { builtinAdapters, discover, kotlinAdapter, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, frameworkFolders, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const model = (text, file = 'src/test/kotlin/shop/CartTest.kt') => normalizeText(kotlinAdapter, file, text);
const junit = (...lines) => `import org.junit.jupiter.api.Test\nimport kotlin.test.assertEquals\n\nclass CartTest {\n    @Test\n    fun x() {\n${lines.map((line) => `        ${line}`).join('\n')}\n    }\n}\n`;
const only = async (...lines) => (await model(junit(...lines))).tests[0];

function writeProject(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-kotlin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
const GRADLE = { 'build.gradle.kts': 'plugins {\n    kotlin("jvm") version "2.1.0"\n}\n' };
async function review(t, files) {
  const { report } = await runReview({ root: writeProject(t, { ...GRADLE, ...files }), config: resolveConfig({ rules: { 'QCR-N001': 'off' } }).config, git: false });
  return report;
}
const found = (report) => report.findings.map((finding) => `${finding.ruleId} ${finding.location.startLine}`);

test('the kotlin adapter is registered before the generic adapter and claims .kt files; Kotlin scripts stay generic', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.extensions.includes('.kt')).map((adapter) => adapter.id), ['kotlin']);
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.extensions.includes('.kts')).map((adapter) => adapter.id), ['generic']);
  assert.deepEqual([kotlinAdapter.tier, kotlinAdapter.languages, kotlinAdapter.grammars], [2, ['kotlin'], ['kotlin']]);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const all = [];
  for (const framework of frameworkFolders('kotlin')) {
    const root = fixtureRoot('adapters', 'kotlin', framework);
    for (const { file, model: normalized } of await normalizeProject(kotlinAdapter, root)) {
      assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
      expectGolden(normalized, path.join(root, `${file}.model.json`));
      assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.parseStatus], ['kotlin', 'kotlin', 2, 'ok'], file);
      all.push({ file: `${framework}/${file}`, model: normalized });
    }
  }
  assert.deepEqual(all.map((entry) => `${entry.file} ${entry.model.role} ${entry.model.runner}`), [
    'junit5/src/test/kotlin/shop/CartTest.kt test junit5', 'junit5/src/test/kotlin/shop/CheckoutServiceTest.kt test junit5', 'junit5/src/test/kotlin/shop/HelpersTests.kt test junit5',
    'junit5/src/test/kotlin/shop/KotlinTestCartTest.kt test junit5',
    'junit5/src/test/kotlin/shop/pages/LoginPage.kt support junit5', 'junit5/src/test/kotlin/shop/ui/LoginUiTest.kt test junit5',
    'kotest/src/test/kotlin/shop/MatchersSpec.kt test kotest', 'kotest/src/test/kotlin/shop/StylesSpec.kt test kotest',
  ]);
  for (const capability of kotlinAdapter.capabilities) assert.ok(all.some((entry) => capabilityFilled(capability, entry.model)), capability);
  // Every hook kind of Kotest shows up in a model.
  const hooks = new Set(all.flatMap(({ model: m }) => m.suites.flatMap(function walk(suite) { return [...suite.hooks, ...suite.suites.flatMap(walk)]; })).map((hook) => hook.kind));
  assert.deepEqual([...hooks].sort(), [...new Set(Object.values(V.KOTEST_HOOKS))].sort());
});

test('every entry of the Kotlin vocabulary appears in a golden fixture (the shared Java tables are covered by the Java goldens)', () => {
  const texts = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (full.endsWith('.kt')) texts.push(fs.readFileSync(full, 'utf8'));
  });
  walk(fixtureRoot('adapters', 'kotlin'));
  const all = texts.join('\n');
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = (name) => new RegExp(`(^|[^\\w])\`?${escape(name)}\`?(?![\\w])`, 'm').test(all);
  const has = (list, check = word) => { for (const name of list) assert.ok(check(name), name); };
  const simple = (name) => name.slice(name.lastIndexOf('.') + 1);
  has([...Object.keys(V.KOTLIN_TEST_ASSERTS), ...V.SPEC_STYLES, ...V.CONTAINERS, ...V.TESTS, V.CONFIG_CALL, V.ENABLED_ARGUMENT, ...V.CONDITION_ARGUMENTS, ...V.DATA_TESTS]);
  has([...Object.keys(V.KOTEST_HOOKS), ...Object.keys(V.MATCHERS), ...V.THROW_MATCHERS, ...V.SOFT_BLOCKS, ...V.MOCK_FACTORIES, ...V.SPY_FACTORIES, ...V.MOCK_ANNOTATIONS]);
  has([...V.SPY_ANNOTATIONS, ...V.INJECT_ANNOTATIONS, ...V.STUB_BLOCKS, ...V.STUB_REPLIES, ...V.STUB_CALLS, ...V.STUB_REAL]);
  has([...V.VERIFY_BLOCKS, ...V.VERIFY_WHOLE, ...Object.keys(V.SCOPED_MOCKS), ...Object.values(V.SCOPED_MOCKS), V.UNMOCK_ALL, V.DELAY_CALL, ...V.VIRTUAL_TIME_BLOCKS, ...V.BODY_WRAPPERS, ...V.RUN_CATCHING]);
  has([...V.RESULT_RETHROWS, ...V.FLUENT_ROOTS, V.VIEW_CHECK, ...V.VIEW_ASSERTIONS, ...V.ALWAYS_RUN.filter((name) => !J.ALWAYS_RUN_CALLBACKS.includes(name) && !['shouldThrow', 'shouldThrowAny', 'shouldThrowExactly'].includes(name))]);
  has(Object.keys(V.TEST_ANNOTATIONS).filter((name) => name.startsWith(V.KOTLIN_TEST)).map(simple));
  has([...Object.keys(V.HOOK_ANNOTATIONS), ...Object.keys(V.SKIP_ANNOTATIONS)].filter((name) => name.startsWith(V.KOTLIN_TEST)).map(simple));
  has([...V.FLUENT_HOMES, 'io.kotest', ...V.TEST_LIBRARY_PACKAGES.filter((home) => !J.TEST_LIBRARY_PACKAGES.includes(home))], (home) => all.includes(`import ${home}.`));
  has(V.NEVER_ARGUMENTS, (text) => all.includes(text));
  has([V.BANG, V.FOCUS_NAME], (prefix) => all.includes(`"${prefix}`));
  has([V.SKIP_PREFIX, V.FOCUS_PREFIX], (prefix) => V.TESTS.every((name) => !name.startsWith(prefix)) && all.includes(`${prefix}test(`));
  has(V.STRING_CONTAINERS, (op) => all.includes(`" ${op} {`) || all.includes(`" \`${op}\` {`));
  has(V.TEST_FILE_SUFFIXES, (suffix) => texts.some((text) => new RegExp(`class \\w+${suffix}\\b`).test(text)));
  for (const pattern of [V.LEXICAL_TEST, V.LEXICAL_SKIP, V.LEXICAL_FOCUS, V.LEXICAL_ASSERTION, V.LEXICAL_SLEEP]) assert.ok(all.split('\n').some((line) => pattern.test(line)), String(pattern));
});

test('a Gradle project with Kotlin and Java tests is one Kotlin project with both languages; build output and main code are left out', async () => {
  const root = path.join(repoRoot, 'fixtures', 'projects', 'kotlin-shop');
  const result = discover(root, resolveConfig({}).config, { git: false });
  assert.deepEqual(result.projects.map((project) => [project.dir, project.adapterId, project.languages, project.frameworks]), [['.', 'kotlin', ['kotlin', 'java'], ['kotest', 'junit5', 'selenium']]]);
  assert.deepEqual(result.files.map((file) => [file.path, file.adapterId, file.project?.dir]), [
    ['src/test/java/shop/LegacyCartTest.java', 'java', '.'], ['src/test/kotlin/shop/CartSpec.kt', 'kotlin', '.'], ['src/test/kotlin/shop/CartTest.kt', 'kotlin', '.'],
    ['src/test/kotlin/shop/pages/CartChecks.kt', 'kotlin', '.'],
  ]);
  const { report } = await runReview({ root, config: resolveConfig({}).config, git: false });
  assert.deepEqual(report.files.map((file) => [file.file, file.runner, file.tests.length]), [
    ['src/test/java/shop/LegacyCartTest.java', 'junit5', 1], ['src/test/kotlin/shop/CartSpec.kt', 'kotest', 1], ['src/test/kotlin/shop/CartTest.kt', 'junit5', 2], ['src/test/kotlin/shop/pages/CartChecks.kt', 'junit5', 0],
  ]);
  // The helper in pages/ counts as the check of the first test; the second checks nothing.
  assert.deepEqual(found(report).filter((line) => !line.startsWith('QCR-N001')), ['QCR-A001 12']);
});

test('a build folder is Java when it does not use Kotlin, and Kotlin when it does by its build file or its files', (t) => {
  const detect = (files) => discover(writeProject(t, files), resolveConfig({}).config, { git: false }).projects.map((project) => [project.adapterId, project.languages]);
  assert.deepEqual(detect({ 'pom.xml': '<project><artifactId>junit-jupiter</artifactId></project>', 'src/test/java/ATest.java': '' }), [['java', ['java']]]);
  assert.deepEqual(detect({ 'pom.xml': '<project><artifactId>kotlin-maven-plugin</artifactId></project>' }), [['kotlin', ['kotlin']]]);
  assert.deepEqual(detect({ 'build.gradle': 'apply plugin: "java"\n', 'src/test/kotlin/ATest.kt': '' }), [['kotlin', ['kotlin']]]);
  const android = { 'settings.gradle.kts': 'rootProject.name = "a"\n', 'app/build.gradle.kts': 'plugins { alias(libs.plugins.kotlin.android) }\n', 'app/src/main/java/a/Main.kt': '' };
  assert.deepEqual(detect(android).map(([id]) => id), ['kotlin', 'kotlin']);
});

test('every common Kotlin test layout is read, and main code, build output and Gradle scripts are not', (t) => {
  const dir = writeProject(t, Object.fromEntries([
    'src/test/kotlin/shop/CartTest.kt', 'src/test/kotlin/shop/support/Fixtures.kt', 'app/src/test/java/com/shop/CartViewModelTest.kt', 'app/src/androidTest/java/com/shop/LoginScreenTest.kt',
    'shared/src/commonTest/kotlin/PriceTest.kt', 'shared/src/jvmTest/kotlin/Clock.kt', 'shared/src/androidUnitTest/kotlin/Db.kt', 'service/src/integrationTest/kotlin/ApiIT.kt',
    'module/test/CartSpec.kt', 'tools/tests/Smoke.kt', 'src/main/kotlin/shop/OrderSpecs.kt', 'src/main/kotlin/shop/Cart.kt', 'build/generated/source/CartTest.kt', 'build.gradle.kts', 'settings.gradle.kts',
    'src/test/kotlin/shop/cart.test.kts',
  ].map((name) => [name, ''])));
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).files.map((file) => `${file.path} ${file.adapterId}`), [
    'app/src/androidTest/java/com/shop/LoginScreenTest.kt kotlin', 'app/src/test/java/com/shop/CartViewModelTest.kt kotlin', 'module/test/CartSpec.kt kotlin', 'service/src/integrationTest/kotlin/ApiIT.kt kotlin',
    'shared/src/androidUnitTest/kotlin/Db.kt kotlin', 'shared/src/commonTest/kotlin/PriceTest.kt kotlin', 'shared/src/jvmTest/kotlin/Clock.kt kotlin', 'src/test/kotlin/shop/CartTest.kt kotlin',
    'src/test/kotlin/shop/cart.test.kts generic', 'src/test/kotlin/shop/support/Fixtures.kt kotlin', 'tools/tests/Smoke.kt kotlin',
  ]);
});

test('an empty file, a non-ASCII title, a syntax error and a badly broken file', async () => {
  const empty = await model('');
  assert.deepEqual([empty.parseStatus, empty.tests, empty.role], ['ok', [], 'support']);
  assert.equal((await model('class CartSpec : StringSpec({\n    "ajoute un article à 29,99 €" { cart.total shouldBe 29.99 }\n})\n', 'src/test/kotlin/CartSpec.kt')).tests[0].title, 'ajoute un article à 29,99 €');
  const partial = await model(junit('assertEquals(1, cart.size', 'cart.add("a")'));
  assert.equal(partial.parseStatus, 'partial');
  const broken = await model(`${'fun ((( ]]] {{{ ) ) )\n'.repeat(20)}@Test\nfun \`adds\`() {\n    Thread.sleep(500)\n    assertEquals(1, cart.size)\n}\nxtest("later") {\n}\n`);
  assert.deepEqual([broken.parseStatus, broken.capabilities], ['partial', ['tests', 'modifiers', 'assertions', 'waits']]);
  assert.deepEqual(broken.tests.map((t) => [t.title, t.modifiers, t.assertions.length, t.waits.map((w) => w.ms)]), [['adds', [], 1, [500]], ['later', ['skip'], 0, []]]);
});

test('the review reads CRLF and BOM files from disk, and a file with no test that cannot be parsed gives QCR-X001', async (t) => {
  const report = await review(t, {
    'src/test/kotlin/CrlfTest.kt': '\uFEFFimport org.junit.jupiter.api.Test\r\n\r\nclass CrlfTest {\r\n    @Test\r\n    fun checksNothing() {\r\n        Cart()\r\n    }\r\n}\r\n',
    'src/test/kotlin/BrokenTest.kt': 'fun ((( ]]] {{{ ) ) )\n'.repeat(20),
  });
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`), ['QCR-X001 src/test/kotlin/BrokenTest.kt:1', 'QCR-A001 src/test/kotlin/CrlfTest.kt:4']);
});

test('catch blocks: a failed assertion is an Error, so Exception does not hide it, and Throwable, AssertionError and runCatching do', async () => {
  const tries = async (...lines) => (await only(...lines)).tryBlocks.map((b) => [b.catches.join(','), b.catchesAssertionFailures, b.handlerRethrows || b.handlerFails || b.handlerAsserts]);
  assert.deepEqual(await tries('try {', '    assertEquals(1, cart.size)', '} catch (e: Exception) {', '    println(e)', '}'), [['Exception', false, false]]);
  assert.deepEqual(await tries('try {', '    assertEquals(1, cart.size)', '} catch (e: Throwable) {', '    throw e', '}'), [['Throwable', true, true]]);
  assert.deepEqual(await tries('try {', '    assertEquals(1, cart.size)', '} catch (e: kotlin.AssertionError) {', '    fail("again")', '}'), [['AssertionError', true, true]]);
  assert.deepEqual(await tries('runCatching { assertEquals(1, cart.size) }.getOrNull()'), [['Throwable', true, false]]);
  assert.deepEqual(await tries('runCatching { cart.load() }.isSuccess shouldBe true'), [['Throwable', true, true]]);
});

test('coroutines: delay waits for real, except in runTest; a body written as = runTest { } is read through its lambda', async () => {
  const waits = async (text) => (await model(text)).tests[0].waits.map((wait) => [wait.kind, wait.ms]);
  assert.deepEqual(await waits('class CartTest {\n    @Test\n    fun x() = runTest {\n        delay(1_000)\n        assertEquals(1, cart.size)\n    }\n}\n'), [['fake-timer', 1000]]);
  assert.deepEqual(await waits('class CartTest {\n    @Test\n    fun x() = runBlocking {\n        delay(2.seconds)\n        assertEquals(1, cart.size)\n    }\n}\n'), [['fixed-sleep', 2000]]);
  assert.equal((await only('cart.load()', 'Thread.sleep(250L)', 'assertEquals(1, cart.size)')).waits[0].ms, 250);
});

test('MockK: a mock of the class under test, a stub that is then checked, and a test that only verifies calls', async (t) => {
  const report = await review(t, {
    'src/test/kotlin/CheckoutTest.kt': junit('val checkout = mockk<Checkout>()', 'every { checkout.total() } returns 42', 'assertEquals(42, checkout.total())').replace(/CartTest/g, 'CheckoutTest'),
    'src/test/kotlin/ReceiptsTest.kt': junit('val mailer = mockk<Mailer>(relaxed = true)', 'every { prices.of(any()) } returns 1', 'Receipts(mailer).send()', 'verify { mailer.send(any()) }').replace(/CartTest/g, 'ReceiptsTest'),
  });
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId} ${finding.severity} ${finding.location.file}:${finding.location.startLine}`), [
    'QCR-M001 error src/test/kotlin/CheckoutTest.kt:7', 'QCR-M001 error src/test/kotlin/CheckoutTest.kt:9', 'QCR-M001 info src/test/kotlin/ReceiptsTest.kt:10',
  ]);
});

test('the post-edit hook reviews a 1,000-line Kotlin file in under 2 seconds from a cold start', (t) => {
  const lines = ['import org.junit.jupiter.api.Test', 'import kotlin.test.assertEquals', '', 'class LongTest {'];
  for (let i = 0; lines.length < 1000; i += 1) lines.push('    @Test', `    fun \`adds item ${i}\`() {`, '        val cart = Cart()', `        cart.add("item-${i}")`, `        assertEquals(${i}, cart.total)`, '    }', '');
  lines.push('    @Test', '    fun `checks nothing`() {', '        Cart().add("x")', '    }', '}');
  const dir = fs.realpathSync(writeProject(t, { 'tests/LongTest.kt': lines.join('\n') }));
  const input = JSON.stringify({ cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: path.join(dir, 'tests', 'LongTest.kt'), content: '' } });
  const env = { ...process.env };
  delete env.CLAUDE_PROJECT_DIR;
  const runs = Array.from({ length: 3 }, () => {
    const started = process.hrtime.bigint();
    const ran = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'hook', 'claude-post-edit'], { cwd: dir, input, encoding: 'utf8', windowsHide: true, shell: false, env });
    assert.equal(ran.status, 2, ran.stderr);
    assert.match(ran.stderr, /QCR-A001/);
    return Number(process.hrtime.bigint() - started) / 1e6;
  });
  t.diagnostic(`kotlin: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines.length} lines)`);
  assert.ok(lines.length >= 1000);
  assert.ok(Math.min(...runs) < 2000);
});

test('a review needs no Kotlin or Java toolchain: it runs with an empty PATH', (t) => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-kotlin-nopath-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  const env = { PATH: '' };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  const ran = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'review', path.join(repoRoot, 'fixtures', 'projects', 'kotlin-shop'), '--stdout', 'json', '--output', output], { encoding: 'utf8', env, windowsHide: true, shell: false });
  assert.equal(ran.status, 1, ran.stderr);
  assert.ok(JSON.parse(ran.stdout).findings.some((finding) => finding.ruleId === 'QCR-A001'));
});

test('messages and fixes are worded for Kotlin', async (t) => {
  const report = await review(t, {
    'src/test/kotlin/CartTest.kt': junit('runCatching { assertEquals(1, cart.size) }', 'System.setProperty("shop.currency", "EUR")', 'delay(500)'),
  });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.match(byRule['QCR-E001'].fix, /runCatching/);
  assert.equal(byRule['QCR-C001'].message, 'This system property is changed and never set back.');
  assert.match(byRule['QCR-W001'].fix, /runTest/);
  assert.match(byRule['QCR-W001'].goodExample, /WebDriverWait/);
});

test('a file is a test file by its annotations or its spec, and a projects entry in the config chooses the runner', () => {
  const file = (text, project = null) => ({ path: 'src/test/kotlin/A.kt', absPath: '/virtual/A.kt', text, language: 'kotlin', project });
  assert.deepEqual(['class A {\n    @Test\n    fun a() {}\n}\n', 'class ASpec : FunSpec({\n})\n', 'class Pages {\n    // @Test\n    val s = "@Test"\n}\n'].map((text) => kotlinAdapter.classifyFile(file(text))), ['test', 'test', 'support']);
  const forced = { dir: '.', adapterId: 'kotlin', languages: ['kotlin'], frameworks: ['junit4'], evidence: ['config: projects[0]'] };
  assert.deepEqual(kotlinAdapter.detectFrameworks(file('import org.junit.jupiter.api.Test\n', forced), null), { runner: 'junit4', libraries: [], confidence: 'high' });
  assert.deepEqual(kotlinAdapter.detectFrameworks(file('import kotlin.test.Test\n'), null).runner, 'unknown');
  assert.deepEqual(kotlinAdapter.detectFrameworks(file('import org.openqa.selenium.By\nimport org.junit.Assert\n'), null), { runner: 'junit4', libraries: ['selenium'], confidence: 'medium' });
});
