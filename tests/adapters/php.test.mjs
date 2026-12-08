// The PHP adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities, detection,
// discovery, the PHP facts the rules depend on, and robustness. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { phpAdapter } from '../../dist/adapters/php/adapter.js';
import * as V from '../../dist/adapters/php/vocab.js';
import { builtinAdapters, discover, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, frameworkFolders, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const model = (text, file = 'tests/Unit/CartTest.php') => normalizeText(phpAdapter, file, text);
const phpunit = (...lines) => `<?php\n\nuse PHPUnit\\Framework\\TestCase;\n\nfinal class CartTest extends TestCase\n{\n${lines.join('\n')}\n}\n`;
const only = async (...lines) => (await model(phpunit('    public function testIt(): void', '    {', ...lines.map((line) => `        ${line}`), '    }'))).tests[0];

function tempProject(t, files) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-php-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
async function review(t, files) {
  const { report } = await runReview({ root: tempProject(t, files), config: resolveConfig({ rules: { 'QCR-N001': 'off' } }).config, git: false });
  return report;
}

test('the php adapter is registered before the generic adapter and claims .php files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.id !== 'generic' && adapter.extensions.includes('.php')).map((adapter) => adapter.id), ['php']);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const all = [];
  for (const framework of frameworkFolders('php')) {
    const root = fixtureRoot('adapters', 'php', framework);
    for (const { file, model: normalized } of await normalizeProject(phpAdapter, root)) {
      assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
      expectGolden(normalized, path.join(root, `${file}.model.json`));
      assert.deepEqual([normalized.language, normalized.adapter, normalized.tier], ['php', 'php', 2], file);
      all.push({ framework, file, model: normalized });
    }
  }
  const roles = all.map(({ framework, file, model: m }) => `${framework}/${file}: ${m.role} ${m.parseStatus} ${m.tests.length}`);
  assert.deepEqual(roles, [
    'laravel/tests/Feature/CheckoutTest.php: test ok 5',
    'mocks/tests/OrderServiceTest.php: test ok 6',
    'other/tests/Acceptance/CheckoutFlow.php: test llm-only 0',
    'other/tests/Acceptance/LegacyCept.php: test llm-only 0',
    'other/tests/Acceptance/LoginCest.php: test llm-only 0',
    'other/tests/Feature/CartTest.php: test llm-only 0',
    'other/tests/Unit/Helpers.php: support ok 0',
    'phpunit/tests/Support/CartAssertions.php: support ok 0',
    'phpunit/tests/Unit/CartTest.php: test ok 24',
    'phpunit/tests/Unit/LegacyCartTest.php: test ok 9',
    'selenium/tests/Browser/MenuTest.php: test ok 1',
    'selenium/tests/Ui/LoginTest.php: test ok 3',
  ]);
  for (const capability of phpAdapter.capabilities) assert.ok(all.some(({ model: m }) => capabilityFilled(capability, m)), capability);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const text = frameworkFolders('php').flatMap((framework) => {
    const files = [];
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : entry.name.endsWith('.php') && files.push(path.join(dir, entry.name))));
    walk(fixtureRoot('adapters', 'php', framework));
    return files.map((file) => fs.readFileSync(file, 'utf8'));
  }).join('\n');
  const word = (name) => assert.ok(new RegExp(`(^|[^\\w$])${name.replace(/[.*\\]/g, (c) => `\\${c}`)}($|[^\\w])`).test(text), name);
  const tables = [V.HOOK_METHODS, V.HOOK_ATTRIBUTES, V.ASSERT_METHODS, V.CONSTRAINTS, V.SKIP_METHODS, V.STATUS_ASSERTIONS, V.INVOCATION_COUNTS, V.MOCKERY_CHECKS, V.MOCKERY_COUNTS,
    V.PROPHECY_CHECKS, V.FIXED_SLEEPS, V.BY_METHODS, V.CRAWLER_METHODS, V.POSITIONAL, V.MOCK_METHODS, V.MOCKERY_FACTORIES, V.GLOBAL_SETTERS, V.FILE_OPEN, V.HTTP_METHODS, V.HTTP_VERBS];
  for (const table of tables) for (const name of Object.keys(table)) word(name);
  for (const name of [...Object.values(V.GLOBAL_SETTERS), ...Object.values(V.FILE_OPEN)]) word(name);
  for (const tag of Object.keys(V.HOOK_TAGS)) word(`@${tag}`);
  for (const name of Object.keys(V.RESOURCE_CALLS)) word(name.replace('.', '::'));
  for (const name of Object.keys(V.LIBRARY_NAMESPACES)) assert.ok(text.includes(`use ${name}\\`), name);
  for (const home of V.FRAMEWORK_NAMESPACES) assert.ok(text.includes(`use ${home}`), home);
  const lists = [V.TEST_ATTRIBUTES, V.PROVIDER_ATTRIBUTES, V.CASE_ATTRIBUTES, V.CONDITION_ATTRIBUTES, V.COVERS_ATTRIBUTES, V.INTERFACE_SUFFIXES, V.CODECEPTION_CLASS_SUFFIXES, V.DATABASE_RESET_TRAITS,
    V.ASSERT_CLASSES, V.EXPECT_EXCEPTION_METHODS, V.EXPECT_OUTPUT_METHODS, V.NO_ASSERTIONS_METHODS, V.LARAVEL_EXPECTATIONS, V.FAKE_FACADES, V.MOCKERY_STUBS, V.ALWAYS_RUN_CALLS,
    V.CONDITION_WAITS, V.DUSK_SELECTOR_METHODS, V.BROWSER_TYPES, V.LOCATOR_METHODS, V.COUNT_FUNCTIONS, V.COUNT_METHODS, V.MOCK_TYPES, V.PARTIAL_LINKS, V.STUB_REPLIES, V.FAKE_METHODS,
    V.MANAGED_CALLS, V.RELEASE_METHODS, V.ENVIRONMENT_ARRAYS, V.NAVIGATE_METHODS, V.ACTION_METHODS, V.PEST_FUNCTIONS, V.CONDITION_WAIT_PREFIXES, V.TERMINATORS.map((type) => type.replace('_statement', ''))];
  for (const list of lists) for (const name of list) assert.ok(text.includes(name), name);
  for (const pattern of V.MATCH_ALL_PATTERNS) assert.ok(text.includes(`'${pattern}' =>`), pattern);
  for (const exception of V.ASSERTION_EXCEPTIONS) assert.ok(text.includes(exception), exception);
  for (const tag of [...V.TEST_TAGS, V.PROVIDER_TAG, V.CASE_TAG, V.TITLE_TAG, V.CONDITION_TAG, ...V.COVERS_TAGS, V.EXPECTED_EXCEPTION_TAG, V.NO_ASSERTIONS_TAG]) word(`@${tag}`);
  for (const name of [V.TEST_PREFIX, V.TITLE_ATTRIBUTE, V.TEST_CLASS_SUFFIX, V.THAT_METHOD, V.CONSTRAINT_NOT, V.FAIL_METHOD, V.NO_ASSERTIONS_ATTRIBUTE, V.EXPECTS, V.MOCKERY_RECEIVE, V.PAUSE_METHOD,
    V.IMPLICIT_WAIT, V.WEBDRIVER_BY, V.MOCKERY_CLASS, V.STUB_METHOD, V.HTTP_FAKE, V.SET_ENVIRONMENT, V.REQUEST_METHOD]) assert.ok(text.includes(name), name);
  assert.ok(text.includes(`'${V.DUSK_TEST_ID}menu'`));
  for (const pattern of [V.ASSERT_NAME, V.BROWSER_NAMES, V.HTTP_CLIENT_NAMES, V.CODECEPTION_ACTORS, V.CODECEPTION_CHECK]) assert.ok(text.split(/[^\w]/).some((token) => pattern.test(token)), String(pattern));
  assert.ok(text.includes('$this->tester->'), String(V.CODECEPTION_TESTERS));
});

test('a Laravel app and a library give one project each, with their frameworks; vendor stays out', () => {
  const found = discover(fixtureRoot('projects', 'php-shop'), resolveConfig({}).config, { git: false });
  assert.deepEqual(found.projects.map((project) => [project.dir, project.adapterId, project.frameworks, project.evidence]), [
    ['.', 'php', ['phpunit', 'selenium'], ['composer.json: phpunit/phpunit', 'phpunit.xml', 'composer.json: laravel/dusk']],
    ['packages/money', 'php', ['phpunit'], ['composer.json: phpunit/phpunit', 'phpunit.xml.dist']],
  ]);
  assert.deepEqual(found.files.map((file) => [file.path, file.adapterId, file.project?.dir ?? null]), [
    ['packages/money/tests/MoneyTest.php', 'php', 'packages/money'],
    ['tests/Browser/LoginTest.php', 'php', '.'],
    ['tests/Feature/CartTest.php', 'php', '.'],
    ['tests/TestCase.php', 'php', '.'],
  ]);
  assert.equal(phpAdapter.classifyFile({ path: 'tests/TestCase.php', text: '<?php\nabstract class TestCase { // function testX()\n protected $s = "function testY()"; }' }), 'support');
  assert.equal(phpAdapter.classifyFile({ path: 'tests/CartTest.php', text: '<?php\nclass CartTest { #[Test] public function adds() {} }' }), 'test');
});

test('test files: *Test.php anywhere and every file in tests, Tests or test folders; vendor and app code stay out', (t) => {
  const files = ['app/Models/Cart.php', 'src/Cart.php', 'src/Bundle/Tests/CartTest.php', 'src/Bundle/Tests/Fixtures/cart.php', 'modules/Billing/InvoiceTest.php',
    'tests/Unit/CartTest.php', 'tests/Feature/Api/OrdersTest.php', 'tests/TestCase.php', 'tests/Pest.php', 'tests/Acceptance/LoginCest.php', 'test/LegacyTest.php',
    'vendor/phpunit/phpunit/tests/AssertTest.php', 'spec/CartSpec.php', 'database/factories/CartFactory.php', 'config/app.php'];
  const dir = tempProject(t, Object.fromEntries(files.map((file) => [file, '<?php\n'])));
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).files.map((file) => [file.path, file.adapterId]), [
    ['modules/Billing/InvoiceTest.php', 'php'], ['spec/CartSpec.php', 'generic'], ['src/Bundle/Tests/CartTest.php', 'php'], ['src/Bundle/Tests/Fixtures/cart.php', 'php'],
    ['test/LegacyTest.php', 'php'], ['tests/Acceptance/LoginCest.php', 'php'], ['tests/Feature/Api/OrdersTest.php', 'php'], ['tests/Pest.php', 'php'], ['tests/TestCase.php', 'php'],
    ['tests/Unit/CartTest.php', 'php'],
  ]);
});

test('runner and libraries: PHPUnit for every test class, browser libraries from the use statements and the project', async () => {
  const plain = await model(phpunit('    public function testA(): void { $this->assertTrue(true); }'));
  assert.deepEqual([plain.runner, plain.libraries], ['phpunit', []]);
  const project = { dir: '.', adapterId: 'php', languages: ['php'], frameworks: ['phpunit', 'selenium'], evidence: ['composer.json: phpunit/phpunit'] };
  const declared = await normalizeText(phpAdapter, 'tests/CartTest.php', phpunit('    public function testA(): void {}'), { project });
  assert.deepEqual(declared.libraries, ['selenium']);
  const used = await model('<?php\nuse Facebook\\WebDriver\\WebDriverBy;\nclass LoginTest extends TestCase { public function testA() { $this->driver->findElement(WebDriverBy::id("x")); } }\n');
  assert.deepEqual([used.libraries, used.tests[0].selectors.map((s) => s.strategy)], [['selenium'], ['id']]);
});

test('catch semantics: Exception, Throwable and RuntimeException hide a failed assertion; an unimported name in a namespace does not', async () => {
  const facts = async (head, handler) => {
    const file = `<?php\nnamespace Shop\\Tests;\n${head}\nclass CartTest extends TestCase {\n  public function testA() {\n    try { $this->assertSame(1, $x); } ${handler}\n  }\n}\n`;
    const block = (await model(file)).tests[0].tryBlocks[0];
    return [block.catchesAssertionFailures, block.handlerRethrows, block.handlerFails, block.handlerAsserts];
  };
  assert.deepEqual(await facts('use Exception;', 'catch (Exception $e) { }'), [true, false, false, false]);
  assert.deepEqual(await facts('', 'catch (Exception $e) { }'), [false, false, false, false]);
  assert.deepEqual(await facts('', 'catch (\\Throwable) { }'), [true, false, false, false]);
  assert.deepEqual(await facts('use RuntimeException as Failure;', 'catch (Failure $e) { throw $e; }'), [true, true, false, false]);
  assert.deepEqual(await facts('', 'catch (\\InvalidArgumentException $e) { }'), [false, false, false, false]);
  assert.deepEqual(await facts('use PHPUnit\\Framework\\AssertionFailedError;', 'catch (AssertionFailedError $e) { $this->fail("x"); }'), [true, false, true, false]);
});

test('guards: if, match, loops, ternaries, short circuits and closures guard; browse callbacks, a loop over a written array and if-then-fail do not', async () => {
  const guarded = async (...lines) => (await only(...lines)).assertions.map((a) => a.guarded);
  assert.deepEqual(await guarded('if ($x) { $this->assertTrue($a); }', 'foreach ($items as $i) { $this->assertTrue($i); }', '$ok && $this->assertTrue($a);', '$x ? $this->assertTrue($a) : null;'), [true, true, true, true]);
  assert.deepEqual(await guarded('foreach ([1, 2] as $i) { $this->assertGreaterThan(0, $i); }', '$this->browse(function ($b) { $b->assertSee("x"); });', 'if ($a !== $b) { $this->fail("differs"); }'), [false, false, false]);
  assert.deepEqual(await guarded('array_map(fn ($i) => $this->assertTrue($i), $items);', 'try { run(); } catch (\\Throwable $e) { $this->assertInstanceOf(X::class, $e); }'), [true, true]);
});

test('skips: markTestSkipped and markTestIncomplete in the body, in setUp, and under a condition; Requires attributes are conditions', async () => {
  const skips = async (text) => (await model(text)).tests.map((t) => [t.modifiers.join(), t.skip?.unconditional ?? null, t.skip?.reason ?? null]);
  assert.deepEqual(await skips(phpunit('    public function testA() { $this->markTestSkipped("later"); }', '    public function testB() { $this->markTestIncomplete(); }',
    '    public function testC() { if (PHP_OS_FAMILY === "Windows") { self::markTestSkipped("win"); } }', '    #[RequiresPhpExtension("intl")]\n    public function testD() { $this->assertTrue($a); }')),
  [['skip', true, 'later'], ['todo', true, null], ['', false, 'win'], ['', false, null]]);
  const suite = await model(phpunit('    protected function setUp(): void { $this->markTestSkipped("no db"); }', '    public function testA() { $this->assertTrue($a); }'));
  assert.deepEqual(suite.suites[0].modifiers, ['skip']);
});

test('assertions: operand order, constraints, counts, Laravel chains point at their own line, and a skip does not make what follows unreachable', async () => {
  const first = async (line) => { const a = (await only(line)).assertions[0]; return [a.kind, a.negated, a.operator ?? null, a.actual?.normalized ?? null, a.expected?.normalized ?? null, a.actual?.isCount ?? null]; };
  assert.deepEqual(await first('$this->assertGreaterThan(0, count($rows));'), ['comparison', false, '>', 'count(rows)', '0', true]);
  assert.deepEqual(await first('$this->assertThat($n, $this->logicalNot($this->lessThan(0)));'), ['comparison', true, '<', 'n', '0', false]);
  assert.deepEqual(await first('self::assertTrue($this->cart->count() >= 0);'), ['comparison', false, '>=', 'this.cart.count()', '0', true]);
  assert.deepEqual(await first('$this->assertFalse($a !== null);'), ['nullness', false, null, 'a', null, false]);
  const chain = await only('$this->getJson("/x")', '    ->assertOk()', '    ->assertJsonPath("a", 1);', '$this->markTestSkipped("x");', '$this->assertTrue($a);');
  assert.deepEqual(chain.assertions.map((a) => [a.span.startLine, a.kind, a.statusCodes ?? null, a.reachable]), [[10, 'status', [200], true], [11, 'other', null, true], [13, 'truthiness', null, true]]);
});

test('a Pest file and a Codeception Cest are listed for LLM review and give no finding', async (t) => {
  const report = await review(t, {
    'composer.json': '{"require-dev": {"pestphp/pest": "^3.0"}}',
    'tests/Feature/CartTest.php': "<?php\nit('adds', function () {\n    expect(1)->toBe(1);\n})->only();\n",
    'tests/Acceptance/LoginCest.php': '<?php\nclass LoginCest { public function logsIn(AcceptanceTester $I) { $I->amOnPage("/"); } }\n',
  });
  assert.deepEqual(report.files.map((file) => [file.file, file.parseStatus, file.tests.length]), [['tests/Acceptance/LoginCest.php', 'llm-only', 0], ['tests/Feature/CartTest.php', 'llm-only', 0]]);
  assert.deepEqual([report.findings, report.summary.llmOnlyFiles], [[], 2]);
});

test('an empty file, CRLF, a BOM, a non-ASCII title, a syntax error and a file the grammar cannot read', async () => {
  assert.deepEqual([(await model('')).parseStatus, (await model('')).tests], ['ok', []]);
  const crlf = await model(phpunit('    public function testAdds(): void', '    {', '        $this->assertSame(1, $a);', '    }').replace(/\n/g, '\r\n'));
  assert.deepEqual([crlf.tests[0].title, crlf.tests[0].span.startLine], ['testAdds', 7]);
  assert.equal((await model(`\uFEFF${phpunit('    public function testA() { $this->assertTrue($a); }')}`)).tests[0].assertions.length, 1);
  assert.equal((await model(phpunit('    public function testPrüftDenWarenkorb() { $this->assertTrue($a); }'))).tests[0].title, 'testPrüftDenWarenkorb');
  const broken = await model(phpunit('    public function testA() { $this->assertTrue($a); }', '    public function testB() { $x = ; }'));
  assert.deepEqual([broken.parseStatus, broken.tests.length], ['partial', 2]);
  const parser = { parseForReview: async () => ({ tree: null, errorRatio: 1, fallback: 'too-many-errors' }) };
  const lexical = await normalizeText(phpAdapter, 'tests/CartTest.php', phpunit('    public function testA()', '    {', '        usleep(500000);', '        sleep(1);', '        $this->assertTrue($a);', '        $this->markTestSkipped();', '    }',
    '    #[Test]', '    public function checksNothing()', '    {', '        run();', '    }', '    private function testHelper() { }'), { parser });
  assert.deepEqual([lexical.parseStatus, lexical.capabilities, lexical.tests.map((t) => [t.title, t.assertions.length, t.waits.map((w) => w.ms), t.skip?.unconditional ?? false])],
    ['partial', ['tests', 'modifiers', 'assertions', 'waits'], [['testA', 1, [500, 1000], true], ['checksNothing', 0, [], false]]]);
  assert.equal((await normalizeText(phpAdapter, 'tests/CartTest.php', '<?php class A {', { parser })).parseStatus, 'failed');
});

test('page objects and traits in other folders are found through the use statements and count as helpers', async (t) => {
  const report = await review(t, {
    'composer.json': '{"require-dev": {"phpunit/phpunit": "^11.0"}}',
    'src/Testing/Pages/CartPage.php': '<?php\nnamespace Shop\\Testing\\Pages;\nclass CartPage { public function badgeShows(string $n): void { \\PHPUnit\\Framework\\Assert::assertSame($n, $this->badge()); } }\n',
    'tests/Ui/CartTest.php': '<?php\nnamespace Shop\\Tests\\Ui;\nuse Shop\\Testing\\Pages\\CartPage;\nclass CartTest extends TestCase\n{\n    public function testAdds() { (new CartPage())->badgeShows("1"); }\n    public function testNothing() { run(); }\n}\n',
  });
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId}:${finding.location.startLine}`), ['QCR-A001:7']);
});

test('the post-edit hook reviews a 1,000-line PHP file in under 2 seconds from a cold start', (t) => {
  const dir = tempProject(t, {});
  const lines = ['<?php', '', 'use PHPUnit\\Framework\\TestCase;', '', 'final class LongTest extends TestCase', '{'];
  for (let i = 0; lines.length < 990; i += 1) lines.push(`    public function testAdds${i}(): void`, '    {', '        $cart = new Cart();', `        $cart->add(${i});`, `        $this->assertSame(${i}, $cart->total());`, '    }', '');
  lines.push('    public function testNoCheck(): void { (new Cart())->add(1); }', '}');
  const file = path.join(dir, 'tests', 'LongTest.php');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n'));
  const input = JSON.stringify({ cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file, content: '' } });
  const env = { ...process.env };
  delete env.CLAUDE_PROJECT_DIR;
  const runs = Array.from({ length: 3 }, () => {
    const started = process.hrtime.bigint();
    const ran = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'hook', 'claude-post-edit'], { cwd: dir, input, encoding: 'utf8', windowsHide: true, shell: false, env });
    assert.equal(ran.status, 2, ran.stderr);
    assert.match(ran.stderr, /QCR-A001/);
    return Number(process.hrtime.bigint() - started) / 1e6;
  });
  t.diagnostic(`php: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines.length} lines)`);
  assert.ok(Math.min(...runs) < 2000);
});

test('messages and fixes are worded for PHP, with PHP examples', async (t) => {
  const report = await review(t, {
    'tests/CartTest.php': phpunit('    public function testT(): void', '    {', '        try { $this->assertSame(1, $a); } catch (\\Exception $e) { }', '        sleep(1);', '    }'),
  });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.match(byRule['QCR-E001'].fix, /AssertionFailedError/);
  assert.match(byRule['QCR-E001'].goodExample, /\$this->assert/);
  assert.match(byRule['QCR-W001'].goodExample, /->wait\(|waitFor/);
});
