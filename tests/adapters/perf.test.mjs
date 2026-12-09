// The performance script adapter (SPEC.md Section 9.4, `perf`): k6 golden models, vocabulary,
// capabilities, which .js and .ts files are k6 scripts, detection, robustness, and the k6 facts
// the rules depend on. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as V from '../../dist/adapters/perf/vocab.js';
import { builtinAdapters, builtinProfiles, discover, perfAdapter, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const root = fixtureRoot('adapters', 'perf', 'k6');
const model = (text, file = 'load/script.js') => normalizeText(perfAdapter, file, text);
const IMPORTS = "import http from 'k6/http';\nimport { check, sleep } from 'k6';\n";

function project(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-perf-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

/** Writes a small project, reviews it, and returns the report and its findings as `rule file:line`. */
async function review(t, files, config = {}) {
  const { report } = await runReview({ root: project(t, files), config: resolveConfig(config).config, git: false });
  return { report, found: report.findings.map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`).sort() };
}

test('the perf adapter is registered before the generic adapter, shares .js and .ts with the JS adapter and claims a file by its content', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.extensions.includes('.js')).map((adapter) => adapter.id), ['js', 'perf']);
  assert.deepEqual(builtinProfiles.filter((profile) => profile.claimsFile).map((profile) => profile.id), ['perf']);
  const claims = (head) => perfAdapter.claimsFile('load/x.js', head);
  assert.deepEqual([
    "import http from 'k6/http';", 'import { check } from "k6";', "const k6 = require('k6');", "import { browser } from 'k6/browser';", "import 'k6/x/kafka';",
    "import http from 'k6-http';", "import { test } from '@playwright/test'; // not 'k6'", "const k6 = 'k6';",
  ].map(claims), [true, true, true, true, true, false, false, false]);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const results = await normalizeProject(perfAdapter, root);
  assert.deepEqual(results.map((entry) => `${entry.file} ${entry.model.role}`), [
    'k6/legacy-browser.js test', 'k6/shop-browser.ts test', 'load/catalog.js test', 'load/lib/checks.js support', 'load/no-checks.js test', 'load/shared.js test',
  ]);
  for (const { file, model: normalized } of results) {
    assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
    expectGolden(normalized, path.join(root, `${file}.model.json`));
    assert.deepEqual([normalized.adapter, normalized.tier, normalized.runner, normalized.parseStatus], ['perf', 2, 'k6', 'ok'], file);
    assert.ok(normalized.tests.every((one) => one.kind === 'load-scenario'), file);
  }
  // The capabilities of a k6 script; those of JMeter plans are proved in tests/adapters/perf-jmeter.test.mjs.
  for (const capability of new Set(results.flatMap((entry) => entry.model.capabilities))) assert.ok(results.some((entry) => capabilityFilled(capability, entry.model)), capability);
  assert.deepEqual(perfAdapter.capabilities.filter((capability) => !results.some((entry) => entry.model.capabilities.includes(capability))), ['modifiers', 'parameterized']);
  // Selectors are a fact of browser scripts only. Options from another module hide the thresholds, so the assertion facts are left out.
  const capabilities = Object.fromEntries(results.map((entry) => [entry.file, entry.model.capabilities]));
  assert.ok(capabilities['k6/shop-browser.ts'].includes('selectors') && !capabilities['load/catalog.js'].includes('selectors'));
  assert.deepEqual(capabilities['load/shared.js'], ['tests', 'hooks', 'waits', 'body-hash']);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const texts = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(js|ts)$/.test(full)) texts.push(fs.readFileSync(full, 'utf8'));
  });
  walk(root);
  const all = texts.join('\n');
  const has = (list, found) => { for (const name of list) assert.ok(found(name), name); };
  has([V.CHECK, V.FAIL, V.SLEEP, V.GROUP], (name) => all.includes(`${name}(`));
  has([V.OPTIONS, V.SCENARIOS, V.EXEC, V.THRESHOLDS, V.THRESHOLD_FIELD], (name) => all.includes(`${name}:`) || all.includes(`const ${name} =`));
  has([...Object.keys(V.LIFECYCLE), V.DEFAULT_FUNCTION], (name) => all.includes(`export function ${name}(`) || all.includes(`export ${name} function`) || all.includes(`export ${name} async function`));
  has([`{${V.SCENARIO_TAG}:`, `${V.CHECKS_METRIC}: [`, `.${V.STATUS_FIELD} ===`, `http.${V.HTTP_BATCH}(`], (text) => all.includes(text));
  has(Object.keys(V.TIMINGS).map((name) => `.timings.${name}`), (text) => all.includes(text));
  has(V.RESPONSE_FIELDS.map((name) => `r.${name}`), (text) => all.includes(text));
  has([V.K6_CORE, V.HTTP_MODULE, ...V.BROWSER_MODULES], (module) => all.includes(`from '${module}'`));
  has([`.${V.PAGE_FACTORY}()`, `const ${V.PAGE_NAME} =`], (text) => all.includes(text));
  has([...V.BROWSER_SLEEPS, ...V.BROWSER_WAITS, ...V.SELECTOR_CALLS, ...V.PAGE_ACTIONS, ...V.ASYNC_METHODS], (name) => all.includes(`.${name}(`));
  assert.ok(V.ASYNC_CHECK_MODULE.test('https://jslib.k6.io/k6-utils/1.5.0/index.js') && all.includes('https://jslib.k6.io/k6-utils/1.5.0/index.js'));
  assert.ok(V.K6_IMPORT.test(all) && V.K6_MODULE.test('k6/http'));
  // The two library names of the model and the metrics of the timings show up in the goldens.
  const goldens = fs.readFileSync(path.join(root, 'load', 'catalog.js.model.json'), 'utf8');
  has([V.THRESHOLD_LIBRARY, V.CHECK_LIBRARY, 'http_req_duration', 'http_req_blocked'], (name) => goldens.includes(`"${name}"`));
});

test('which .js and .ts files are k6 scripts: the usual folders, a .k6 name, and any JS test file that imports k6', (t) => {
  const k6 = "import http from 'k6/http';\nexport default function () { http.get('https://api.example.test/'); }\n";
  const jest = "import { test, expect } from '@jest/globals';\ntest('adds', () => { expect(1 + 1).toBe(2); });\n";
  const files = Object.fromEntries([
    ...V.SCRIPT_FOLDERS.map((folder) => [`${folder}/a.js`, k6]), ['checkout.k6.ts', k6], ['perf/nested/deep/b.mts', k6],
    ['tests/load/c.js', k6], ['e2e/d.spec.ts', k6], ['tests/cart.test.js', jest], ['src/cart.test.ts', jest],
    ['load/not-k6.js', 'export const x = 1;\n'], ['src/app.js', k6], ['scripts/build.js', "import fs from 'node:fs';\n"], ['load/types.d.ts', k6], ['dist/bundle.js', k6],
  ]);
  const found = discover(project(t, files), resolveConfig({}).config, { git: false });
  const by = Object.fromEntries(found.files.map((file) => [file.path, `${file.adapterId} ${file.language}`]));
  for (const folder of V.SCRIPT_FOLDERS) assert.equal(by[`${folder}/a.js`], 'perf javascript', folder);
  assert.deepEqual([by['checkout.k6.ts'], by['perf/nested/deep/b.mts'], by['tests/load/c.js'], by['e2e/d.spec.ts']], ['perf typescript', 'perf typescript', 'perf javascript', 'perf typescript']);
  // A JS test that does not import k6 stays with the JS adapter. Other files are not reviewed: k6 outside the usual places, plain modules, types, builds.
  assert.deepEqual([by['tests/cart.test.js'], by['src/cart.test.ts']], ['js javascript', 'js typescript']);
  for (const file of ['load/not-k6.js', 'src/app.js', 'scripts/build.js', 'load/types.d.ts', 'dist/bundle.js']) assert.equal(by[file], undefined, file);
  // A config `include` can name another place.
  const included = discover(project(t, files), resolveConfig({ include: ['src/**/*.js'] }).config, { git: false });
  assert.deepEqual(included.files.map((file) => `${file.path} ${file.adapterId}`), ['src/app.js perf']);
});

test('a k6 project is detected once, with its runner, and no JS project is made of its package.json', async () => {
  const dir = path.join(repoRoot, 'fixtures', 'projects', 'perf-k6');
  const found = discover(dir, resolveConfig({}).config, { git: false });
  assert.deepEqual(found.projects.map((one) => [one.dir, one.adapterId, one.frameworks, one.evidence]), [['.', 'perf', ['k6'], ['package.json: @types/k6']]]);
  assert.deepEqual(found.files.map((file) => `${file.path} ${file.adapterId}`), ['k6/smoke.js perf', 'load/checkout.js perf', 'load/lib/checks.js perf']);
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  assert.deepEqual(report.files.map((file) => [file.file, file.runner, file.tests.length]), [['k6/smoke.js', 'k6', 1], ['load/checkout.js', 'k6', 1], ['load/lib/checks.js', 'k6', 0]]);
  // The helper in load/lib counts as the check of checkout.js, which has no thresholds. smoke.js has a threshold, which is its check.
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`), ['QCR-K001 load/checkout.js:10']);
});

test('a package.json that runs Jest and k6 gives a JS project and a perf project; one that only runs k6 gives the perf project', (t) => {
  const pkg = (scripts, dev) => JSON.stringify({ scripts, devDependencies: dev });
  const mixed = discover(project(t, { 'package.json': pkg({ test: 'jest', load: 'k6 run load/a.js' }, { jest: '^29.0.0' }) }), resolveConfig({}).config, { git: false });
  assert.deepEqual(mixed.projects.map((one) => [one.adapterId, one.frameworks]), [['js', ['jest']], ['perf', ['k6']]]);
  const runs = discover(project(t, { 'package.json': pkg({ load: 'k6 run load/a.js' }, {}) }), resolveConfig({}).config, { git: false });
  assert.deepEqual(runs.projects.map((one) => [one.adapterId, one.frameworks, one.evidence]), [['perf', ['k6'], ['package.json: k6 run']]]);
  const plain = discover(project(t, { 'package.json': pkg({ build: 'tsc' }, { typescript: '^5.0.0' }) }), resolveConfig({}).config, { git: false });
  assert.deepEqual(plain.projects.map((one) => one.adapterId), ['js']);
});

test('scenarios: the default function, exec names, scenarios that cannot be read, lifecycle functions and export forms', async () => {
  const titles = async (text) => (await model(`${IMPORTS}${text}`)).tests.map((one) => one.title);
  assert.deepEqual(await titles('export default function () {}\nexport function helper() {}\n'), ['default']);
  assert.deepEqual(await titles("export const options = { scenarios: { a: { exec: 'one' }, b: { exec: 'two' } } };\nexport default function () {}\nexport function one() {}\nexport const two = () => {};\nexport function three() {}\n"), ['one', 'two']);
  assert.deepEqual(await titles("export const options = { scenarios: { a: { executor: 'constant-vus' } } };\nexport default function () {}\nexport function one() {}\n"), ['default']);
  assert.deepEqual(await titles("const s = (exec) => ({ exec });\nexport const options = { scenarios: { a: s('one') } };\nexport function one() {}\nexport function setup() {}\nexport function handleSummary() {}\n"), ['one']);
  assert.deepEqual(await titles("export const options = { scenarios: { a: { exec: name } } };\nexport default function () {}\nexport function one() {}\n"), ['default', 'one']);
  assert.deepEqual(await titles("function main() {}\nfunction two() {}\nconst options = { scenarios: { x: { exec: 'second' } } };\nexport { options, two as second };\nexport default main;\n"), ['second']);
  const bestellung = await model(`${IMPORTS}export const options = { scenarios: { kauf: { exec: 'bestellübersicht' } } };\nexport function bestellübersicht() {\n  check(http.get('https://api.example.test/'), { 'Übersicht lädt': (r) => r.status === 200 });\n}\n`);
  assert.deepEqual([bestellung.tests[0].title, bestellung.tests[0].assertions[0].text], ['bestellübersicht', "'Übersicht lädt': (r) => r.status === 200"]);
});

test('thresholds: tagged with a scenario, on checks, written as objects or as a variable, and options from another module', async () => {
  const thresholds = (one) => one.assertions.filter((assertion) => assertion.library === V.THRESHOLD_LIBRARY).map((assertion) => `${assertion.matcher} ${assertion.actual?.text ?? '-'}${assertion.operator ?? ''}${assertion.expected?.text ?? ''}`);
  const parsed = await model(`${IMPORTS}export const options = {
  scenarios: { a: { exec: 'one' }, b: { exec: 'two' } },
  thresholds: { 'http_req_duration{scenario:a}': ['p(95)<500'], checks: ['rate>0.9'], http_reqs: [{ threshold: 'count>=10', abortOnFail: true }], bad: ['about 3'] },
};
export function one() { check(http.get('https://api.example.test/'), { ok: (r) => r.status === 200 }); }
export function two() { http.get('https://api.example.test/'); }
`);
  assert.deepEqual(parsed.tests.map(thresholds), [['http_req_duration p(95)<500', 'checks rate>0.9', 'http_reqs count>=10', 'bad -'], ['http_reqs count>=10', 'bad -']]);
  const shared = await model(`${IMPORTS}export const options = { thresholds: shared };\nexport default function () { http.get('https://api.example.test/'); }\n`);
  assert.deepEqual(shared.tests.map(thresholds), [['thresholds -']]);
  for (const text of ["export { options } from './config.js';", "import { base } from './config.js';\nexport const options = { ...base };", 'export const options = build();']) {
    const opaque = await model(`${IMPORTS}${text}\nexport default function () { http.get('https://api.example.test/'); }\n`);
    assert.deepEqual([opaque.tests.length, opaque.capabilities.includes('assertions')], [1, false], text);
  }
  // A spread next to thresholds that are written out leaves the thresholds known.
  const spread = await model(`${IMPORTS}export const options = { ...base, thresholds: { http_req_failed: ['rate<0.01'] } };\nexport default function () {}\n`);
  assert.ok(spread.capabilities.includes('assertions'));
});

test('a review: thresholds are the check of a scenario with no check(), K001 needs a threshold or a timing check, and sleep is pacing', async (t) => {
  const { found, report } = await review(t, {
    'load/none.js': `${IMPORTS}export default function () {\n  http.get('https://api.example.test/');\n  sleep(1);\n}\n`,
    'load/thresholds.js': `${IMPORTS}export const options = { thresholds: { http_req_failed: ['rate<0.01'] } };\nexport default function () {\n  http.get('https://api.example.test/orders');\n  sleep(1);\n}\n`,
    'load/timing.js': `${IMPORTS}export default function () {\n  check(http.get('https://api.example.test/'), { fast: (r) => r.timings.duration < 300 });\n}\n`,
    'load/opaque.js': `${IMPORTS}export { options } from './config.js';\nexport default function () {\n  http.get('https://api.example.test/');\n}\n`,
  });
  assert.deepEqual(found, ['QCR-A001 load/none.js:3', 'QCR-K001 load/none.js:3']);
  const opaque = report.files.find((file) => file.file === 'load/opaque.js');
  assert.match(opaque.rulesSkipped.find((rule) => rule.ruleId === 'QCR-K001').reason, /needs a capability this file does not have: assertions/);
});

test('checks: guarded, unreachable, in a group, through a helper, fail() and throw, async predicates and the jslib check', async () => {
  const kinds = async (body, head = '') => (await model(`${IMPORTS}import { fail, group } from 'k6';\n${head}export default async function () {\n  const res = http.get('https://api.example.test/');\n${body}\n}\n`)).tests[0].assertions
    .map((one) => [one.kind, one.guarded, one.reachable, one.awaited, one.viaHelper]);
  assert.deepEqual(await kinds("  if (res.status === 200) check(res, { a: (r) => r.json('a') === 1 });\n  group('g', () => check(res, { b: (r) => r.status === 200 }));"), [['equality', true, true, 'not-needed', null], ['status', false, true, 'not-needed', null]]);
  assert.deepEqual(await kinds("  if (res.status !== 200) fail('down');\n  return;\n  check(res, { a: (r) => r.status === 200 });"), [['fail-call', false, true, 'not-needed', null], ['status', false, false, 'not-needed', null]]);
  assert.deepEqual(await kinds('  verify(res);', "function verify(r) { check(r, { ok: (x) => x.status === 200 }); }\n"), [['other', false, true, 'not-needed', 'verify']]);
  assert.deepEqual(await kinds("  check(res, { a: async (r) => (await r.json()) !== null });"), [['nullness', false, true, 'no', null]]);
  const jslib = "import { check as checkAsync } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';\n";
  assert.deepEqual(await kinds("  await checkAsync(res, { a: async (r) => r.status === 200 });\n  checkAsync(res, { b: async (r) => r.status === 200 });\n  await checkAsync(res, { c: (r) => r.status === 200 });", jslib),
    [['status', false, true, 'yes', null], ['status', false, true, 'no', null], ['status', false, true, 'not-needed', null]]);
});

test('the empty file, a syntax error, a badly broken file, and CRLF and BOM files from disk', async (t) => {
  const empty = await model('');
  assert.deepEqual([empty.parseStatus, empty.tests, empty.role], ['ok', [], 'support']);
  const partial = await model(`${IMPORTS}export default function () {\n  check(http.get('https://api.example.test/'), { a: (r) => r.status === 200 });\n  const x = ;\n}\n`);
  assert.deepEqual([partial.parseStatus, partial.tests.length], ['partial', 1]);
  const broken = await model(`${IMPORTS}${'export default function ((( {{{ ]]] ) ) )\n'.repeat(20)}`);
  assert.deepEqual([broken.parseStatus, broken.capabilities, broken.tests], ['failed', [], []]);
  const { found } = await review(t, {
    'load/crlf.js': `\uFEFF${IMPORTS}export default function () {\r\n  http.get('https://api.example.test/');\r\n}\r\n`,
    'load/broken.js': `${IMPORTS}${'export default function ((( {{{ ]]] ) ) )\n'.repeat(20)}`,
  });
  assert.deepEqual(found, ['QCR-A001 load/crlf.js:3', 'QCR-K001 load/crlf.js:3', 'QCR-X001 load/broken.js:1']);
});

test('the post-edit hook reviews a 1,000-line k6 script in under 2 s from a cold start, with no other tool on the PATH', (t) => {
  const scenarios = [];
  for (let i = 0; scenarios.join('\n').split('\n').length < 1000; i += 1) {
    scenarios.push(`export function scenario${i}() {`, `  const res = http.get('https://api.example.test/products/${i}');`, `  check(res, { 'product ${i} is 200': (r) => r.status === 200 });`, '  sleep(1);', '}', '');
  }
  const dir = project(t, { 'load/long.js': `${IMPORTS}\nexport default function () {\n  http.get('https://api.example.test/');\n}\n\n${scenarios.join('\n')}` });
  const file = path.join(fs.realpathSync(dir), 'load', 'long.js');
  const input = JSON.stringify({ cwd: fs.realpathSync(dir), hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file, content: '' } });
  const env = { ...process.env, PATH: '' };
  delete env.CLAUDE_PROJECT_DIR;
  const runs = Array.from({ length: 3 }, () => {
    const started = process.hrtime.bigint();
    const ran = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'hook', 'claude-post-edit'], { cwd: dir, input, encoding: 'utf8', windowsHide: true, shell: false, env });
    assert.equal(ran.status, 2, ran.stderr);
    assert.match(ran.stderr, /QCR-A001/);
    return Number(process.hrtime.bigint() - started) / 1e6;
  });
  t.diagnostic(`k6: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${fs.readFileSync(file, 'utf8').split('\n').length} lines)`);
  assert.ok(fs.readFileSync(file, 'utf8').split('\n').length >= 1000);
  assert.ok(Math.min(...runs) < 2000);
});

test('messages and fixes are worded for k6, with k6 examples', async (t) => {
  const { report } = await review(t, {
    'load/a.js': `${IMPORTS}import { browser } from 'k6/browser';\nexport default async function () {\n  const page = await browser.newPage();\n  await page.waitForTimeout(500);\n  check(http.get('https://api.example.test/'), { ok: () => true, there: (r) => r });\n  sleep(3);\n}\n`,
  });
  const byRule = Object.fromEntries(report.findings.map((finding) => [`${finding.ruleId} ${finding.message.slice(0, 20)}`, finding]));
  const of = (id) => Object.entries(byRule).filter(([key]) => key.startsWith(id)).map(([, finding]) => finding);
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId}:${finding.location.startLine}`), ['QCR-K001:4', 'QCR-W001:6', 'QCR-A002:7', 'QCR-A003:7']);
  assert.match(of('QCR-W001')[0].fix, /waitForSelector/);
  assert.match(of('QCR-A002')[0].goodExample, /check\(res/);
  assert.equal(of('QCR-A003')[0].message, 'This checks only that a value is there, and it always is, so the check always passes.');
  assert.match(of('QCR-K001')[0].goodExample, /thresholds/);
});
