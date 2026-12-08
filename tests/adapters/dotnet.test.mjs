// The C#/.NET adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities, detection,
// the C# facts the rules depend on, and robustness. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { dotnetAdapter } from '../../dist/adapters/dotnet/adapter.js';
import * as V from '../../dist/adapters/dotnet/vocab.js';
import { builtinAdapters, discover, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, frameworkFolders, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const model = (text, file = 'tests/CartTests.cs') => normalizeText(dotnetAdapter, file, text);
const nunit = (...lines) => `using NUnit.Framework;\npublic class CartTests\n{\n${lines.join('\n')}\n}\n`;
const only = async (...lines) => (await model(nunit('    [Test]', '    public async Task T()', '    {', ...lines.map((line) => `        ${line}`), '    }'))).tests[0];

async function review(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-dotnet-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const { report } = await runReview({ root: dir, config: resolveConfig({ rules: { 'QCR-N001': 'off' } }).config, git: false });
  return report;
}

test('the dotnet adapter is registered before the generic adapter and claims .cs files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.extensions.includes('.cs')).map((adapter) => adapter.id), ['dotnet']);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const all = [];
  for (const framework of frameworkFolders('dotnet')) {
    const root = fixtureRoot('adapters', 'dotnet', framework);
    for (const { file, model: normalized } of await normalizeProject(dotnetAdapter, root)) {
      assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
      expectGolden(normalized, path.join(root, `${file}.model.json`));
      assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.role], ['csharp', 'dotnet', 2, 'test'], file);
      all.push(normalized);
    }
  }
  assert.deepEqual(all.map((entry) => entry.runner), ['mstest', 'nunit', 'nunit', 'nunit', 'xunit']);
  for (const capability of dotnetAdapter.capabilities) assert.ok(all.some((entry) => capabilityFilled(capability, entry)), capability);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const text = frameworkFolders('dotnet').flatMap((framework) => fs.readdirSync(fixtureRoot('adapters', 'dotnet', framework)).filter((name) => name.endsWith('.cs'))
    .map((name) => fs.readFileSync(fixtureRoot('adapters', 'dotnet', framework, name), 'utf8'))).join('\n');
  const word = (name) => assert.ok(new RegExp(`(^|[^\\w])${name.replace(/[.*]/g, (c) => `\\${c}`)}($|[^\\w])`).test(text), name);
  const tables = [V.TEST_ATTRIBUTES, V.CASE_ATTRIBUTES, V.HOOK_ATTRIBUTES, V.HOOK_METHODS, V.FRAMEWORK_NAMESPACES, V.ASSERT_METHODS, V.CONSTRAINTS, V.SKIP_CALLS, V.FLUENT_CHECKS, V.SHOULDLY_CHECKS,
    V.RECEIVED, V.SNAPSHOT_CALLS, V.HTTP_STATUS_CODES, V.FIXED_SLEEPS, V.TIME_SPANS, V.BY_METHODS, V.SELECTOR_CALLS, V.POSITIONAL, V.MOCK_FACTORIES, V.RESOURCE_TYPES, V.RESOURCE_CALLS, V.HTTP_METHODS];
  for (const table of tables) for (const name of Object.keys(table)) word(name);
  const lists = [V.LIFETIME_INTERFACES, V.SKIP_ATTRIBUTES, V.SKIP_CONDITION_ARGUMENTS, V.CONDITIONAL_SKIP_ATTRIBUTES, V.TEST_CLASS_SUFFIXES.map((suffix) => `Cart${suffix}`), V.ASSERT_CLASSES, V.FAIL_METHODS,
    V.GROUPING_METHODS, V.NUNIT_BLOCKING_ASYNC, V.CONSTRAINT_COUNTS, V.PASS_CALLS, V.FLUENT_LINKS, V.EXPECT_STATUS_MATCHERS, V.MOQ_VERIFY, V.STATUS_CHECKS, V.STATUS_READERS, V.ALWAYS_RUN_CALLS,
    V.ASSERTION_EXCEPTIONS, V.FIXED_WAIT_METHODS, V.CONDITION_WAITS, V.SELECTOR_ACTIONS, V.PAGE_TYPES, V.LOCATOR_METHODS, V.LOCATOR_TYPES, V.COUNT_NAMES, V.MOQ_SETUPS, V.STUB_REPLIES,
    V.MATCH_ALL_PATTERNS, V.RELEASE_METHODS, V.MANAGED_OWNERS, V.NAVIGATE_METHODS, V.ACTION_METHODS, V.LIBRARY_NAMESPACES.map((home) => `using ${home}`), [V.SHOULDLY_PREFIX, V.CONDITION_WAIT_PREFIX]];
  for (const list of lists) for (const name of list) assert.ok(text.includes(name), name);
  for (const name of [V.SKIP_ARGUMENT, V.DISPLAY_NAME_ARGUMENT, V.EXPECTED_EXCEPTION_ATTRIBUTE, V.THAT_METHOD, V.CONSTRAINT_NOT, V.THROWS_CONSTRAINT, V.THROWS_NOTHING, V.SHOULD, V.FLUENT_NAVIGATION,
    V.EXPECT_CALL, V.NEVER, V.RECEIVED_IN_ORDER, V.IMPLICIT_WAIT, V.SELENIUM_BY, V.MOCK_TYPE, V.CALL_BASE, V.MOQ_OBJECT, V.ROUTE_METHOD, V.ROUTE_FULFILL,
    V.SET_ENVIRONMENT]) word(name);
  for (const statement of V.TERMINATORS) word(statement.replace('_statement', ''));
  for (const pattern of [V.EXPECT_MATCHER, V.ASSERT_NAME, V.PAGE_NAMES, V.HTTP_CLIENT_NAMES]) assert.ok(text.split(/[^\w]/).some((token) => pattern.test(token)), String(pattern));
  assert.deepEqual(V.RUNNERS, ['nunit', 'xunit', 'mstest']);
});

test('a solution with a .csproj per project gives one project per .csproj, with its frameworks', () => {
  const found = discover(path.join(repoRoot, 'fixtures', 'projects', 'dotnet-shop'), resolveConfig({}).config, { git: false });
  assert.deepEqual(found.projects.map((project) => [project.dir, project.adapterId, project.frameworks]), [['src/Shop', 'dotnet', []], ['tests/Shop.Tests', 'dotnet', ['nunit', 'playwright-dotnet']]]);
  assert.deepEqual(found.files.map((file) => file.path), ['tests/Shop.Tests/CartTests.cs', 'tests/Shop.Tests/Pages/InventoryPage.cs']);
  assert.equal(dotnetAdapter.classifyFile({ path: 'tests/Shop.Tests/Pages/InventoryPage.cs', text: 'class P { // [Test]\n string s = "[Fact]"; }' }), 'support');
  assert.equal(dotnetAdapter.classifyFile({ path: 'a/CartTests.cs', text: '[NUnit.Framework.TestAttribute] void A() {}' }), 'test');
});

test('test files: *Tests.cs, *Test.cs, *Facts.cs and every file in a *Tests or *Test folder; bin, obj and app code are left out', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-dotnet-include-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = ['src/Shop/Cart.cs', 'src/Shop/CartService.cs', 'tests/Shop.UnitTests/CartFacts.cs', 'tests/Shop.UnitTests/Builders/ItemBuilder.cs',
    'tests/Shop.IntegrationTests/OrderApi.cs', 'tests/Shop.UnitTests/bin/Debug/Gen.cs', 'tests/Shop.UnitTests/obj/AssemblyInfo.cs', 'src/Shop/PriceTest.cs'];
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), 'class C {}\n');
  }
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).files.map((file) => file.path),
    ['src/Shop/PriceTest.cs', 'tests/Shop.IntegrationTests/OrderApi.cs', 'tests/Shop.UnitTests/Builders/ItemBuilder.cs', 'tests/Shop.UnitTests/CartFacts.cs']);
});

test('runner by attribute, with no using (global usings), and libraries from usings and the project', async () => {
  const runner = async (text, project = null) => (await normalizeText(dotnetAdapter, 'CartTests.cs', text, { project })).runner;
  assert.deepEqual(await Promise.all(['class A { [Test] void T() {} }', 'class A { [Fact] void T() {} }', 'class A { [TestMethod] void T() {} }', 'class A { void T() {} }'].map((text) => runner(text))), ['nunit', 'xunit', 'mstest', 'unknown']);
  const project = { dir: '.', adapterId: 'dotnet', languages: ['csharp'], frameworks: ['xunit', 'selenium'], evidence: ['a.csproj: xunit'] };
  const parsed = await normalizeText(dotnetAdapter, 'CartTests.cs', 'using Microsoft.Playwright;\nclass A { void T() {} }', { project });
  assert.deepEqual([parsed.runner, parsed.libraries], ['xunit', ['playwright-dotnet', 'selenium']]);
});

test('awaited Playwright and async asserts; NUnit ThrowsAsync blocks; a stored or returned task counts as awaited', async () => {
  const awaited = async (...lines) => (await only(...lines)).assertions.map((a) => a.awaited);
  assert.deepEqual(await awaited('await Expect(page).ToHaveURLAsync("x");', 'Expect(page).ToHaveURLAsync("x");', 'var t = Expect(page).ToHaveURLAsync("x");', 'Expect(page).ToHaveURLAsync("x").Wait();'), ['yes', 'no', 'yes', 'yes']);
  assert.deepEqual(await awaited('Assert.ThrowsAsync<X>(() => A());'), ['not-needed']);
  const xunit = await model('using Xunit;\npublic class CartTests\n{\n    [Fact]\n    public void T() { Assert.ThrowsAsync<X>(() => A()); }\n}\n');
  assert.equal(xunit.tests[0].assertions[0].awaited, 'no');
});

test('catch semantics: Exception and bare catch swallow assertions, a narrower type or a when filter does not, a rethrow or Assert.Fail handles', async () => {
  const block = async (handler) => (await only('try { Assert.That(x, Is.EqualTo(1)); }', handler)).tryBlocks[0];
  const facts = async (handler) => { const b = await block(handler); return [b.catchesAssertionFailures, b.handlerRethrows, b.handlerFails]; };
  assert.deepEqual(await facts('catch (Exception) { }'), [true, false, false]);
  assert.deepEqual(await facts('catch { }'), [true, false, false]);
  assert.deepEqual(await facts('catch (ArgumentException) { }'), [false, false, false]);
  assert.deepEqual(await facts('catch (Exception e) when (e is TimeoutException) { }'), [false, false, false]);
  assert.deepEqual(await facts('catch (AssertionException) { throw; }'), [true, true, false]);
  assert.deepEqual(await facts('catch (System.Exception) { Assert.Fail("x"); }'), [true, false, true]);
});

test('guards: if, switch, loops, ?:, && and lambdas guard; always-run callbacks, a loop over a written list and if-then-fail do not', async () => {
  const guarded = async (...lines) => (await only(...lines)).assertions.map((a) => a.guarded);
  assert.deepEqual(await guarded('if (x) Assert.That(a, Is.True);', 'switch (x) { case 1: Assert.That(a, Is.True); break; }', 'foreach (var i in items) Assert.That(i, Is.True);'), [true, true, true]);
  assert.deepEqual(await guarded('foreach (var i in new[] { 1, 2 }) Assert.That(i, Is.Positive);', 'Assert.Multiple(() => { Assert.That(a, Is.True); });', 'if (a != b) Assert.Fail("differs");'), [false, false, false]);
  assert.deepEqual(await guarded('items.ForEach(i => Assert.That(i, Is.True));', 'var ok = x && Check(a);', 'Assert.That(() => Run(), Throws.Nothing);'), [true, false]);
});

test('skips: attributes and body calls; conditions are not unconditional skips', async () => {
  const skips = async (text) => (await model(text)).tests.map((t) => t.skip && [t.skip.unconditional, t.skip.reason]);
  assert.deepEqual(await skips(nunit('[Test, Ignore("later")] public void A() {}', '[Test] [Explicit] public void B() {}', '[Test] public void C() { Assert.Ignore("x"); }',
    '[Test] public void D() { if (ci) Assert.Ignore("ci"); }', '[Test] public void E() { Assume.That(ok); }', '[Test] [Platform("Win")] public void F() {}')),
  [[true, 'later'], [true, null], [true, 'x'], [false, 'ci'], [false, null], [false, null]]);
  const xunit = await model('using Xunit;\npublic class CartTests\n{\n    [Fact(Skip = "why")] public void A() {}\n    [Theory(Skip = "y", SkipWhen = nameof(Ci))] [InlineData(1)] public void B(int a) {}\n}\n');
  assert.deepEqual(xunit.tests.map((t) => [t.skip.unconditional, t.skip.conditional, t.modifiers]), [[true, false, ['skip']], [false, true, []]]);
});

test('NUnit constraints: words decide the kind, Not turns it, Count makes a count check; a message is not a constraint', async () => {
  const read = async (line) => { const a = (await only(line)).assertions[0]; return [a.kind, a.negated, a.actual?.isCount ?? null, a.operator ?? null]; };
  assert.deepEqual(await read('Assert.That(list, Has.Count.GreaterThanOrEqualTo(0));'), ['comparison', false, true, '>=']);
  assert.deepEqual(await read('Assert.That(x, Is.Not.Null);'), ['nullness', true, false, null]);
  assert.deepEqual(await read('Assert.That(ok, "must be ok");'), ['truthiness', false, false, null]);
  assert.deepEqual(await read('Assert.That(rows.Count >= 0);'), ['comparison', false, true, '>=']);
  assert.deepEqual(await read('Assert.That(0 <= rows.Count);'), ['comparison', false, true, '>=']);
  assert.deepEqual(await read('Assert.That(response, Is.Not.Null.And.Not.Empty);'), ['nullness', true, false, null]);
});

test('an empty file, CRLF, a BOM, a non-ASCII title, a syntax error and a file the grammar cannot read', async () => {
  assert.deepEqual([(await model('')).parseStatus, (await model('')).tests], ['ok', []]);
  const crlf = await model(nunit('    [Test]', '    public void Adds()', '    {', '        Assert.That(1, Is.EqualTo(1));', '    }').replace(/\n/g, '\r\n'));
  assert.deepEqual([crlf.tests[0].title, crlf.tests[0].span.startLine], ['Adds', 4]);
  assert.equal((await model(`\uFEFF${nunit('    [Test] public void A() { Assert.That(a, Is.True); }')}`)).tests[0].assertions.length, 1);
  assert.equal((await model(nunit('    [Test] public void PrüftDenWarenkorb() { Assert.That(a, Is.True); }'))).tests[0].title, 'PrüftDenWarenkorb');
  const broken = await model(nunit('    [Test] public void A() { Assert.That(a, Is.True); }', '    [Test] public void B() { var x = ; }'));
  assert.deepEqual([broken.parseStatus, broken.tests.length], ['partial', 2]);
  const parser = { parseForReview: async () => ({ tree: null, errorRatio: 1, fallback: 'too-many-errors' }) };
  const lexical = await normalizeText(dotnetAdapter, 'tests/CartTests.cs', nunit('    [Test]', '    [Ignore("x")]', '    public void A()', '    {', '        Thread.Sleep(500);', '        Assert.That(a, Is.True);', '    }', '    [Fact]', '    public void B()', '    {', '        Run();', '    }'), { parser });
  assert.deepEqual([lexical.parseStatus, lexical.capabilities, lexical.tests.map((t) => [t.title, t.assertions.length, t.waits[0]?.ms ?? null, t.skip?.unconditional ?? false])],
    ['partial', ['tests', 'modifiers', 'assertions', 'waits'], [['A', 1, 500, true], ['B', 0, null, false]]]);
  assert.equal((await normalizeText(dotnetAdapter, 'tests/CartTests.cs', 'class A {', { parser })).parseStatus, 'failed');
});

test('page objects in another folder are found through the usings and count as helpers', async (t) => {
  const report = await review(t, {
    'E2E/Shop.E2E.csproj': '<Project><ItemGroup><PackageReference Include="NUnit" /></ItemGroup></Project>',
    'E2E/Pages/CartPage.cs': 'namespace Shop.E2E.Pages;\npublic class CartPage { public Task ExpectBadgeAsync(string n) => Assertions.Expect(_page.Locator(".badge")).ToHaveTextAsync(n); }\n',
    'E2E/Tests/CartTests.cs': 'using Shop.E2E.Pages;\nnamespace Shop.E2E.Tests;\npublic class CartTests\n{\n    [Test]\n    public async Task Adds() { await new CartPage().ExpectBadgeAsync("1"); }\n    [Test]\n    public void Nothing() { Run(); }\n}\n',
  });
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId}:${finding.location.startLine}`), ['QCR-A001:7']);
});

test('the post-edit hook reviews a 1,000-line C# file in under 2 seconds from a cold start', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-dotnet-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lines = ['using NUnit.Framework;', '', 'public class LongTests', '{'];
  for (let i = 0; lines.length < 990; i += 1) lines.push('    [Test]', `    public void Adds${i}()`, '    {', `        var cart = new Cart();`, `        cart.Add(${i});`, `        Assert.That(cart.Total, Is.EqualTo(${i}));`, '    }', '');
  lines.push('    [Test]', '    public void NoCheck() { new Cart().Add(1); }', '}');
  const file = path.join(dir, 'tests', 'LongTests.cs');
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
  t.diagnostic(`dotnet: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines.length} lines)`);
  assert.ok(Math.min(...runs) < 2000);
});

test('messages and fixes are worded for C#, with C# examples', async (t) => {
  const report = await review(t, {
    'CartTests.cs': nunit('    [Test]', '    public void T()', '    {', '        try { Assert.That(a, Is.EqualTo(1)); } catch (Exception) { }', '        Thread.Sleep(1000);', '    }'),
  });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.match(byRule['QCR-E001'].fix, /AssertionException/);
  assert.match(byRule['QCR-E001'].goodExample, /Assert\.That/);
  assert.match(byRule['QCR-W001'].goodExample, /WebDriverWait|Expect/);
});
