// The Ruby adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities, detection,
// robustness and the RSpec, rspec-mocks and Capybara facts the rules depend on. Rule fixtures
// live in tests/rules.test.mjs, and the timing of a 1,000-line file in tests/claude-hook-timing.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as V from '../../dist/adapters/ruby/vocab.js';
import { builtinAdapters, discover, resolveConfig, rubyAdapter, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, frameworkFolders, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const model = (text, file = 'spec/cart_spec.rb') => normalizeText(rubyAdapter, file, text);
const spec = (...lines) => `RSpec.describe Cart do\n${lines.map((line) => `  ${line}`).join('\n')}\nend\n`;
const only = async (...lines) => (await model(spec(...lines))).tests[0];

/** Writes a small project, reviews it, and returns its findings as `rule line`, info findings included. */
async function review(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-ruby-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries({ Gemfile: "gem 'rspec'\n", ...files })) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const { report } = await runReview({ root: dir, config: resolveConfig({ rules: { 'QCR-N001': 'off' } }).config, git: false });
  return report;
}
const found = (report) => report.findings.map((finding) => `${finding.ruleId} ${finding.location.startLine}`);

test('the ruby adapter is registered before the generic adapter and claims .rb files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  // Generic keeps .rb for Ruby test files the Ruby adapter does not read, such as Minitest files.
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.extensions.includes('.rb')).map((adapter) => adapter.id), ['ruby', 'generic']);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const all = [];
  for (const framework of frameworkFolders('ruby')) {
    const root = fixtureRoot('adapters', 'ruby', framework);
    for (const { file, model: normalized } of await normalizeProject(rubyAdapter, root)) {
      assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
      expectGolden(normalized, path.join(root, `${file}.model.json`));
      assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.runner, normalized.parseStatus], ['ruby', 'ruby', 2, 'rspec', 'ok'], file);
      all.push({ file: `${framework}/${file}`, model: normalized });
    }
  }
  assert.deepEqual(all.map((entry) => `${entry.file} ${entry.model.role}`), [
    'capybara/spec/features/shop_spec.rb test', 'capybara/spec/support/pages.rb support', 'rspec/spec/shop/cart_spec.rb test', 'rspec/spec/shop/checkout_spec.rb test',
    'rspec/spec/shop/groups_spec.rb test', 'rspec/spec/support/money_helpers.rb support',
  ]);
  for (const capability of rubyAdapter.capabilities) assert.ok(all.some((entry) => capabilityFilled(capability, entry.model)), capability);
  // Every hook kind and every selector strategy of the vocabulary shows up in a model.
  const hooks = new Set(all.flatMap(({ model: m }) => [...m.fileHooks, ...m.suites.flatMap(function walk(suite) { return [...suite.hooks, ...suite.suites.flatMap(walk)]; })]).map((hook) => hook.kind));
  assert.deepEqual([...hooks].sort(), [...new Set(Object.values(V.HOOK_KINDS))].sort());
  const strategies = new Set(all.flatMap(({ model: m }) => m.tests.flatMap((t) => t.selectors.map((s) => s.strategy))));
  for (const strategy of Object.values(V.SELECTOR_TYPES)) assert.ok(strategies.has(strategy), strategy);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const texts = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (full.endsWith('.rb')) texts.push(fs.readFileSync(full, 'utf8'));
  });
  walk(fixtureRoot('adapters', 'ruby'));
  const all = texts.join('\n');
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = (name) => new RegExp(`(^|[^\\w:@$])${escape(name)}(?![\\w])`, 'm').test(all);
  const has = (list, test = word) => { for (const name of list) assert.ok(test(name), name); };
  has([...Object.keys(V.GROUP_METHODS), ...V.SHARED_GROUP_METHODS, ...Object.keys(V.EXAMPLE_METHODS), ...Object.keys(V.HOOK_METHODS), ...V.LET_METHODS, ...V.SUBJECT_METHODS]);
  has([...V.SUBJECT_REFERENCES, V.SKIP_CALL, V.PENDING_CALL, ...V.EXPECT_METHODS, ...V.IMPLICIT_SUBJECT, ...V.POSITIVE, ...V.NEGATIVE, ...Object.keys(V.MATCHERS), ...Object.keys(V.SIGN_MATCHERS)]);
  has([...V.CAPYBARA_MATCHERS, ...V.CAPYBARA_ASSERTIONS, ...V.COUNT_METHODS, ...V.RESPONSE_NAMES, ...V.ITERATORS, ...V.ASSERTION_FAILURES, ...V.CAPYBARA_FAILURES, V.BARE_RESCUE]);
  has([...V.RETHROWS, ...V.STOPS, ...V.SLEEP_METHODS, V.IMPLICIT_WAIT_SETTER, ...V.CAPYBARA_FINDERS, ...V.SELENIUM_FINDERS, ...V.STUB_ROOTS, ...V.REPLIES, ...V.CALLS_ORIGINAL]);
  has([...Object.keys(V.DOUBLES), V.NETWORK_STUB, V.ENV_CONSTANT]);
  has(Object.keys(V.HOOK_SCOPES), (name) => all.includes(`(:${name})`));
  has([V.FOCUS_METADATA, V.SKIP_METADATA, V.PENDING_METADATA, ...V.CONDITION_METADATA], (name) => all.includes(`${name}:`) || all.includes(`:${name}`));
  has(V.BE_OPERATORS, (op) => all.includes(`be ${op} `));
  has(V.NEGATED_PREFIXES, (prefix) => all.includes(prefix));
  has(V.STATUS_READERS, (name) => all.includes(`.${name})`));
  has(Object.keys(V.STATUS_SYMBOLS), (name) => all.includes(`(:${name})`));
  has(Object.keys(V.SELECTOR_TYPES), (name) => all.includes(`(:${name},`) || all.includes(`(${name}:`));
  has([V.ANY_METHOD], (name) => all.includes(`(:${name},`));
  has([...V.RESOURCES.map((entry) => entry.call), V.TIME_RELEASE], (call) => all.includes(call));
  has(V.RELEASE_METHODS, (name) => all.includes(`.${name}\n`));
  has(Object.keys(V.HTTP_WRITES), (name) => new RegExp(`^\\s+${name} '/`, 'm').test(all));
  has(V.FRAMEWORK_REQUIRES, (name) => all.includes(`require '${name}`));
  for (const [id, marker] of Object.entries(V.FILE_MARKERS)) assert.ok(marker.test(all), id);
});

test('a ruby project is detected once, with its frameworks, and support files and lib/ are not test files', async () => {
  const root = path.join(repoRoot, 'fixtures', 'projects', 'ruby-shop');
  const result = discover(root, resolveConfig({}).config, { git: false });
  assert.deepEqual(result.projects.map((project) => [project.dir, project.adapterId, project.frameworks]), [['.', 'ruby', ['rspec', 'capybara', 'selenium']]]);
  assert.deepEqual(result.files.map((file) => file.path), ['spec/features/login_spec.rb', 'spec/models/cart_spec.rb', 'spec/spec_helper.rb', 'spec/support/cart_helpers.rb']);
  const { report } = await runReview({ root, config: resolveConfig({}).config, git: false });
  assert.deepEqual(report.files.map((file) => [file.file, file.libraries.join(' '), file.tests.length]), [
    ['spec/features/login_spec.rb', 'capybara', 1], ['spec/models/cart_spec.rb', '', 2], ['spec/spec_helper.rb', '', 0], ['spec/support/cart_helpers.rb', '', 0],
  ]);
  // The helper in spec/support counts as the check of the first example; the second checks nothing.
  assert.deepEqual(found(report), ['QCR-A001 8']);
  // A Gemfile with no RSpec is still a Ruby project, with no runner guessed.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-ruby-detect-'));
  fs.writeFileSync(path.join(dir, 'Gemfile'), "gem 'minitest'\n");
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).projects.map((project) => [project.adapterId, project.frameworks]), [['ruby', []]]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an empty file, a non-ASCII title, a syntax error and a badly broken file', async () => {
  assert.deepEqual([(await model('')).parseStatus, (await model('')).tests, (await model('')).role], ['ok', [], 'support']);
  assert.equal((await only("it 'ajoute un article à 29,99 €' do", '  expect(cart.total).to eq(29.99)', 'end')).title, 'ajoute un article à 29,99 €');
  const partial = await model(spec("it 'adds' do", '  expect(cart.size).to eq(1)', 'end', "it 'removes' do", '  expect(cart.size).to eq(0)', 'end', "it 'totals' do", '  expect(cart.total).to eq 1)', 'end'));
  assert.deepEqual([partial.parseStatus, partial.tests.length > 0], ['partial', true]);
  const broken = await model('def (((\n  ]]] end end end {{{ ) ) )\n'.repeat(20));
  assert.deepEqual([broken.parseStatus, broken.capabilities, broken.tests], ['failed', [], []]);
});

test('the review reads CRLF and BOM files from disk, and a broken file gives QCR-X001', async (t) => {
  const report = await review(t, {
    'spec/crlf_spec.rb': "\uFEFFRSpec.describe Cart do\r\n  it 'checks nothing' do\r\n    Cart.new\r\n  end\r\nend\r\n",
    'spec/broken_spec.rb': 'def (((\n  ]]] end end end {{{ ) ) )\n'.repeat(20),
  });
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`), ['QCR-X001 spec/broken_spec.rb:1', 'QCR-A001 spec/crlf_spec.rb:2']);
});

test('examples, groups and marks: one-liners, its, todo, metadata, conditions in the body and loops', async () => {
  const parsed = await model(spec(
    "it { is_expected.to be_empty }", "its(:total) { is_expected.to eq(0) }", "it 'is not written yet'",
    "it 'is focused', :focus do", '  expect(cart).to be_valid', 'end',
    "it 'is skipped on CI', skip: ENV['CI'] do", '  expect(cart).to be_valid', 'end',
    "it 'skips itself' do", "  skip 'later'", '  expect(cart).to be_valid', 'end',
    "%w[a b c].each do |sku|", "  it \"adds #{sku}\" do", '    expect(cart.add(sku)).to be_valid', '  end', 'end',
  ));
  assert.deepEqual(parsed.tests.map((t) => [t.title, t.modifiers.join(' '), t.skip && [t.skip.unconditional, t.skip.reason], t.parameterized?.cases ?? null]), [
    ['is_expected.to be_empty', '', null, null], ['total', '', null, null], ['is not written yet', 'todo', null, null], ['is focused', 'only', null, null],
    ['is skipped on CI', '', [false, null], null], ['skips itself', '', [true, 'later'], null], ['adds #{sku}', '', null, 3],
  ]);
  const groups = await model("RSpec.describe Cart, '#add' do\n  context 'with tax', skip: 'later' do\n    it('a') { expect(1).to eq(cart.size) }\n  end\nend\n");
  assert.deepEqual([groups.suites[0].title, groups.suites[0].suites[0].modifiers, groups.subject], ['Cart#add', ['skip'], { module: 'Cart', via: 'class-under-test' }]);
});

test('rescue: a failed expectation is caught only by Exception or its own class; a Capybara assert_ method also by a bare rescue', async () => {
  const tries = async (...lines) => (await only("it 'x' do", ...lines.map((line) => `  ${line}`), 'end')).tryBlocks.map((b) => [b.catchesAssertionFailures, b.handlerRethrows]);
  assert.deepEqual(await tries('begin', '  expect(cart).to be_valid', 'rescue => e', '  puts e', 'end'), [[false, false]]);
  assert.deepEqual(await tries('begin', '  expect(cart).to be_valid', 'rescue StandardError, Exception', '  nil', 'end'), [[true, false]]);
  assert.deepEqual(await tries('begin', '  page.assert_text("Done")', 'rescue', '  nil', 'end'), [[true, false]]);
  assert.deepEqual(await tries('begin', '  expect(page).to have_text("Done")', 'rescue Capybara::ElementNotFound', '  nil', 'end'), [[false, false]]);
  assert.deepEqual(await tries('begin', '  expect(cart).to be_valid', 'rescue Exception', '  raise', 'end'), [[true, true]]);
  assert.deepEqual(await tries('page.assert_text("Done") rescue nil'), [[true, false]]);
});

test('stubs from a before hook hold only for the examples of their group, and doubles mark their names as mocks', async (t) => {
  const report = await review(t, {
    'spec/cart_spec.rb': spec(
      'subject(:cart) { described_class.new(tax: tax) }', 'let(:tax) { instance_double(TaxTable) }',
      "describe '#total' do", '  before { allow(cart).to receive(:total).and_return(5) }', "  it 'is stubbed' do", '    expect(cart.total).to eq(5)', '  end', 'end',
      "it 'is real' do", '  expect(cart.total).to eq(0)', 'end',
      "it 'reads the tax' do", '  expect(tax).to have_received(:rate)', 'end',
    ),
  });
  // Line 14 is the hint that the only check of 'reads the tax' is a call on a double.
  assert.deepEqual(found(report), ['QCR-M001 7', 'QCR-M001 14']);
  const parsed = await model(spec('let(:tax) { instance_double(TaxTable) }', "it 'x' do", '  expect(tax).to be_a(TaxTable)', 'end'));
  assert.deepEqual([parsed.fileMocks[0].targetsSubject, parsed.tests[0].assertions[0].actual.isMock], [false, true]);
});

test('Capybara: element predicates and has_css? are checks; find, all and first are locators; a Ruby first is not a selector', async () => {
  const kinds = async (...lines) => (await only("it 'x' do", ...lines.map((line) => `  ${line}`), 'end')).assertions.map((a) => [a.kind, a.actual.isLocator]);
  assert.deepEqual(await kinds("expect(find('#a')).to be_visible", "expect(find('#a')).to be_truthy", "expect(page.has_css?('#a')).to be_truthy", "expect(first('.a')).not_to be_nil"),
    [['ui-state', true], ['truthiness', true], ['truthiness', false], ['nullness', true]]);
  const picks = (await only("it 'x' do", "  items.first(2)", "  rows.all?(&:valid?)", "  first('.a').click", "  page.all('.a')[3].click", 'end')).selectors;
  assert.deepEqual(picks.map((s) => [s.api, s.positional?.kind ?? null]), [['first', 'first'], ['all', 'nth']]);
});

test('messages and fixes are worded for Ruby', async (t) => {
  const report = await review(t, {
    'spec/cart_spec.rb': spec("it 'x' do", '  begin', '    expect(cart).to be_valid', '  rescue Exception', '    nil', '  end', 'end', "it 'y' do", '  expect(cart.items)', 'end'),
  });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.equal(byRule['QCR-E001'].message, 'This rescue block catches the assertion failure and hides it.');
  assert.match(byRule['QCR-E001'].fix, /rescue Exception/);
  assert.match(byRule['QCR-A003'].goodExample, /expect\(cart\.items\)\.to contain_exactly/);
});
