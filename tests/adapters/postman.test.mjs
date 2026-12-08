// The Postman and Newman adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities,
// detection, which JSON files are collections, line mapping from scripts back to the JSON, the
// Postman facts the rules depend on, and robustness. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { postmanAdapter } from '../../dist/adapters/postman/adapter.js';
import { parseJson } from '../../dist/adapters/postman/json.js';
import * as V from '../../dist/adapters/postman/vocab.js';
import { builtinAdapters, discover, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const root = fixtureRoot('adapters', 'postman', 'postman');
const SCHEMA = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';

/** A collection as Postman exports it, tab indented. A request is [name, testLines, { pre, extra }]. */
function collection(items, extra = {}) {
  return `${JSON.stringify({ info: { name: 'Shop', schema: SCHEMA }, item: items, ...extra }, null, '\t')}\n`;
}
const request = (name, tests, { pre, url = 'https://api.example.test/x', ...rest } = {}) => ({
  name,
  ...(tests || pre ? { event: [...(tests ? [{ listen: 'test', script: { exec: tests, type: 'text/javascript' } }] : []), ...(pre ? [{ listen: 'prerequest', script: { exec: pre, type: 'text/javascript' } }] : [])] } : {}),
  request: { method: 'GET', header: [], url }, response: [], ...rest,
});
const model = (text, file = 'collections/shop.postman_collection.json') => normalizeText(postmanAdapter, file, text);
const only = async (...lines) => (await model(collection([request('T', lines)]))).tests[0];

/** Writes a small project, reviews it, and returns the report. */
async function review(t, files, config = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-postman-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const { report } = await runReview({ root: dir, config: resolveConfig({ ...config, rules: { 'QCR-N001': 'off', ...config.rules } }).config, git: false });
  return report;
}
const findings = (report) => report.findings.filter((finding) => !finding.suppressed).map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`).sort();

test('the postman adapter is registered before the generic adapter, claims .json files, and is the only one that does', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.deepEqual(builtinAdapters.filter((adapter) => adapter.extensions.some((extension) => extension.endsWith('.json'))).map((adapter) => adapter.id), ['postman']);
  assert.deepEqual([postmanAdapter.tier, postmanAdapter.languages, postmanAdapter.grammars], [2, ['postman'], ['javascript']]);
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  // The golden models are JSON files next to the collections: they are not collections themselves.
  const results = (await normalizeProject(postmanAdapter, root)).filter((entry) => !entry.file.endsWith('.model.json'));
  assert.deepEqual(results.map((entry) => entry.file), [
    'collections/checks.postman_collection.json', 'collections/legacy.postman_collection.json', 'collections/old.postman_collection.json', 'postman/wrapped.json',
  ]);
  for (const { file, model: normalized } of results) {
    assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
    expectGolden(normalized, path.join(root, `${file}.model.json`));
    assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.runner, normalized.role], ['postman', 'postman', 2, 'postman', 'test'], file);
  }
  for (const capability of postmanAdapter.capabilities) assert.ok(results.some((entry) => capabilityFilled(capability, entry.model)), capability);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const files = ['collections/checks.postman_collection.json', 'collections/legacy.postman_collection.json', 'postman/wrapped.json'];
  // The scripts as the sandbox sees them: every exec line, decoded.
  const raw = files.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  const scripts = files.map((file) => JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')))).join('\n').replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  const has = (text, entry = text) => assert.ok(scripts.includes(text), `no fixture has ${entry}`);
  assert.ok(raw.includes(V.COLLECTION_SCHEMA) && raw.includes('v2.0.0') && raw.includes('v2.1.0'));
  assert.match(fs.readFileSync(path.join(root, 'postman/wrapped.json'), 'utf8'), new RegExp(`^\\{\\n\\t"${V.API_WRAPPER}": \\{`));
  for (const listen of Object.values(V.LISTEN)) has(`"listen":"${listen}"`);
  for (const call of [`${V.PM}.${V.TEST_MEMBER}(`, `${V.PM}.${V.TEST_MEMBER}.${V.SKIP_MEMBER}(`, `${V.PM}.${V.EXPECT_MEMBER}(`, `${V.PM}.${V.EXPECT_MEMBER}.${V.FAIL_MEMBER}(`]) has(call);
  for (const start of V.RESPONSE_STARTS) has(`${V.PM}.${V.RESPONSE}.${start}.`);
  for (const [name, check] of Object.entries(V.RESPONSE_CHECKS)) assert.ok(new RegExp(`\\.${name}${check.call ? '\\(' : '[;)]'}`).test(scripts), name);
  has(`.${V.RESPONSE_NEGATION}.be.`);
  for (const value of V.STATUS_VALUES) has(value);
  for (const operator of Object.keys(V.LEGACY_OPERATORS)) assert.ok(new RegExp(`${V.LEGACY_TESTS}\\["[^"]+"\\] = [\\w.]+ ${operator.replace(/[=!<>]/g, '\\$&')} `).test(scripts), operator);
  for (const call of [...V.SKIP_REQUEST_CALLS, ...V.TIMER_FUNCTIONS]) has(`${call}(`);
  for (const read of V.CLOCK_READS) has(read);
  for (const name of V.SANDBOX_FUNCTIONS) has(`${name}(`);
});

test('detection: a package.json with newman is one project, with no JS project beside it; exported collections alone make a weak one', (t) => {
  const found = discover(path.join(repoRoot, 'fixtures', 'projects', 'postman-shop'), resolveConfig({}).config, { git: false });
  assert.deepEqual(found.projects.map((project) => [project.dir, project.adapterId, project.frameworks, project.evidence]), [['.', 'postman', ['postman'], ['package.json: newman']]]);
  assert.deepEqual(found.files.map((file) => [file.path, file.adapterId, file.project?.dir]), [['collections/shop.postman_collection.json', 'postman', '.'], ['postman/orders.json', 'postman', '.']]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-postman-detect-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (name, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  };
  write('api/Shop.postman_collection.json', collection([]));
  const weak = discover(dir, resolveConfig({}).config, { git: false });
  assert.deepEqual(weak.projects.map((project) => [project.dir, project.adapterId, project.frameworks]), [['api', 'postman', ['postman']]]);
  // Newman run from a script, with no dependency (a global install), and a JS project that also runs Newman keeps its own project.
  write('package.json', JSON.stringify({ scripts: { 'test:api': 'npx newman run api/Shop.postman_collection.json' } }));
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).projects.map((project) => [project.dir, project.adapterId]), [['.', 'postman']]);
  write('package.json', JSON.stringify({ devDependencies: { newman: '^6.0.0', jest: '^29.0.0' } }));
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).projects.map((project) => [project.dir, project.adapterId, project.frameworks]), [['.', 'js', ['jest']], ['.', 'postman', ['postman']]]);
});

test('collection files: every common layout is found; environments, globals, data, reports and other JSON are not reviewed', async (t) => {
  const files = {
    'Shop API.postman_collection.json': collection([request('A', ['pm.response.to.have.status(200);'])]),
    'api/shop.collection.json': collection([request('B', ['pm.response.to.have.status(200);'])]),
    'postman/orders.json': collection([request('C', ['pm.response.to.have.status(200);'])]),
    'tests/api/collections/users.json': collection([request('D', ['pm.response.to.have.status(200);'])]),
    'postman/settings.json': '{ "timeout": 1000 }\n',
    'collections/README.json': '{ "note": "not a collection" }\n',
    'postman/Staging.postman_environment.json': '{ "name": "Staging", "values": [] }\n',
    'postman/workspace.postman_globals.json': '{ "values": [] }\n',
    'postman/data/users.json': '[{ "user": "standard_user" }]\n',
    'postman/environments/dev.json': '{ "values": [] }\n',
    'newman/report.json': '{ "run": {} }\n',
    'package.json': '{ "devDependencies": { "newman": "^6.0.0" } }\n',
    'src/config.json': '{}\n',
  };
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-postman-files-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  assert.deepEqual(discover(dir, resolveConfig({}).config, { git: false }).files.map((file) => file.path), [
    'Shop API.postman_collection.json', 'api/shop.collection.json', 'collections/README.json', 'postman/orders.json', 'postman/settings.json', 'tests/api/collections/users.json',
  ]);
  // Two of those are JSON files in a collections folder that are not collections: the review leaves them out.
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  assert.deepEqual(report.files.map((file) => [file.file, file.tests.length]), [
    ['Shop API.postman_collection.json', 1], ['api/shop.collection.json', 1], ['postman/orders.json', 1], ['tests/api/collections/users.json', 1],
  ]);
  assert.equal(postmanAdapter.classifyFile({ path: 'x.postman_collection.json', text: '' }), 'test');
});

test('detect counts a JSON file only when it is a collection, as the review does', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-postman-count-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = {
    'package.json': '{ "devDependencies": { "newman": "^6.0.0" } }\n',
    'postman/Shop.postman_collection.json': collection([request('A', ['pm.response.to.have.status(200);'])]),
    'postman/orders.json': collection([request('B', ['pm.response.to.have.status(200);'])]),
    'postman/data.json': '[{ "user": "standard_user" }, { "user": "locked_out_user" }]\n',
    'collections/settings.json': '{ "timeout": 1000 }\n',
  };
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const ran = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'detect', '--root', dir, '--format', 'json'], { encoding: 'utf8', windowsHide: true, shell: false });
  assert.equal(ran.status, 0, ran.stderr);
  const report = JSON.parse(ran.stdout);
  assert.deepEqual([report.testFiles, report.projects.map((p) => [p.dir, p.adapter, p.testFiles]), report.adapters.map((a) => [a.id, a.testFiles])], [2, [['.', 'postman', 2]], [['postman', 2]]]);
  assert.deepEqual([postmanAdapter.acceptsFile({ path: 'postman/data.json', text: files['postman/data.json'] }), postmanAdapter.acceptsFile({ path: 'x.postman_collection.json', text: '' })], [false, true]);
});

test('positions: a finding in a script is on the JSON line of its exec element, at the column of the code, through escapes', async () => {
  const text = collection([request('T', ['const json = pm.response.json();', '\tpm.expect("café \\"x\\"").to.eql("café \\"x\\""); pm.expect(true).to.be.true;'])]);
  const parsed = await model(text);
  const lines = text.split('\n');
  for (const assertion of parsed.tests[0].assertions) {
    const line = lines[assertion.span.startLine - 1];
    assert.ok(line.slice(assertion.span.startColumn - 1).startsWith('pm.expect('), line);
  }
  assert.deepEqual(parsed.tests[0].assertions.map((a) => a.span.startLine), [15, 15]);
  // exec as one string: every script line is on the same JSON line.
  const single = await model(collection([request('T', 'pm.test("a", () => {\n    pm.expect(1).to.eql(1);\n});')]));
  const where = single.tests[0].assertions[0].span;
  assert.equal(where.startLine, 13);
  assert.ok(collection([request('T', 'pm.test("a", () => {\n    pm.expect(1).to.eql(1);\n});')]).split('\n')[12].slice(where.startColumn - 1).startsWith('pm.expect(1)'));
  // The test starts at its "name" key, and its body is the exec array.
  assert.deepEqual([parsed.tests[0].span.startLine, parsed.tests[0].bodySpan.startLine], [8, 13]);
});

test('the JSON reader keeps positions and rejects what JSON.parse rejects', () => {
  const value = parseJson('{ "a": [1, true, null, "x\\u0041"], "b": { } }');
  assert.deepEqual([value.type, value.entries.map((entry) => [entry.key, entry.keyStart, entry.value.type])], ['object', [['a', 2, 'array'], ['b', 35, 'object']]]);
  assert.equal(value.entries[0].value.items[3].value, 'xA');
  for (const bad of ['{', '{"a" 1}', '[1,]', '"open', '{"a":1} x', '"bad \\q"', '[1 2]', '{"a":1,}', '"line\nbreak"', 'nope']) assert.throws(() => parseJson(bad), /at offset/, bad);
  assert.throws(() => parseJson(`${'['.repeat(600)}${']'.repeat(600)}`), /nested too deep/);
});

test('collection and folder test scripts count for the requests below them; a check that never finishes there does not', async (t) => {
  const report = await review(t, {
    'a.postman_collection.json': collection([
      request('No own test', null),
      { name: 'Folder', item: [request('Inside', null)], event: [{ listen: 'test', script: { exec: ['pm.test("Is JSON", () => pm.response.to.be.json);'] } }] },
    ], { event: [{ listen: 'test', script: { exec: ['if (pm.info.requestName !== "x") {', '    pm.response.to.be.success;', '}'] } }] }),
    'b.postman_collection.json': collection([request('Unchecked', null)], { event: [{ listen: 'test', script: { exec: ['pm.test("Nothing", function () {});'] } }] }),
  });
  assert.deepEqual(findings(report), ['QCR-A001 b.postman_collection.json:8', 'QCR-A003 b.postman_collection.json:22']);
});

test('pm.test: an empty one or one that only logs never fails; a helper, a named function and an unknown function count', async () => {
  const kinds = async (...lines) => (await only(...lines)).assertions.map((a) => [a.complete, a.viaHelper]);
  assert.deepEqual(await kinds('pm.test("a", function () {});', 'pm.test("b", () => { console.log(pm.response.json()); });'), [[false, null], [false, null]]);
  assert.deepEqual(await kinds('function ok() { pm.response.to.be.ok; }', 'pm.test("a", () => ok());', 'pm.test("b", ok);', 'pm.test("c", () => { shared(); });', 'pm.test("d", shared);'),
    [[true, 'ok'], [true, 'ok'], [true, 'shared'], [true, 'shared']]);
  assert.deepEqual(await kinds('function log() { console.log(1); }', 'pm.test("a", log);', 'pm.test("b", () => log());'), [[false, null], [false, null]]);
  // A helper that checks through another helper.
  assert.deepEqual(await kinds('const a = () => b();', 'const b = function () { pm.expect(1).to.be.above(0); };', 'pm.test("x", () => a());'), [[true, 'a']]);
  // assertionHelpers from the config.
  const configured = await normalizeText(postmanAdapter, 'c.postman_collection.json', collection([request('T', ['pm.test("x", () => { checkAll(); });'])]), { config: { assertionHelpers: ['checkAll'] } });
  assert.deepEqual(configured.tests[0].assertions.map((a) => a.viaHelper), ['checkAll']);
});

test('chai and response chains: kinds, status codes, negation, operands, unfinished chains and a stored chain', async () => {
  const facts = async (...lines) => (await only(...lines)).assertions.map((a) => [a.kind, a.complete, a.negated, a.statusCodes ?? null]);
  assert.deepEqual(await facts('pm.expect(pm.response.code).to.equal(201);', 'pm.expect(responseCode.code).to.be.oneOf([200, 204]);', 'pm.response.to.have.status(404);', 'pm.response.to.not.be.error;'),
    [['status', true, false, [201]], ['status', true, false, [200, 204]], ['status', true, false, [404]], ['status', true, true, [400]]]);
  assert.deepEqual(await facts('pm.expect(x);', 'pm.expect(x).to.not.be;', 'pm.response.to.have;', 'const e = pm.expect(x);', 'pm.response.to.have.status("Created");'),
    [['other', false, false, null], ['other', false, true, null], ['other', false, false, null], ['status', true, false, null]]);
  const header = (await only('pm.response.to.have.header("Content-Type", "application/json");')).assertions[0];
  assert.deepEqual([header.kind, header.actual.normalized, header.expected.literal.value], ['equality', 'pm.response', 'application/json']);
  // An expression compared inside pm.expect is read as that comparison.
  const compared = async (line) => (await only(line)).assertions.map((a) => [a.kind, a.negated, a.actual.normalized, a.expected.normalized, a.operator ?? null]);
  assert.deepEqual(await compared('pm.expect(json.total === json.total).to.be.true;'), [['equality', false, 'json.total', 'json.total', null]]);
  assert.deepEqual(await compared('pm.expect(a !== 3).to.be.false;'), [['equality', false, 'a', '3', null]]);
  assert.deepEqual(await compared('pm.expect(a < b).to.not.be.ok;'), [['comparison', true, 'a', 'b', '<']]);
  const comparison = (await only('pm.expect(pm.response.responseTime).to.be.below(500);')).assertions[0];
  assert.deepEqual([comparison.kind, comparison.operator, comparison.expected.literal.value], ['comparison', '<', '500']);
});

test('legacy tests[]: operators give the kind, a status read gives codes, any other value is a truth check', async () => {
  const facts = async (...lines) => (await only(...lines)).assertions.map((a) => [a.kind, a.negated, a.operator ?? null, a.statusCodes ?? null, a.actual.kind]);
  assert.deepEqual(await facts('tests["a"] = responseCode.code === 200;', 'tests["b"] = data.state !== "x";', 'tests["c"] = responseTime <= 300;', 'tests["d"] = true;', "tests['e'] = responseBody.has('id');"), [
    ['status', false, null, [200], 'member'], ['equality', true, null, null, 'member'], ['comparison', false, '<=', null, 'identifier'], ['truthiness', false, null, null, 'literal'], ['truthiness', false, null, null, 'call'],
  ]);
});

test('guards, callbacks, reachability, throws and try blocks', async () => {
  const guards = async (...lines) => (await only(...lines)).assertions.map((a) => [a.kind, a.guarded, a.reachable]);
  assert.deepEqual(await guards('if (pm.response.code === 200) { pm.expect(1).to.eql(1); }', 'items.forEach((i) => pm.expect(i).to.be.ok);', 'x ? pm.expect(a).to.be.ok : null;', 'ok && pm.response.to.be.ok;'),
    [['equality', true, true], ['truthiness', true, true], ['truthiness', true, true], ['status', true, true]]);
  assert.deepEqual(await guards('if (!ok) { throw new Error("x"); }', 'pm.sendRequest(url, (err, res) => { throw err; });'), [['fail-call', false, true]]);
  assert.deepEqual(await guards('return;', 'pm.test("late", () => { pm.response.to.be.ok; });'), [['status', false, false]]);
  assert.deepEqual(await guards('setTimeout(() => { pm.test("a", () => pm.response.to.be.ok); }, 10);'), [['status', true, true]]);
  // A pm.test with a done parameter waits for done(): a callback that calls it always runs, one that does not may never run.
  assert.deepEqual(await guards('pm.test("a", function (done) {', '    setTimeout(() => { pm.response.to.be.ok; done(); }, 10);', '    other(() => pm.response.to.be.ok);', '});'),
    [['status', false, true], ['status', true, true]]);
  const tries = async (...lines) => (await only(...lines)).tryBlocks.map((b) => [b.assertionsInside, b.catchesAssertionFailures, b.handlerRethrows, b.handlerFails, b.handlerAsserts]);
  assert.deepEqual(await tries('try { pm.response.to.be.ok; } catch (e) { console.log(e); }', 'try { pm.response.to.be.ok; } catch (e) { throw e; }', 'try { x(); } catch (e) { pm.expect.fail(e.message); }', 'try { a(); } catch { pm.response.to.be.ok; }', 'try { a(); } finally { b(); }'),
    [[1, true, false, false, false], [1, true, true, false, false], [0, true, false, true, false], [0, true, false, false, true]]);
});

test('waits: setTimeout and busy loops on the clock; a loop that does work and a date that is only read are not waits', async () => {
  const waits = async (...lines) => (await model(collection([request('T', ['pm.response.to.be.ok;'], { pre: lines })]))).tests[0].waits.map((w) => [w.kind, w.ms]);
  assert.deepEqual(await waits('setTimeout(function () {}, 2500);', 'const t0 = Date.now();', 'while (Date.now() - t0 < 3000) {}', 'do {} while (new Date() < deadline);', 'setTimeout(done, delay);'),
    [['fixed-sleep', 2500], ['fixed-sleep', 3000], ['fixed-sleep', null], ['fixed-sleep', null]]);
  assert.deepEqual(await waits('while (Date.now() < until) { poll(); }', 'pm.environment.set("at", new Date().toISOString());', 'for (let i = 0; i < 3; i++) {}'), []);
});

test('skips: skipRequest in the request, a folder or the collection; pm.test.skip; setNextRequest is not a skip; disabled events are not read', async () => {
  const parsed = await model(collection([
    request('Skipped', ['pm.response.to.be.ok;'], { pre: ['pm.execution.skipRequest();'] }),
    request('Maybe', ['pm.response.to.be.ok;'], { pre: ['if (env === "prod") pm.execution.skipRequest();'] }),
    request('Later', ['pm.test.skip("x", () => pm.response.to.be.ok);']),
    request('Some later', ['pm.test.skip("x", () => pm.response.to.be.ok);', 'pm.response.to.be.ok;']),
    request('Stops the run', ['pm.response.to.be.ok;', 'postman.setNextRequest(null);', 'pm.execution.setNextRequest(null);']),
    { ...request('Off', ['pm.response.to.be.ok;']), event: [{ listen: 'test', disabled: true, script: { exec: ['pm.response.to.be.ok;'] } }] },
    { name: 'Folder', item: [request('In it', ['pm.response.to.be.ok;'])], event: [{ listen: 'prerequest', script: { exec: ['pm.execution.skipRequest();'] } }] },
  ]));
  assert.deepEqual(parsed.tests.map((test) => [test.title, test.modifiers, test.skip && [test.skip.unconditional, test.skip.conditional], test.assertions.length]), [
    ['Skipped', ['skip'], [true, false], 1], ['Maybe', [], [false, true], 1], ['Later', ['skip'], [true, false], 0], ['Some later', [], null, 1],
    ['Stops the run', [], null, 1], ['Off', [], null, 0], ['In it', [], [false, true], 1],
  ]);
  assert.deepEqual(parsed.suites[0].modifiers, ['skip']);
  const all = await model(collection([request('A', ['pm.response.to.be.ok;'])], { event: [{ listen: 'prerequest', script: { exec: ['pm.execution.skipRequest();'] } }] }));
  assert.deepEqual(all.tests[0].modifiers, ['skip']);
});

test('requests: titles with folders, duplicates by request and scripts, a URL string, the step, and v2.0 and API-wrapped collections', async () => {
  const same = ['pm.test("200", () => pm.response.to.have.status(200));', 'pm.expect(pm.response.json().id).to.eql(1);'];
  const parsed = await model(collection([
    { name: 'Products', item: [{ name: 'Nested', item: [request('List', same)] }, request('List', same, { url: { raw: 'https://api.example.test/y', host: ['api'], path: ['y'] } })] },
    request('Copy', same), request('No script', null), request('Empty script', []),
    { name: 'As string', request: 'https://api.example.test/ping', response: [] },
  ]));
  assert.deepEqual(parsed.tests.map((test) => test.fullTitle), ['Products > Nested > List', 'Products > List', 'Copy', 'No script', 'Empty script', 'As string']);
  assert.deepEqual(parsed.suites.map((suite) => [suite.title, suite.testIds.length, suite.suites.map((inner) => inner.title)]), [['Products', 1, ['Nested']]]);
  const [nested, other, copy, none, empty, plain] = parsed.tests;
  assert.equal(nested.bodyHash, copy.bodyHash);
  assert.notEqual(nested.bodyHash, other.bodyHash);
  assert.deepEqual([none.bodyHash, empty.bodyHash, none.statementCount, nested.statementCount], [null, null, 1, 3]);
  assert.deepEqual([other.steps[0].text, plain.steps[0].text, nested.kind], ['GET https://api.example.test/y', 'GET https://api.example.test/ping', 'request']);
  const wrapped = await model(JSON.stringify({ collection: { info: { name: 'W', schema: SCHEMA.replace('2.1.0', '2.0.0') }, item: [request('A', null)] } }), 'postman/w.json');
  assert.deepEqual(wrapped.tests.map((test) => test.title), ['A']);
});

test('an empty file, a JSON syntax error, CRLF, a BOM, non-ASCII titles, a v1 collection and a script the grammar cannot read', async (t) => {
  assert.deepEqual([(await model('')).parseStatus, (await model('')).role, (await model('')).tests], ['ok', 'support', []]);
  const broken = await model('{ "info": { "schema": "x" ');
  assert.deepEqual([broken.parseStatus, broken.capabilities, broken.tests], ['failed', [], []]);
  const crlf = collection([request('Créer une commande', ['pm.response.to.be.ok;'])]).replace(/\n/g, '\r\n');
  const report = await review(t, {
    'crlf.postman_collection.json': crlf,
    'bom.postman_collection.json': `\uFEFF${collection([request('注文を作成する', null)])}`,
    'broken.postman_collection.json': '{ "item": [',
    'v1.postman_collection.json': JSON.stringify({ name: 'Old', order: ['a'], requests: [{ id: 'a', name: 'A', tests: 'tests["ok"] = true;' }] }),
    'script.postman_collection.json': collection([request('Broken script', ['pm.test("a", () => {', '    pm.response.to.be.ok', '}))) ((( ]]]'])]),
  });
  assert.deepEqual(findings(report), ['QCR-A001 bom.postman_collection.json:8', 'QCR-X001 broken.postman_collection.json:1', 'QCR-X001 v1.postman_collection.json:1']);
  assert.deepEqual(report.files.map((file) => [file.file, file.parseStatus, file.tests.map((test) => test.title)]), [
    ['bom.postman_collection.json', 'ok', ['注文を作成する']], ['broken.postman_collection.json', 'failed', []], ['crlf.postman_collection.json', 'ok', ['Créer une commande']],
    ['script.postman_collection.json', 'partial', ['Broken script']], ['v1.postman_collection.json', 'ok', []],
  ]);
});

test('suppression is config-only: a config entry by file and request title works, a comment in a script does not', async (t) => {
  const files = { 'a.postman_collection.json': collection([request('Fixed', ['// qa-core-review-disable-next-line QCR-A002 -- seeded data', 'pm.expect(true).to.be.true;']), request('Unchecked', null)]) };
  assert.deepEqual(findings(await review(t, files)), ['QCR-A001 a.postman_collection.json:29', 'QCR-A002 a.postman_collection.json:15']);
  const suppressed = await review(t, files, { suppressions: [{ file: '*.postman_collection.json', rules: ['QCR-A002'], test: 'Fixed', reason: 'seeded data' }, { file: 'a.postman_collection.json', rules: ['QCR-A001'], reason: 'health check' }] });
  assert.deepEqual(findings(suppressed), []);
  assert.deepEqual((await model(files['a.postman_collection.json'])).suppressions, []);
});

test('the post-edit hook reviews a 1,000-line collection in under 2 seconds from a cold start', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-postman-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const items = Array.from({ length: 46 }, (_, i) => request(`Get product ${i}`, ['pm.test("Status code is 200", function () {', '    pm.response.to.have.status(200);', '});', `pm.expect(pm.response.json().id).to.eql(${i});`]));
  items.push(request('No check', null));
  const text = collection(items);
  assert.ok(text.split('\n').length >= 1000, String(text.split('\n').length));
  const file = path.join(dir, 'collections', 'long.postman_collection.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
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
  t.diagnostic(`postman: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${text.split('\n').length} lines)`);
  assert.ok(Math.min(...runs) < 2000);
  // A JSON file that is not a collection is not a test file: the hook says nothing.
  const other = path.join(dir, 'collections', 'settings.json');
  fs.writeFileSync(other, '{ "a": 1 }\n');
  const quiet = spawnSync(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), 'hook', 'claude-post-edit'], { cwd: dir, input: input.replace(JSON.stringify(file).slice(1, -1), JSON.stringify(other).slice(1, -1)), encoding: 'utf8', windowsHide: true, shell: false, env });
  assert.deepEqual([quiet.status, quiet.stderr], [0, '']);
});

test('messages and fixes are worded for Postman, with pm.* examples', async (t) => {
  const report = await review(t, {
    'a.postman_collection.json': collection([
      request('Empty', ['pm.test("a", function () {});']), request('Fixed', ['pm.expect(true).to.be.true;']), request('None', null),
      request('Caught', ['try { pm.response.to.be.ok; } catch (e) {}']), request('Sleeps', ['pm.response.to.be.ok;'], { pre: ['setTimeout(() => {}, 1000);'] }),
    ]),
  });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.equal(byRule['QCR-A003'].message, 'This assertion is never finished: the chain ends before a check, or the pm.test has no check in it, so nothing is checked.');
  for (const id of ['QCR-A001', 'QCR-A002', 'QCR-A003', 'QCR-E001', 'QCR-W001']) assert.match(byRule[id].goodExample, /pm\.(test|expect|response)/, id);
  assert.match(byRule['QCR-A001'].fix, /pm\.test/);
  assert.equal(byRule['QCR-E001'].message, 'This catch block catches the assertion failure and hides it.');
});
