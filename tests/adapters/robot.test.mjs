// The Robot Framework adapter (SPEC.md Section 9.4): golden model, vocabulary, capabilities,
// rule fixtures live in tests/rules.test.mjs, detection and robustness.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { robotAdapter } from '../../dist/adapters/robot/adapter.js';
import { ASSERTION_KEYWORDS, BROWSER_KEYWORDS, BROWSER_RELEASE_KEYWORDS, FILE_HOOKS, LOCATOR_PREFIXES, SKIP_KEYWORDS, SKIP_TAGS, SLEEP_KEYWORDS } from '../../dist/adapters/robot/vocab.js';
import { builtinAdapters, discover, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const root = fixtureRoot('adapters', 'robot', 'robot');
const vocab = [...ASSERTION_KEYWORDS, ...SLEEP_KEYWORDS, ...BROWSER_KEYWORDS, ...BROWSER_RELEASE_KEYWORDS, ...SKIP_TAGS, ...SKIP_KEYWORDS, ...FILE_HOOKS, ...LOCATOR_PREFIXES];

test('the robot adapter is registered before the generic adapter and claims .robot files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.ok(builtinAdapters.some((adapter) => adapter.id === 'robot'));
  assert.equal(builtinAdapters.filter((adapter) => adapter.extensions.includes('.robot')).map((adapter) => adapter.id).join(','), 'robot');
});

test('checkout.robot matches its golden model, the schema, and fills every capability', async () => {
  const results = await normalizeProject(robotAdapter, root);
  assert.deepEqual(results.map((entry) => entry.file), ['tests/checkout.robot']);
  const { model } = results[0];
  assert.deepEqual(schemaErrors('model.schema.json', model), []);
  expectGolden(model, path.join(root, 'tests/checkout.robot.model.json'));
  assert.deepEqual([model.language, model.adapter, model.tier, model.runner, model.parseStatus, model.role], ['robot', 'robot', 2, 'robot', 'ok', 'test']);
  for (const capability of robotAdapter.capabilities) assert.ok(capabilityFilled(capability, model), capability);
});

test('every vocabulary entry appears in the golden fixture', () => {
  const text = fs.readFileSync(path.join(root, 'tests', 'checkout.robot'), 'utf8');
  for (const entry of vocab) assert.ok(text.includes(entry), entry);
});

test('a robot project is detected from its test file and its requirements', () => {
  const found = discover(path.join(repoRoot, 'fixtures', 'projects', 'robot-shop'), resolveConfig({}).config, { git: false });
  assert.deepEqual(found.files.map((file) => [file.path, file.adapterId, file.language]), [['tests/checkout.robot', 'robot', 'robot']]);
  assert.ok(found.projects.some((project) => project.adapterId === 'robot' && project.frameworks.includes('robot')));
});

test('an empty file, a broken section, CRLF, a BOM and a non-ASCII title are read', async () => {
  const empty = await normalizeText(robotAdapter, 'tests/empty.robot', '');
  assert.deepEqual([empty.parseStatus, empty.tests], ['ok', []]);
  const broken = await normalizeText(robotAdapter, 'tests/broken.robot', '*** Test Cases\nUser\n    Log    x\n');
  assert.equal(broken.parseStatus, 'failed');
  assert.deepEqual(broken.tests, []);
  const crlf = await normalizeText(robotAdapter, 'tests/crlf.robot', '*** Test Cases ***\r\nAdds an item\r\n    Should Be Equal    ${total}    1\r\n');
  assert.equal(crlf.tests[0].title, 'Adds an item');
  const bom = await normalizeText(robotAdapter, 'tests/bom.robot', '\uFEFF*** Test Cases ***\nAdds an item\n    Should Be Equal    ${total}    1\n');
  assert.equal(bom.tests[0].assertions.length, 1);
  const title = await normalizeText(robotAdapter, 'tests/unicode.robot', '*** Test Cases ***\nutilisateur peut vérifier le total\n    Should Be Equal    ${total}    1\n');
  assert.equal(title.tests[0].title, 'utilisateur peut vérifier le total');
});

test('a keyword in a .resource file counts as a check for the test that calls it', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-robot-resource-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'resources'));
  fs.mkdirSync(path.join(dir, 'tests'));
  fs.writeFileSync(path.join(dir, 'resources', 'shop.resource'), [
    '*** Keywords ***',
    'Open The Shop',
    '    Go To    https://www.saucedemo.com',
    '    Title Should Be    Swag Labs',
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'tests', 'checkout.robot'), [
    '*** Settings ***',
    'Resource    ../resources/shop.resource',
    '',
    '*** Test Cases ***',
    'User reaches the shop',
    '    Open The Shop',
    '',
  ].join('\n'));
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  const errors = report.findings.filter((finding) => finding.ruleId === 'QCR-A001' && finding.location.file === 'tests/checkout.robot');
  assert.deepEqual(errors, []);
});

test('a 1,000 line file is normalized well under the post-edit budget', async () => {
  const lines = ['*** Test Cases ***'];
  for (let i = 0; i < 330; i += 1) lines.push(`Adds item ${i}`, '    Should Be Equal    ${total}    1', '');
  const started = Date.now();
  const model = await normalizeText(robotAdapter, 'tests/long.robot', lines.join('\n'));
  assert.ok(Date.now() - started < 2000);
  assert.ok(model.tests.length > 300);
});
