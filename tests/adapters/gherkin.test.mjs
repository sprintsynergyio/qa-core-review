// The Gherkin adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities, the line
// parser, the step matcher, linking to step definitions in JS/TS, Python and Java, detection
// and robustness. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gherkinAdapter } from '../../dist/adapters/gherkin/adapter.js';
import { compileStep, createStepMatcher } from '../../dist/adapters/gherkin/match.js';
import { STEP_FILE_LIMIT } from '../../dist/engine/steps.js';
import * as G from '../../dist/adapters/gherkin/vocab.js';
import * as JS from '../../dist/adapters/js/vocab.js';
import * as PY from '../../dist/adapters/python/vocab.js';
import * as JAVA from '../../dist/adapters/java/vocab.js';
import * as RUBY from '../../dist/adapters/ruby/vocab.js';
import * as CS from '../../dist/adapters/dotnet/vocab.js';
import { FIX_TEXT, builtinAdapters, createRegistry, discover, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const FRAMEWORKS = ['behave', 'cucumber-js', 'cucumber-jvm', 'cucumber-ruby', 'pytest-bdd', 'reqnroll'];
const config = resolveConfig({}).config;
const reviewDir = async (root) => runReview({ root, config, git: false });

/** Writes a small project and reviews it. Returns the findings as `rule file:line` and the Gherkin models. */
async function review(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const { report, models } = await reviewDir(dir);
  const findings = report.findings.filter((finding) => !finding.suppressed && finding.ruleId !== 'QCR-N001').map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`).sort();
  return { findings, report, models: models.filter((model) => model.adapter === 'gherkin') };
}
const PKG = JSON.stringify({ devDependencies: { '@cucumber/cucumber': '11.1.0' } });
/** A Cucumber.js project with one step file and one feature. */
const jsProject = (steps, feature) => ({ 'package.json': PKG, 'features/steps.js': `const { Given, When, Then } = require('@cucumber/cucumber');\n${steps}`, 'features/a.feature': feature });
const model = (text) => normalizeText(gherkinAdapter, 'features/a.feature', text);

test('the gherkin adapter is registered before the generic adapter and alone claims .feature files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.deepEqual(createRegistry().forPath('features/Login.FEATURE').map((adapter) => adapter.id), ['gherkin']);
  assert.deepEqual([gherkinAdapter.tier, gherkinAdapter.grammars, gherkinAdapter.linksSteps, gherkinAdapter.classifyFile({ path: 'a.feature', text: '' })], [2, [], true, 'test']);
  // Only the adapters that read step definitions have the two hooks.
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.stepDefinitions && adapter.mayHoldSteps).map((adapter) => adapter.id), ['js', 'python', 'java', 'ruby', 'dotnet']);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const all = [];
  for (const framework of FRAMEWORKS) {
    const root = fixtureRoot('adapters', 'gherkin', framework);
    const models = (await reviewDir(root)).models.filter((entry) => entry.adapter === 'gherkin');
    assert.ok(models.length > 0, framework);
    for (const normalized of models) {
      assert.deepEqual(schemaErrors('model.schema.json', normalized), [], normalized.path);
      expectGolden(normalized, path.join(root, `${normalized.path}.model.json`));
      assert.deepEqual([normalized.language, normalized.tier, normalized.runner, normalized.parseStatus, normalized.capabilities], ['gherkin', 2, 'cucumber', 'ok', gherkinAdapter.capabilities], normalized.path);
      all.push(normalized);
    }
  }
  for (const capability of gherkinAdapter.capabilities) assert.ok(all.some((entry) => capabilityFilled(capability, entry)), capability);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const textOf = (framework) => fs.readdirSync(fixtureRoot('adapters', 'gherkin', framework), { recursive: true }).filter((file) => !file.endsWith('.json') || file.endsWith('package.json'))
    .map((file) => path.join(fixtureRoot('adapters', 'gherkin', framework), file)).filter((file) => fs.statSync(file).isFile()).map((file) => fs.readFileSync(file, 'utf8')).join('\n');
  const all = FRAMEWORKS.map(textOf).join('\n');
  const has = (entry, found = all.includes(entry)) => assert.ok(found, entry);
  for (const header of Object.keys(G.HEADERS)) has(`${header}:`);
  for (const keyword of Object.keys(G.STEP_KEYWORDS)) has(`    ${keyword} `);
  for (const tag of Object.keys(G.TAG_MODIFIERS)) has(tag, all.toLowerCase().includes(tag));
  for (const fence of G.DOC_STRING_FENCES) has(fence);
  for (const dialect of G.SUPPORTED_DIALECTS) has(`# language: ${dialect}`);
  for (const type of Object.keys(G.PARAMETER_TYPES)) has(`{${type}}`);
  for (const type of Object.keys(G.PARSE_TYPES)) has(`:${type}}`);
  for (const name of [...JS.STEP_DEFINERS, 'createBdd']) has(`${name}(`);
  has(`return '${JS.STEP_PENDING}'`);
  for (const name of Object.keys(PY.STEP_DECORATORS)) has(`@${name}(`);
  for (const name of Object.keys(PY.STEP_PARSERS)) has(`parsers.${name}(`, all.includes(`parsers.${name}(`) || all.includes(`use_step_matcher("${name}")`));
  for (const name of [...PY.STEP_MATCHER_CALLS.slice(0, 1), ...Object.values(PY.STEP_MODULES), PY.STEP_PENDING_ERROR]) has(name);
  for (const name of JAVA.STEP_ANNOTATIONS) has(`import ${name};`);
  for (const name of [JAVA.STEP_LAMBDA_PACKAGE, JAVA.STEP_PENDING_EXCEPTION, ...JAVA.STEP_LAMBDAS.slice(0, 2).map((lambda) => `${lambda}("`)]) has(name);
  for (const name of RUBY.STEP_DEFINERS) has(`\n${name}(`, all.includes(`\n${name}(`) || all.includes(`\n${name} '`));
  for (const name of ['assert_includes', 'refute_empty', `  ${RUBY.STEP_PENDING}\n`, `${RUBY.STEP_FOLDER}/support/`, 'World(', 'Before do']) has(name, all.includes(name) || name.endsWith('support/'));
  for (const name of Object.keys(CS.STEP_ATTRIBUTES)) has(`[${name}(`);
  for (const name of [...CS.STEP_NAMESPACES.map((home) => `using ${home};`), `.${CS.STEP_PENDING_METHOD}()`, `new ${CS.STEP_PENDING_EXCEPTION}()`, '[Then]', '_P0(', '[Binding]']) has(name);
});

test('detection: one Gherkin project per real project, with its runner and libraries, and a root project for feature files with no manifest', async (t) => {
  const found = discover(fixtureRoot('projects', 'gherkin-shop'), config, { git: false });
  assert.deepEqual(found.projects.filter((project) => project.adapterId === 'gherkin').map((project) => [project.dir, project.frameworks]), [['.', ['cucumber', 'playwright']], ['services/orders', ['cucumber', 'restassured']]]);
  assert.deepEqual(found.files.filter((file) => file.adapterId === 'gherkin').map((file) => [file.path, file.project.dir]), [['features/login.feature', '.'], ['services/orders/src/test/resources/features/orders.feature', 'services/orders']]);
  const { findings } = await review(t, { 'docs/specs/a.feature': 'Feature: A\n  Scenario: B\n    Given x\n', 'docs/specs/more/b.feature': 'Feature: B\n  Scenario: C\n    Given y\n' });
  assert.deepEqual(findings, []);
  const weak = discover(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-weak-')), config, { git: false });
  assert.deepEqual(weak.projects, []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-weak-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const file of ['a/b/one.feature', 'a/c/two.feature']) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), 'Feature: X\n');
  }
  assert.deepEqual(discover(dir, config, { git: false }).projects.map((project) => [project.dir, project.adapterId, project.frameworks, project.evidence]), [['.', 'gherkin', ['cucumber'], ['feature files with no Cucumber manifest: Cucumber assumed']]]);
});

test('detection: no root project when every feature file has a Cucumber project above it, and no Python project for behave steps alone', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-detect-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (files) => {
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), text);
    }
  };
  write({
    'web/package.json': JSON.stringify({ devDependencies: { '@cucumber/cucumber': '11.1.0', '@playwright/test': '1.49.1' } }),
    'web/features/checkout.feature': 'Feature: Checkout\n  Scenario: S\n    Given x\n',
    'web/features/steps/checkout.steps.ts': "import { Given } from '@cucumber/cucumber';\nGiven('x', async function () {});\n",
    'api/requirements.txt': 'behave==1.2.6\nrequests==2.32.3\n',
    'api/features/orders.feature': 'Feature: Orders\n  Scenario: S\n    Given y\n',
    'api/features/steps/orders_steps.py': 'from behave import given\n\n\n@given("y")\ndef step_y(context):\n    pass\n',
  });
  const projects = () => discover(dir, config, { git: false }).projects.map((project) => `${project.dir} ${project.adapterId} ${project.frameworks.join(',')}`);
  assert.deepEqual(projects(), ['api gherkin cucumber', 'web gherkin cucumber,playwright', 'web js playwright']);
  // A feature file outside both projects brings the root project back.
  write({ 'docs/example.feature': 'Feature: Example\n' });
  assert.deepEqual(projects(), ['. gherkin cucumber', 'api gherkin cucumber', 'web gherkin cucumber,playwright', 'web js playwright']);
  // pytest-bdd step files are Python test files, so a pytest-bdd project with them is a Python project too.
  write({ 'api/requirements.txt': 'pytest==8.3.4\npytest-bdd==8.1.0\n', 'api/tests/test_orders.py': 'from pytest_bdd import scenarios\nscenarios("../features")\n' });
  assert.deepEqual(projects().filter((line) => line.startsWith('api ')), ['api gherkin cucumber', 'api python pytest']);
  fs.rmSync(path.join(dir, 'api', 'tests'), { recursive: true });
  assert.deepEqual(projects().filter((line) => line.startsWith('api ')), ['api gherkin cucumber']);
});

test('detection: a Cucumber-Ruby, Reqnroll or SpecFlow project with no test file of its language is a Gherkin project only', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-rbcs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (files) => {
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), text);
    }
  };
  write({
    'web/Gemfile': "gem 'cucumber'\ngem 'capybara'\n", 'web/features/a.feature': 'Feature: A\n  Scenario: S\n    Given x\n', 'web/features/step_definitions/a_steps.rb': "Given('x') do\nend\n",
    'Shop.Specs/Shop.Specs.csproj': '<Project><ItemGroup><PackageReference Include="Reqnroll.NUnit" Version="2.2.1" /><PackageReference Include="NUnit" Version="4.2.2" /></ItemGroup></Project>',
    'Shop.Specs/Features/Login.feature': 'Feature: L\n  Scenario: S\n    Given y\n',
    // The code-behind SpecFlow writes is generated, and never a test file.
    'Shop.Specs/Features/Login.feature.cs': 'namespace Shop.Specs.Features { public class LoginFeature { [NUnit.Framework.TestAttribute()] public void S() { } } }\n',
    'Shop.Specs/Steps/LoginSteps.cs': 'using Reqnroll;\n[Binding]\npublic class LoginSteps\n{\n    [Given("y")]\n    public void Y() { }\n}\n',
  });
  const found = () => discover(dir, config, { git: false });
  assert.deepEqual(found().projects.map((project) => `${project.dir} ${project.adapterId}`), ['Shop.Specs gherkin', 'web gherkin']);
  assert.deepEqual(found().files.map((file) => file.path), ['Shop.Specs/Features/Login.feature', 'web/features/a.feature']);
  // With RSpec specs or C# test files, the projects of those languages are there too.
  write({ 'web/spec/cart_spec.rb': "RSpec.describe 'cart' do\n  it('adds') { expect(1).to eq(1) }\nend\n", 'Shop.Specs/CartTests.cs': 'public class CartTests { }\n' });
  assert.deepEqual(found().projects.map((project) => `${project.dir} ${project.adapterId}`), ['Shop.Specs dotnet', 'Shop.Specs gherkin', 'web gherkin', 'web ruby']);
});

test('C# step patterns: ^ or $ make a regular expression, a {type} parameter a Cucumber expression, the rest a regular expression; [When] with no text takes the method name', async (t) => {
  const steps = [
    '    [Given(@"^I have (\\d+) items$")] public void A(int n) { Assert.Equal(1, n); }',
    '    [Given("I have {int} apples")] public void B(int n) { Assert.Equal(1, n); }',
    '    [Given(@"I have (.*) pears")] public void C(string n) { Assert.Equal("1", n); }',
    '    [When] public void When_I_buy_P0_of_P1(int n, string what) { Assert.Equal(1, n); }',
  ];
  const { findings, models } = await review(t, {
    'Specs/Specs.csproj': '<Project><ItemGroup><PackageReference Include="Reqnroll.xUnit" Version="2.2.1" /></ItemGroup></Project>',
    'Specs/Steps.cs': `using Reqnroll;\nusing Xunit;\n[Binding]\npublic class Steps\n{\n${steps.join('\n')}\n}\n`,
    'Specs/a.feature': 'Feature: F\n  Scenario: S\n    Given I have 3 items\n    And I have 2 apples\n    And I have many pears\n    When I BUY 2 OF plums\n    And I have 2 plums\n',
  });
  assert.deepEqual([findings, models[0].tests[0].steps.map((step) => step.matches)], [['QCR-G001 Specs/a.feature:7'], [1, 1, 1, 1, 0]]);
  // A pattern held in a constant might match any step, in any language: nothing is said about the steps of that project.
  for (const [file, code] of [
    ['Specs/More.cs', 'using Reqnroll;\n[Binding]\npublic class More\n{\n    [Given(Patterns.Plums)] public void D() { }\n}\n'],
    ['features/more.js', "const { Given } = require('@cucumber/cucumber');\nGiven(PATTERNS.plums, function () {});\n"],
    ['features/more_steps.py', 'from behave import given\n\n\n@given(PLUMS)\ndef step_plums(context):\n    pass\n'],
    ['features/step_definitions/more_steps.rb', 'Given(PLUMS) do\nend\n'],
    ['src/test/java/More.java', 'import io.cucumber.java.en.Given;\nclass More {\n    @Given(Patterns.PLUMS)\n    public void plums() { }\n}\n'],
  ]) {
    const again = await review(t, { 'Specs/a.feature': 'Feature: F\n  Scenario: S\n    Given I have 2 plums\n', [file]: code });
    assert.deepEqual([again.findings, again.models[0].capabilities.includes('linked-steps')], [[], false], file);
  }
});

test('a Cucumber project with step definitions in JavaScript and in Ruby links steps to both', async (t) => {
  const { findings, models } = await review(t, {
    'package.json': PKG, 'Gemfile': "gem 'cucumber'\n",
    'features/step_definitions/a.steps.js': "const { Given } = require('@cucumber/cucumber');\nGiven('a shop', async function () { await this.page.goto('/'); });\n",
    'features/step_definitions/b_steps.rb': "Then('the badge shows {int}') do |n|\n  expect(page).to have_css('.badge', text: n.to_s)\nend\n",
    'features/a.feature': 'Feature: F\n  Scenario: S\n    Given a shop\n    Then the badge shows 1\n  Scenario: T\n    Given a shop\n',
  });
  assert.deepEqual(findings, ['QCR-A001 features/a.feature:5']);
  assert.deepEqual(models[0].tests[0].linkedSteps.map((link) => link.file), ['features/step_definitions/a.steps.js', 'features/step_definitions/b_steps.rb']);
});

test('discovery: feature files are reviewed in every common layout; step definition files are read for their steps and not reviewed', async (t) => {
  const layouts = ['features/login.feature', 'features/cart/add.feature', 'src/test/resources/features/orders.feature', 'Shop.Specs/Features/Checkout.feature', 'tests/acceptance/menu.feature', 'e2e/features/search.feature'];
  const others = ['features/step_definitions/login.steps.ts', 'features/support/world.ts', 'features/steps/login_steps.py', 'features/environment.py', 'docs/features.md'];
  const files = Object.fromEntries([...layouts, ...others].map((file) => [file, file.endsWith('.feature') ? 'Feature: X\n  Scenario: Y\n    Given a step\n' : '']));
  const { report } = await review(t, { ...files, 'package.json': PKG });
  assert.deepEqual(report.files.map((file) => file.file).sort(), [...layouts].sort());
});

test('the parser: a Rule nests, Backgrounds join each scenario, tags inherit to suites, Examples tags and rows, comments and doc strings', async () => {
  const parsed = await model([
    '@feature-tag', 'Feature: Shop', '  Some text', '  Background:', '    Given a', '', '  Scenario: One', '    When b', '    """', '    Given not a step', '    """', '    | not | a step |',
    '  @skip', '  Rule: Second', '    Background:', '      Given c', '    Scenario Outline: Two', '      When <x>', '      @ignore', '      Examples: off', '        | x |', '        | 1 |', '      Examples: on', '        | x |', '        | 2 |', '        | 3 |',
    '    Scenario: Three', '      # a comment', '      * d', '      But e',
  ].join('\n'));
  assert.equal(parsed.parseStatus, 'ok');
  assert.deepEqual(parsed.tests.map((test) => [test.fullTitle, test.kind, test.steps.map((step) => step.text), test.parameterized?.cases ?? null, test.span.startLine, test.span.endLine]), [
    ['Shop > One', 'scenario', ['Given a', 'When b'], null, 7, 12],
    ['Shop > Second > Two', 'scenario', ['Given a', 'Given c', 'When <x>'], 2, 17, 26],
    ['Shop > Second > Three', 'scenario', ['Given a', 'Given c', '* d', 'But e'], null, 27, 30],
  ]);
  assert.deepEqual([parsed.suites[0].span.startLine, parsed.suites[0].suites[0].modifiers, parsed.suites[0].suites[0].span.startLine, parsed.suites[0].testIds.length], [1, ['skip'], 13, 1]);
  // A table and a doc string are part of their step: two scenarios that differ only there are not copies.
  const tables = await model('Feature: F\n  Scenario: A\n    Given x\n      | 1 |\n    Then y\n  Scenario: B\n    Given x\n      | 2 |\n    Then y\n');
  assert.notEqual(tables.tests[0].bodyHash, tables.tests[1].bodyHash);
  // Every Examples block switched off, or no rows at all: nothing runs.
  const empty = await model('Feature: F\n  Scenario Outline: A\n    Given <x>\n    Examples:\n      | x |\n  @skip\n  Scenario Outline: B\n    Given <x>\n    @skip\n    Examples:\n      | x |\n      | 1 |\n  Scenario:\n    Given x\n');
  assert.deepEqual(empty.tests.map((test) => [test.title, test.modifiers, test.skip?.reason ?? null]), [['A', [], 'its examples have no rows'], ['B', ['skip'], null], ['(untitled)', [], null]]);
});

test('a broken file is not read: QCR-X001, no tests, no capabilities; a dialect other than English is not read', async () => {
  const cases = [
    'Feature: F\n  Scenario Outline: S\n    Given <x>\n    Examples:\n      | x |\n      | 1 |\n    Given a step after the examples\n', 'Feature: F\n  Scenario: S\n    Given x\n  Rule: R\n    Scenario: T\n  | a |\n', 'Feature: F\n  Scenario: S\n    Given x\n    """\n    never closed\n', 'Feature: F\n  Scenario: S\n    Given x\n    free text after a step\n',
    'Feature: F\n  Scenario: S\n    Given x\n  @dangling\n', 'Feature: F\nFeature: G\n', 'Scenario: S\n', 'text before the feature\nFeature: F\n', 'Feature: F\n  Examples:\n', 'Feature: F\n  Scenario: S\n  | a |\n',
    'Feature: F\n  @tag\n  Background:\n', 'Feature: F\n  Scenario: S\n    Given x\n  Background:\n', 'Feature: F\n  Scenario: S\n  """\n',
  ];
  for (const text of cases) {
    const parsed = await model(text);
    assert.deepEqual([parsed.parseStatus, parsed.tests, parsed.capabilities], ['failed', [], []], text);
  }
  // Under a Feature or Rule line, before any scenario, a line that starts like a step, a table or a doc string is description text, as in Cucumber.
  const described = await model('Feature: F\n  Given that shoppers want a cart,\n  | and tables |\n  """\n  Rule: R\n    When a rule has text\n    Scenario: S\n      Given x\n');
  assert.deepEqual([described.parseStatus, described.tests.map((test) => test.steps.map((step) => step.text))], ['ok', [['Given x']]]);
  const french = await model('# language: fr\nFonctionnalité: Panier\n  Scénario: Ajouter\n    Soit un panier\n');
  assert.equal(french.parseStatus, 'failed');
  assert.equal((await model('# language: en\nFeature: F\n  Scenario: S\n    Given x\n')).parseStatus, 'ok');
});

test('an empty file, CRLF, a BOM and non-ASCII titles are read', async (t) => {
  assert.deepEqual([(await model('')).parseStatus, (await model('')).tests, (await model('# only a comment\n')).suites], ['ok', [], []]);
  const { models } = await review(t, {
    'features/crlf.feature': 'Feature: F\r\n  Scenario: S\r\n    Given x\r\n',
    'features/bom.feature': '\uFEFFFeature: F\n  Scenario: S\n    Given x\n',
    'features/accents.feature': 'Feature: Café\n  Scenario: Le client paie en €\n    Given x\n',
  });
  assert.deepEqual(models.map((entry) => [entry.path, entry.parseStatus, entry.tests[0].title, entry.tests[0].steps[0].text]), [
    ['features/accents.feature', 'ok', 'Le client paie en €', 'Given x'], ['features/bom.feature', 'ok', 'S', 'Given x'], ['features/crlf.feature', 'ok', 'S', 'Given x'],
  ]);
});

test('Cucumber expressions: parameter types, optional text, alternatives, escapes and custom types', () => {
  const matches = (pattern, text, language = 'typescript') => compileStep({ pattern, kind: 'cucumber-expression', flags: '', language }).test(text);
  assert.ok(matches('I have {int} cucumber(s) in my belly/stomach', 'I have 1 cucumber in my stomach'));
  assert.ok(matches('I have {int} cucumber(s) in my belly/stomach', 'I have 42 cucumbers in my belly'));
  assert.ok(!matches('I have {int} cucumber(s)', 'I have many cucumbers'));
  assert.ok(!matches('I have {int} cucumbers', 'I have 4 cucumbers today'));
  assert.ok(matches('the price is {float}', 'the price is -0.5') && matches('the price is {float}', 'the price is 3') && matches('the price is {double}', 'the price is 1.5e3'));
  assert.ok(matches('I log in as {string}', 'I log in as "ana"') && matches('I log in as {string}', "I log in as 'ana'") && matches('I log in as {string}', 'I log in as ""'));
  assert.ok(!matches('I log in as {string}', 'I log in as ana'));
  assert.ok(matches('I pick {word}', 'I pick blue') && !matches('I pick {word}', 'I pick light blue'));
  assert.ok(matches('I say {}', 'I say anything at all') && matches('I like {color}', 'I like red'));
  assert.ok(matches('I press \\{enter\\} in the \\(search\\) box', 'I press {enter} in the (search) box'));
  assert.ok(matches('a \\/ b', 'a / b') && matches('a\\\\b', 'a\\b') && matches('the cost (in $) is {int}', 'the cost in $ is 5'));
  // An alternative is one word: `the item/product` is `the (item|product)`.
  assert.ok(matches('the item/product/thing is added', 'the product is added') && !matches('an item/a product is added', 'a product is added'));
  assert.throws(() => compileStep({ pattern: 'a {int', kind: 'cucumber-expression', flags: '', language: 'java' }));
  assert.throws(() => compileStep({ pattern: 'a (b', kind: 'cucumber-expression', flags: '', language: 'java' }));
});

test('regular expressions are anchored as each runner anchors them; the parse format and plain text match the whole step', () => {
  const regex = (pattern, language, flags = '') => compileStep({ pattern, kind: 'regex', flags, language });
  assert.ok(regex('I have (\\d+) items', 'typescript').test('then I have 3 items now'));
  assert.ok(regex('I have (\\d+) items', 'python').test('I have 3 items now') && !regex('I have (\\d+) items', 'python').test('so I have 3 items'));
  assert.ok(regex('I have (\\d+) items', 'java').test('I have 3 items') && !regex('I have (\\d+) items', 'java').test('I have 3 items now'));
  assert.ok(regex('the (?P<name>\\w+) page', 'python').test('the cart page') && regex('^HELLO$', 'javascript', 'i').test('hello'));
  const parse = (pattern) => compileStep({ pattern, kind: 'parse', flags: '', language: 'python' });
  assert.ok(parse('I add {count:d} of "{name}"').test('I add 2 of "Backpack"') && !parse('I add {count:d} items').test('I add two items'));
  assert.ok(parse('a {{literal}} brace and {:>10}').test('a {literal} brace and x') && !parse('the {} page').test('the  page'));
  const exact = compileStep({ pattern: 'the total is $5 (with tax)', kind: 'exact', flags: '', language: 'python' });
  assert.ok(exact.test('the total is $5 (with tax)') && !exact.test('the total is $5'));
});

test('keywords: behave and pytest-bdd match by keyword, And and But follow the step before, Cucumber.js matches any keyword', () => {
  const definition = (keyword, pattern = 'x') => ({ pattern, kind: 'exact', flags: '', keyword, language: 'python', file: 's.py', span: { startLine: 1, startColumn: 1, endLine: 1, endColumn: 2 }, assertions: [], pending: false });
  const matcher = createStepMatcher([definition('given'), definition(null, 'y')]);
  assert.deepEqual([matcher.match('x', 'given').length, matcher.match('x', 'then').length, matcher.match('x', null).length, matcher.match('y', 'then').length], [1, 0, 1, 1]);
  assert.deepEqual(createStepMatcher([definition('given', 'a {')]).unreadable.length, 0);
  assert.deepEqual(createStepMatcher([{ ...definition('given', '(unclosed'), kind: 'regex' }]).unreadable.length, 1);
});

test('linking in Cucumber.js: outline rows, ambiguous steps, helpers, pending steps and steps with no definition', async (t) => {
  const { findings, models } = await review(t, {
    ...jsProject([
      "Given('a shop', function () { this.open(); });",
      "When('I add {int} item(s)', function (n) { this.add(n); });",
      "Then('the badge shows {int}', function (n) { checkBadge(this.page, n); });",
      "When('I add one item', function () { this.add(1); });",
      "Then('the cart is saved', function () { return 'pending'; });",
      "Then('I log it', function () { console.log('done'); });",
      "When(/^I add (one|two) items?$/, function (n) { this.add(n); });",
    ].join('\n'), [
      'Feature: Cart', '  Background:', '    Given a shop', '    And a step with no definition',
      '  Scenario Outline: Adds', '    When I add <n> item', '    Then the badge shows <n>', '    Examples:', '      | n |', '      | 1 |', '      | 2 |',
      '  Scenario: Ambiguous', '    When I add one item', '    Then the badge shows 1',
      '  Scenario: Pending', '    Then the cart is saved',
      '  @skip', '  Scenario: Off', '    Then nothing is defined here',
      '  Scenario Outline: A bad row', '    When I add <n> item', '    Examples:', '      | n |', '      | many |',
    ].join('\n')),
    'features/support/checks.js': "const { expect } = require('@playwright/test');\nasync function checkBadge(page, n) { await expect(page.locator('.badge')).toHaveText(String(n)); }\nmodule.exports = { checkBadge };\n",
    'features/support/world.js': "const { setWorldConstructor } = require('@cucumber/cucumber');\nconst { checkBadge } = require('./checks');\nsetWorldConstructor(class { constructor() { this.check = checkBadge; } });\n",
  });
  // The background step with no definition is reported once. The skipped scenario is not looked at. No scenario gets QCR-A001,
  // because each one has the unmatched background step.
  // An outline row that matches no definition makes its step unmatched.
  assert.deepEqual(findings, ['QCR-F002 features/a.feature:15', 'QCR-F002 features/a.feature:17', 'QCR-G001 features/a.feature:21', 'QCR-G001 features/a.feature:4']);
  const [outline, ambiguous, pending] = models[0].tests;
  assert.deepEqual(outline.steps.map((step) => step.matches), [1, 0, 1, 1]);
  assert.deepEqual([ambiguous.steps[2].matches, ambiguous.linkedSteps.map((link) => link.span.startLine).sort()], [2, [2, 4, 5, 8]]);
  assert.deepEqual([ambiguous.assertions.length, ambiguous.assertions[0].span.startLine, pending.skip.reason], [1, 14, 'the step "the cart is saved" is pending']);
});

test('with no step definitions in the project, nothing is said about what a scenario checks', async (t) => {
  const { findings, report, models } = await review(t, { 'package.json': PKG, 'features/a.feature': 'Feature: F\n  Scenario: S\n    Given x\n  @only\n  Scenario: T\n    Given y\n' });
  assert.deepEqual([findings, models[0].capabilities], [['QCR-F001 features/a.feature:4'], ['tests', 'suites', 'modifiers', 'parameterized', 'body-hash']]);
  assert.deepEqual(report.files[0].rulesSkipped.filter((rule) => ['QCR-A001', 'QCR-G001'].includes(rule.ruleId)).map((rule) => rule.reason), [
    'needs a capability this file does not have: assertions', 'needs a capability this file does not have: linked-steps',
  ]);
  // One pattern that cannot be read could match any step: linking is off for the whole project.
  const unreadable = await review(t, jsProject("Given(/(unclosed/, function () {});\nGiven('x', function () {});", 'Feature: F\n  Scenario: S\n    Given x\n    Then nothing\n'));
  assert.deepEqual([unreadable.findings, unreadable.models[0].capabilities.includes('linked-steps')], [[], false]);
});

test('a project with more source files than the tool looks at gets no step definitions, and a notice says so', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-many-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'src'));
  for (let i = 0; i <= STEP_FILE_LIMIT; i += 1) fs.writeFileSync(path.join(dir, 'src', `m${i}.js`), '');
  fs.writeFileSync(path.join(dir, 'package.json'), PKG);
  fs.writeFileSync(path.join(dir, 'a.feature'), 'Feature: F\n  Scenario: S\n    Given x\n');
  const { report, notices } = await reviewDir(dir);
  assert.deepEqual([report.findings, notices], [[], [`.: more than ${STEP_FILE_LIMIT} source files, so its step definitions were not read. QCR-A001 and QCR-G001 do not run on its feature files.`]]);
});

test('linking in behave, pytest-bdd and Cucumber-JVM: the eval and golden projects link every step they define', async () => {
  for (const framework of FRAMEWORKS) {
    const { models } = await reviewDir(fixtureRoot('adapters', 'gherkin', framework));
    const links = models.filter((entry) => entry.adapter === 'gherkin').flatMap((entry) => entry.tests.flatMap((test) => test.linkedSteps));
    assert.ok(links.length > 0 && links.every((link) => !link.file.endsWith('.feature')), framework);
  }
});

test('messages and fixes are worded for Gherkin, with Gherkin examples', async (t) => {
  const { report } = await review(t, jsProject("Given('a shop', function () {});", 'Feature: F\n  Scenario: S\n    Given a shop\n  Scenario: T\n    Given a shop\n    Then a missing step\n'));
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.deepEqual([byRule['QCR-A001'].fix, byRule['QCR-A001'].goodExample], [FIX_TEXT['QCR-A001'].fixes.gherkin, FIX_TEXT['QCR-A001'].examples.gherkin.good]);
  assert.deepEqual([byRule['QCR-G001'].evidence, byRule['QCR-G001'].fix, byRule['QCR-G001'].goodExample, byRule['QCR-G001'].testId], ['Then a missing step', FIX_TEXT['QCR-G001'].fix, 'Then the inventory page is shown', report.files[0].tests[1].id]);
  for (const [key, entry] of Object.entries(FIX_TEXT).filter(([, entry]) => entry.examples.gherkin)) {
    assert.doesNotMatch(`${entry.examples.gherkin.bad}\n${entry.examples.gherkin.good}`, /[;{}]|=>|\bawait\b/, key);
  }
});

test('the post-edit hook reviews a 1,000-line feature file and its step definitions in under 2 seconds from a cold start, with no toolchain on the PATH', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gherkin-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lines = ['Feature: Long', '  Background:', '    Given I am on the shop', ''];
  for (let i = 0; lines.length < 1000; i += 1) lines.push(`  Scenario: Adds item ${i}`, `    When I add ${i} items`, `    Then the badge shows ${i}`, '');
  lines.push('  Scenario: No check', '    When I add 1 items', '');
  const steps = "import { Given, When, Then } from '@cucumber/cucumber';\nimport { expect } from '@playwright/test';\n"
    + "Given('I am on the shop', async function () { await this.page.goto('https://www.saucedemo.com/'); });\n"
    + "When('I add {int} items', async function (n) { await this.page.locator('.add').nth(n).click(); });\n"
    + "Then('the badge shows {int}', async function (n) { await expect(this.page.locator('.badge')).toHaveText(String(n)); });\n";
  fs.mkdirSync(path.join(dir, 'features', 'steps'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), PKG);
  fs.writeFileSync(path.join(dir, 'features', 'steps', 'shop.steps.ts'), steps);
  const file = path.join(dir, 'features', 'long.feature');
  fs.writeFileSync(file, lines.join('\n'));
  const input = JSON.stringify({ cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file, content: '' } });
  const env = { ...process.env, PATH: '' };
  delete env.CLAUDE_PROJECT_DIR;
  const runs = Array.from({ length: 3 }, () => {
    const started = process.hrtime.bigint();
    const ran = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'hook', 'claude-post-edit'], { cwd: dir, input, encoding: 'utf8', windowsHide: true, shell: false, env });
    assert.equal(ran.status, 2, ran.stderr);
    assert.match(ran.stderr, /QCR-A001/);
    return Number(process.hrtime.bigint() - started) / 1e6;
  });
  t.diagnostic(`gherkin: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines.length} lines)`);
  assert.ok(Math.min(...runs) < 2000);
});
