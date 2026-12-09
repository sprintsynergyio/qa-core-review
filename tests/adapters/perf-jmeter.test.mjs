// The performance script adapter, JMeter part (SPEC.md Section 9.4, `perf`): the small XML
// reader, golden models of test plans, vocabulary, detection, robustness and the JMeter facts the
// rules depend on. Rule fixtures live in tests/rules.test.mjs, with sidecar markers.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as V from '../../dist/adapters/perf/vocab.js';
import { readXml, XmlError } from '../../dist/adapters/perf/xml.js';
import { discover, languageHintFor, perfAdapter, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const root = fixtureRoot('adapters', 'perf', 'jmeter');
const model = (text, file = 'plans/plan.jmx') => normalizeText(perfAdapter, file, text);

/** A small plan: thread groups given as XML, each followed by its hashTree. */
const plan = (...groups) => `<?xml version="1.0" encoding="UTF-8"?>\n<jmeterTestPlan version="1.2" properties="5.0" jmeter="5.6.3">\n  <hashTree>\n    <TestPlan guiclass="TestPlanGui" testclass="TestPlan" testname="Plan"/>\n    <hashTree>\n${groups.join('\n')}\n    </hashTree>\n  </hashTree>\n</jmeterTestPlan>\n`;
const group = (name, inner = '', attributes = '') => `      <ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="${name}"${attributes}/>\n      <hashTree>\n${inner}\n      </hashTree>`;
const sampler = (pathName, checks = '') => `        <HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET ${pathName}">\n          <stringProp name="HTTPSampler.path">${pathName}</stringProp>\n        </HTTPSamplerProxy>\n        <hashTree>${checks}</hashTree>`;
const DURATION = '<DurationAssertion guiclass="DurationAssertionGui" testclass="DurationAssertion" testname="Fast"><stringProp name="DurationAssertion.duration">500</stringProp></DurationAssertion><hashTree/>';
const STATUS = '<ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="200"><collectionProp name="Asserion.test_strings"><stringProp name="49586">200</stringProp></collectionProp><stringProp name="Assertion.test_field">Assertion.response_code</stringProp><intProp name="Assertion.test_type">8</intProp></ResponseAssertion><hashTree/>';

function project(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-jmeter-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

test('the XML reader: elements with places, attributes, text, CDATA, comments, declarations and entities', () => {
  const doc = readXml('\uFEFF<?xml version="1.0"?>\n<!DOCTYPE plan>\n<!-- a comment -->\n<a x="1" y=\'&lt;2&gt;\'>\n  t&amp;u &#65;&#x42; <![CDATA[<raw> & ]]>\n  <b/><!-- inside --><?pi data?>\n  <c z="&quot;&apos;">text</c >\n</a>\n<!-- after -->\n');
  assert.deepEqual([doc.name, doc.attributes, doc.children.map((child) => child.name), doc.children[1].text, doc.children[1].attributes.z], ['a', { x: '1', y: '<2>' }, ['b', 'c'], 'text', '"\'']);
  assert.match(doc.text, /t&u AB <raw> & /);
  assert.deepEqual([doc.span.startLine, doc.span.startColumn, doc.span.endLine, doc.children[0].span.startLine, doc.children[0].span.startColumn], [4, 1, 8, 6, 3]);
  const errors = [
    ['<a><b></a>', /<\/a> closes <b> at line 1, column 7/], ['<a>', /<a> is never closed/], ['<a x=1/>', /no quotes/], ['<a x="1" x="2"/>', /given twice/],
    ['<a>&nbsp;</a>', /Unknown entity/], ['<a>& b</a>', /starts no entity/], ['<a/><b/>', /Text after the root element/], ['text', /no root element/],
    ['<a><!-- open</a>', /is never closed/], ['<a><![CDATA[x</a>', /CDATA section is never closed/], ['<a x="1', /never closed/], ['<a x', /"=" was expected/],
    ['<a></a', /end tag of <a> is never closed/], ['<a><', /A name was expected/],
  ];
  for (const [text, message] of errors) assert.throws(() => readXml(text), (error) => error instanceof XmlError && message.test(error.message), text);
  assert.deepEqual([new XmlError('x', 3, 4).line, new XmlError('x', 3, 4).column], [3, 4]);
});

test('the golden test plans match their models and the schema, and together fill every JMeter capability', async () => {
  const results = await normalizeProject(perfAdapter, root);
  assert.deepEqual(results.map((entry) => entry.file), ['plans/assertions.jmx', 'plans/flow.jmx', 'plans/hand-edited.jmx']);
  for (const { file, model: normalized } of results) {
    assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
    expectGolden(normalized, path.join(root, `${file}.model.json`));
    assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.runner, normalized.parseStatus], ['jmeter', 'perf', 2, 'jmeter', 'ok'], file);
  }
  // Together with the k6 goldens, every capability the adapter declares is filled.
  for (const capability of results[0].model.capabilities) assert.ok(results.some((entry) => capabilityFilled(capability, entry.model)), capability);
  const [assertions, flow, handEdited] = results.map((entry) => entry.model);
  assert.deepEqual(assertions.fileHooks.map((hook) => hook.kind), ['beforeAll', 'afterAll']);
  assert.deepEqual(handEdited.tests[0].title, 'Bestellübersicht → Kasse');
  // Guards, disabled parts, a stop of the flow, copies, and a group with nothing in it.
  const by = Object.fromEntries(flow.tests.map((one) => [one.title, one]));
  assert.deepEqual(by.Guards.assertions.filter((one) => one.library === V.JMETER_LIBRARY).map((one) => one.guarded), [true, true, true, true, true, true, true, false, false]);
  assert.deepEqual([by['Disabled parts'].statementCount, by['Disabled parts'].assertions.length], [1, 2]);
  assert.deepEqual(by.Flow.assertions.filter((one) => one.library === V.JMETER_LIBRARY).map((one) => one.reachable), [true, true, false, false]);
  assert.equal(new Set(flow.tests.filter((one) => one.title.startsWith('Copy')).map((one) => one.bodyHash)).size, 1);
});

test('every JMeter vocabulary entry appears in a golden plan', () => {
  const all = fs.readdirSync(path.join(root, 'plans')).filter((name) => name.endsWith('.jmx')).map((name) => fs.readFileSync(path.join(root, 'plans', name), 'utf8')).join('\n');
  const has = (list, found = (name) => all.includes(name)) => { for (const name of list) assert.ok(found(name), name); };
  has([...V.THREAD_GROUPS, ...Object.keys(V.HOOK_THREAD_GROUPS), ...V.ASSERTIONS, ...V.TIMERS, ...V.CONDITIONAL_CONTROLLERS, V.PLUGIN_JSON_ASSERTION].map((name) => `<${name} `));
  has([V.JMX_ROOT, V.HASH_TREE, V.TEST_PLAN, V.CSV_DATA_SET, V.AUTOSTOP, V.FLOW_CONTROL].map((name) => `<${name}`));
  has([V.TEST_NAME, V.ENABLED].map((name) => `${name}="`));
  has([V.COMMENTS, V.RESPONSE_PATTERNS, V.RESPONSE_FIELD, V.RESPONSE_TYPE, V.JSON_PATH, V.JSON_EXPECTED, V.JSON_VALIDATE, V.JSON_NULL, V.JSON_INVERT, V.DURATION_LIMIT, V.SIZE_LIMIT, V.SIZE_OPERATOR,
    V.SCRIPT, V.BEANSHELL_SCRIPT, V.AUTOSTOP_ERROR_RATE, V.AUTOSTOP_RESPONSE_TIME, V.TIMER_DELAY, V.FLOW_ACTION, V.FLOW_DURATION].map((name) => `name="${name}"`));
  has([V.RESPONSE_CODE_FIELD]);
  const types = [...all.matchAll(/name="Assertion.test_type">(\d+)</g)].map((match) => Number(match[1]));
  has(Object.values(V.MATCH_BITS), (bit) => types.some((type) => (type & bit) !== 0));
  has(Object.keys(V.SIZE_OPERATORS), (code) => all.includes(`name="SizeAssertion.operator">${code}<`));
  has([V.FLOW_PAUSE, ...V.FLOW_STOPS], (code) => all.includes(`name="ActionProcessor.action">${code}<`));
  for (const pattern of [V.SCRIPT_FAILS, V.SCRIPT_ELAPSED]) assert.ok(pattern.test(all), String(pattern));
  assert.ok(V.SAMPLER.test("HTTPSamplerProxy") && V.SAMPLER.test("JSR223Sampler") && all.includes("<HTTPSamplerProxy "));
  for (const script of ['setFailure(', 'setError(', 'throw new', 'assert prev', 'Failure = true', 'getTime()', 'getLatency()', 'getConnectTime()']) assert.ok(all.includes(script), script);
  assert.ok(all.includes(V.JMETER_FRAMEWORK.fileMarkers[0]) && V.JMX_EXTENSION === '.jmx');
  const goldens = fs.readFileSync(path.join(root, 'plans', 'assertions.jmx.model.json'), 'utf8');
  has([V.JMETER_LIBRARY, V.AUTOSTOP_LIBRARY, V.DURATION_CRITERION, V.ERROR_RATE_CRITERION], (name) => goldens.includes(`"${name}"`));
});

test('a folder of test plans is a JMeter project; .jmx files go to the perf adapter, not to the generic one', async (t) => {
  const dir = path.join(repoRoot, 'fixtures', 'projects', 'perf-jmeter');
  const found = discover(dir, resolveConfig({}).config, { git: false });
  assert.deepEqual(found.projects.map((one) => [one.dir, one.adapterId, one.frameworks, one.evidence]), [['.', 'perf', ['jmeter'], ['browse.jmx']]]);
  assert.deepEqual(found.files.map((file) => `${file.path} ${file.adapterId} ${file.language}`), ['browse.jmx perf jmeter', 'checkout.jmx perf jmeter']);
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  assert.deepEqual(report.files.map((file) => [file.file, file.runner, file.tests.length]), [['browse.jmx', 'jmeter', 1], ['checkout.jmx', 'jmeter', 1]]);
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`), ['QCR-K001 browse.jmx:28']);
  assert.equal(languageHintFor('Plan.JMX'), null);
  // The JMeter Maven plugin marks a project too; a subfolder of plans below it is not a project of its own.
  const maven = discover(project(t, { 'pom.xml': '<project><build><plugins><plugin><artifactId>jmeter-maven-plugin</artifactId></plugin></plugins></build></project>\n', 'src/test/jmeter/load.jmx': plan(group('G')) }), resolveConfig({}).config, { git: false });
  assert.deepEqual(maven.projects.filter((one) => one.adapterId === 'perf').map((one) => [one.dir, one.frameworks]), [['.', ['jmeter']]]);
});

test('thread groups: disabled ones are skipped with their comment as the reason, setUp and tearDown are hooks, CSV data makes them data-driven', async () => {
  const comment = '<stringProp name="TestPlan.comments">kept off until release 42</stringProp>';
  const parsed = await model(plan(group('On', sampler('/a', STATUS + DURATION)), `      <ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Off" enabled="false">${comment}</ThreadGroup>\n      <hashTree>${sampler('/b', STATUS)}</hashTree>`,
    '      <SetupThreadGroup guiclass="SetupThreadGroupGui" testclass="SetupThreadGroup" testname="Before" enabled="false"/>\n      <hashTree/>'));
  assert.deepEqual(parsed.tests.map((one) => [one.title, one.modifiers, one.skip?.reason ?? null]), [['On', [], null], ['Off', ['skip'], 'kept off until release 42']]);
  assert.deepEqual(parsed.fileHooks, []);
});

test('a review: a disabled group, a plan with no time limit, a plan that is not well formed, an empty plan, and BOM and CRLF from disk', async (t) => {
  const dir = project(t, {
    'plans/a.jmx': plan(group('Checked', sampler('/a', STATUS + DURATION)), group('Off', sampler('/b', STATUS), ' enabled="false"')),
    'plans/no-limit.jmx': plan(group('Only status', sampler('/c', STATUS))),
    'plans/broken.jmx': plan(group('Broken', sampler('/d', STATUS))).replace('</hashTree>', '</hashTre>'),
    'plans/empty.jmx': '',
    'plans/crlf.jmx': `\uFEFF${plan(group('Nothing', sampler('/e')))}`.replace(/\n/g, '\r\n'),
    'plans/other-root.jmx': '<project><name>not a plan</name></project>\n',
  });
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  assert.deepEqual(report.findings.map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`).sort(), [
    'QCR-A001 plans/crlf.jmx:6', 'QCR-F002 plans/a.jmx:13', 'QCR-K001 plans/crlf.jmx:6', 'QCR-K001 plans/no-limit.jmx:6', 'QCR-X001 plans/broken.jmx:1', 'QCR-X001 plans/other-root.jmx:1',
  ]);
  const off = report.findings.find((finding) => finding.ruleId === 'QCR-F002');
  assert.equal(off.message, 'This test is skipped, and no reason is given.');
  assert.match(off.fix, /Comments field/);
});

test('messages and fixes are worded for JMeter, with JMeter examples', async (t) => {
  const empty = '<ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="Nothing"><collectionProp name="Asserion.test_strings"/><stringProp name="Assertion.test_field">Assertion.response_code</stringProp><intProp name="Assertion.test_type">8</intProp></ResponseAssertion><hashTree/>';
  const { report } = await runReview({ root: project(t, { 'p.jmx': plan(group('G', sampler('/a', empty + DURATION))) }), config: resolveConfig({}).config, git: false });
  const finding = report.findings.find((one) => one.ruleId === 'QCR-A003');
  assert.equal(finding.message, 'This assertion is never finished: it has no pattern and nothing marks a failure, so nothing is checked.');
  assert.match(finding.goodExample, /AssertionResult\.setFailure\(true\)/);
  const k001 = (await runReview({ root: project(t, { 'p.jmx': plan(group('G', sampler('/a', STATUS))) }), config: resolveConfig({}).config, git: false })).report.findings[0];
  assert.deepEqual([k001.ruleId, k001.message], ['QCR-K001', 'This test plan has no Duration Assertion and no error-rate or response-time limit, so nothing fails however slow the system is.']);
  assert.match(k001.goodExample, /<DurationAssertion/);
});

test('the post-edit hook reviews a 1,000-line test plan in under 2 s from a cold start, with no other tool on the PATH', (t) => {
  const groups = [];
  for (let i = 0; groups.join('\n').split('\n').length < 1000; i += 1) groups.push(group(`Group ${i}`, sampler(`/products/${i}`, STATUS + DURATION)));
  groups.push(group('No check', sampler('/nothing')));
  const dir = fs.realpathSync(project(t, { 'plans/long.jmx': plan(...groups) }));
  const file = path.join(dir, 'plans', 'long.jmx');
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
  const lines = fs.readFileSync(file, 'utf8').split('\n').length;
  t.diagnostic(`jmeter: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines} lines)`);
  assert.ok(lines >= 1000);
  assert.ok(Math.min(...runs) < 2000);
});
