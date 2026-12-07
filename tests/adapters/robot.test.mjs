// The Robot Framework adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities,
// the Robot syntax the line parser must read, detection and robustness. Rule fixtures live in
// tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { robotAdapter } from '../../dist/adapters/robot/adapter.js';
import { keyOf, suiteName } from '../../dist/adapters/robot/normalize.js';
import * as V from '../../dist/adapters/robot/vocab.js';
import { builtinAdapters, discover, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const root = fixtureRoot('adapters', 'robot', 'robot');
const model = (text, file = 'tests/x.robot') => normalizeText(robotAdapter, file, text);
const suite = (...lines) => `*** Test Cases ***\n${lines.join('\n')}\n`;

/** Writes a small project, reviews it, and returns its findings as `rule file:line`. */
async function review(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-robot-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  return report.findings.filter((finding) => finding.severity !== 'info').map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`).sort();
}

test('the robot adapter is registered before the generic adapter and claims .robot files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.equal(builtinAdapters.filter((adapter) => adapter.extensions.includes('.robot')).map((adapter) => adapter.id).join(','), 'robot');
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const results = await normalizeProject(robotAdapter, root);
  assert.deepEqual(results.map((entry) => entry.file), ['tests/browser_api.robot', 'tests/checkout.robot', 'tests/data_tasks.robot', 'tests/tasks.robot']);
  for (const { file, model: normalized } of results) {
    assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
    expectGolden(normalized, path.join(root, `${file}.model.json`));
    assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.runner, normalized.parseStatus], ['robot', 'robot', 2, 'robot', 'ok']);
  }
  for (const capability of robotAdapter.capabilities) assert.ok(results.some((entry) => capabilityFilled(capability, entry.model)), capability);
});

test('every vocabulary entry appears in a golden fixture as a cell of its own', () => {
  const texts = ['resources/pages.resource', 'tests/browser_api.robot', 'tests/checkout.robot', 'tests/data_tasks.robot', 'tests/tasks.robot'].map((file) => fs.readFileSync(path.join(root, file), 'utf8'));
  const cells = texts.flatMap((text) => text.split('\n')).flatMap((line) => line.split(/\t| {2,}/).map((cell) => cell.trim())).filter(Boolean);
  const headers = cells.filter((cell) => cell.startsWith('*')).map((cell) => cell.replace(/\*/g, '').trim().toLowerCase());
  const has = (entry, found) => assert.ok(cells.some(found), entry);
  const names = [...Object.keys(V.ASSERTION_KEYWORDS), ...Object.keys(V.WRAPPERS), V.CONDITIONAL_RUN, V.RUN_MANY, ...V.SLEEP_KEYWORDS, ...V.BROWSER_KEYWORDS,
    ...V.BROWSER_RELEASE_KEYWORDS, ...V.SKIP_KEYWORDS, ...V.CONDITIONAL_SKIP_KEYWORDS, ...V.STOP_KEYWORDS, ...V.FILE_HOOKS, ...V.FILE_TAG_SETTINGS, ...V.DEFAULT_TAG_SETTINGS];
  for (const name of names) has(name, (cell) => keyOf(cell) === keyOf(name));
  for (const name of Object.keys(V.SECTIONS)) assert.ok(headers.includes(name.toLowerCase()), name);
  for (const prefix of V.BDD_PREFIXES) has(prefix, (cell) => cell.startsWith(`${prefix} `));
  for (const operator of Object.keys(V.ASSERTION_OPERATORS)) has(operator, (cell) => cell.toLowerCase() === operator);
  for (const prefix of [...V.LOCATOR_PREFIXES, V.EXPECTED_STATUS_ARG, `${V.GETTER_PREFIX} `]) has(prefix, (cell) => cell.toLowerCase().startsWith(prefix.toLowerCase()));
  for (const value of V.NO_STATUS_CHECK) has(value, (cell) => cell === `${V.EXPECTED_STATUS_ARG}${value}`);
  for (const tag of V.SKIP_TAGS) has(tag, (cell) => cell === tag);
  for (const library of Object.keys(V.LIBRARIES)) has(library, (cell) => cell === library);
  for (const unit of Object.keys(V.TIME_UNITS)) has(unit, (cell) => new RegExp(`\\d\\s*${unit}(\\s|$)`).test(cell) && /^\d/.test(cell));
});

test('a robot project is detected once, with its libraries, and .resource files are not test files', async (t) => {
  const found = discover(path.join(repoRoot, 'fixtures', 'projects', 'robot-shop'), resolveConfig({}).config, { git: false });
  assert.deepEqual(found.files.map((file) => [file.path, file.adapterId]), [['tests/checkout.robot', 'robot']]);
  assert.deepEqual(found.projects.map((project) => [project.dir, project.adapterId, project.frameworks]), [['.', 'robot', ['robot', 'selenium']]]);
  const checkout = await model('*** Settings ***\nLibrary    SeleniumLibrary\nLibrary    Browser\nLibrary    Collections\n');
  assert.deepEqual(checkout.libraries, ['selenium', 'playwright']);
  assert.equal(robotAdapter.classifyFile({ path: 'resources/shop.resource', text: suite('A', '    Log    x') }), 'support');
  assert.equal(robotAdapter.classifyFile({ path: 'tests/a.robot', text: '*** Test Case\nA\n    Log    x\n' }), 'test');
  assert.deepEqual(await review(t, { 'requirements.txt': 'robotframework==7.1\n', 'tests/a.robot': suite('A', '    Log    x') }), ['QCR-A001 tests/a.robot:2']);
});

test('section headers: singular, plural, no closing asterisks, column names; an unknown name is a parse error', async () => {
  for (const header of ['*** Test Case ***', '*** Test Cases', '***Test Cases***', '* Tasks', '*** Test Cases ***    USER    PASSWORD', '| *** Test Cases *** |']) {
    const parsed = await model(`${header}\nA\n    Should Be Equal    \${a}    1\n`);
    assert.deepEqual([parsed.parseStatus, parsed.tests.length], ['ok', 1], header);
  }
  const broken = await model('*** Tset Cases ***\nA\n    Should Be Equal    ${a}    1\n');
  assert.deepEqual([broken.parseStatus, broken.tests, broken.capabilities], ['failed', [], []]);
  assert.equal((await model('*** Keywords\nK\n    Log    x\n*** Test Cases\nA\n    K\n')).tests.length, 1);
});

test('an empty file, CRLF, a BOM, a non-ASCII title and the pipe format are read', async () => {
  assert.deepEqual([(await model('')).parseStatus, (await model('')).tests], ['ok', []]);
  assert.equal((await model('*** Test Cases ***\r\nAdds an item\r\n    Should Be Equal    ${total}    1\r\n')).tests[0].title, 'Adds an item');
  assert.equal((await model('\uFEFF*** Test Cases ***\nAdds an item\n    Should Be Equal    ${total}    1\n')).tests[0].assertions.length, 1);
  assert.equal((await model(suite('utilisateur peut vérifier le total', '    Should Be Equal    ${total}    1'))).tests[0].title, 'utilisateur peut vérifier le total');
  const pipes = await model('| *** Test Cases *** |\n| Adds an item |\n| | Should Be Equal | ${total} | 1 |\n');
  assert.equal(pipes.tests[0].assertions[0].complete, true);
});

test('continuation rows join the row above, also after a comment, and keep its line', async () => {
  const parsed = await model(suite(
    'Checks the message',
    '    Should Be Equal    ${message}',
    '    # the text is long',
    '    ...    Epic sadface: Username is required',
    'Skipped by a continued tag',
    '    [Tags]    smoke',
    '    ...    robot:skip',
    '    Log    x',
  ));
  assert.deepEqual([parsed.tests[0].assertions[0].complete, parsed.tests[0].assertions[0].span.startLine, parsed.tests[0].span.endLine], [true, 3, 5]);
  assert.equal(parsed.tests[1].skip.unconditional, true);
  const hooks = await model('*** Settings ***\nSuite Teardown    Run Keywords    Delete All Sessions\n...    AND    Close All Browsers\n');
  assert.deepEqual(hooks.fileHooks[0].releases, ['driver']);
});

test('checks: Should keywords by any spelling, Browser operators, expected_status, wrappers, and what is not a check', async () => {
  const kinds = async (...steps) => (await model(suite('T', ...steps.map((step) => `    ${step}`)))).tests[0].assertions.map((a) => [a.kind, a.complete, a.guarded]);
  assert.deepEqual(await kinds('BuiltIn.Should Be Equal As Strings    ${a}    1', 'should_be_equal    ${a}    1', 'Then Should Be Equal    ${a}    1'), Array(3).fill(['equality', true, false]));
  assert.deepEqual(await kinds('Dictionary Should Contain Value    ${d}    x', 'Some Library Check Should Pass'), [['contains', true, false], ['other', true, false]]);
  assert.deepEqual(await kinds('Get Title    ==    Swag Labs', 'Get Element Count    css=.item    >=    0', 'Get Text    css=.title    =='), [['equality', true, false], ['comparison', true, false], ['equality', false, false]]);
  const count = (await model(suite('T', '    Get Element Count    css=.item    >=    0'))).tests[0].assertions[0];
  assert.deepEqual([count.operator, count.actual.isCount, count.expected.literal.value], ['>=', true, '0']);
  assert.deepEqual(await kinds('Get Text    css=.title', 'Get Title    then    value.upper()', 'GET On Session    api    /a', 'GET On Session    api    /a    expected_status=any'), []);
  const status = (await model(suite('T', '    ${r}=    GET On Session    api    /a    expected_status=404'))).tests[0].assertions[0];
  assert.deepEqual([status.kind, status.statusCodes], ['status', [404]]);
  assert.deepEqual(await kinds('Should Be Equal As Integers    ${a}', 'Element Should Contain    css=.x', 'Length Should Be    ${list}'), [['equality', false, false], ['ui-state', false, false], ['equality', false, false]]);
  assert.deepEqual(await kinds('Wait Until Keyword Succeeds    3x    1s    Status Should Be    200    ${r}', 'Run Keyword If    ${x}    Should Be True    ${y}', 'Run Keyword And Expect Error    *    Login'), [['status', true, false], ['truthiness', true, true], ['throws', true, false]]);
  assert.deepEqual(await kinds('${title}    Get Title', 'Should Be Equal    ${title}    Swag Labs'), [['equality', true, false]]);
});

test('user keywords: layers, nested resources, ${CURDIR}, embedded arguments and BDD steps count as checks', async (t) => {
  const findings = await review(t, {
    'resources/pages.resource': '*** Keywords ***\nInventory Is Open\n    Element Text Should Be    css=.title    Products\nCart Badge Shows "${count}"\n    Element Text Should Be    css=.badge    ${count}\n',
    'resources/common.resource': '*** Settings ***\nResource    pages.resource\n*** Keywords ***\nLogin Works\n    Inventory Is Open\nLog In\n    Click Button    id=login-button\n',
    'tests/a.robot': `*** Settings ***\nResource    \${CURDIR}\${/}..\${/}resources/common.resource\n${suite(
      'Layered', '    Login Works', 'Embedded', '    Cart Badge Shows "1"', 'Bdd', '    Given Log In', '    Then Login Works', 'No check', '    Log In',
      'Local', '    Badge Is    1', '*** Keywords ***', 'Badge Is', '    [Arguments]    ${n}', '    Cart Badge Shows "${n}"')}`,
  });
  assert.deepEqual(findings, ['QCR-A001 tests/a.robot:11']);
});

test('a resource outside the project or behind an unknown variable is not read', async (t) => {
  const findings = await review(t, {
    'tests/a.robot': `*** Settings ***\nResource    ../../outside.resource\nResource    \${RESOURCES}/x.resource\n${suite('Calls an unknown keyword', '    Open The Shop')}`,
  });
  assert.deepEqual(findings, ['QCR-A001 tests/a.robot:5']);
});

test('templates: Test Template and [Template] make data rows, [Template] NONE turns it off', async () => {
  const parsed = await model([
    '*** Settings ***', 'Test Template    Login Should Fail', '',
    '*** Test Cases ***    USER    PASSWORD', 'Locked    locked_out_user    secret', 'Wrong    standard_user    wrong', '',
    'Own steps', '    [Template]    NONE', '    Click Button    id=login-button', '',
    'Reads only', '    [Template]    Read Price', '    Backpack', '    Bike Light', '',
    '*** Keywords ***', 'Login Should Fail', '    [Arguments]    ${u}    ${p}', '    Log    ${u}', 'Read Price', '    [Arguments]    ${name}', '    Log    ${name}',
  ].join('\n'));
  assert.deepEqual(parsed.tests.map((t) => [t.title, t.assertions.length, t.parameterized?.cases ?? null, t.statementCount, t.selectors.length]),
    [['Locked', 1, 1, 1, 0], ['Wrong', 1, 1, 1, 0], ['Own steps', 0, null, 1, 1], ['Reads only', 0, 2, 2, 0]]);
});

test('blocks: inline IF ends itself, END closes one block, ELSE, FINALLY, WHILE and GROUP', async () => {
  const guarded = async (...steps) => (await model(suite('T', ...steps.map((step) => `    ${step}`)))).tests[0].assertions.map((a) => a.guarded);
  assert.deepEqual(await guarded('IF    ${c}    Log    x', 'Should Be True    ${a}'), [false]);
  assert.deepEqual(await guarded('IF    ${c}', '    TRY', '        Log    x', '    EXCEPT', '        Log    y', '    END', '    Should Be True    ${a}', 'END', 'Should Be True    ${b}'), [true, false]);
  assert.deepEqual(await guarded('IF    ${c}    Should Be True    ${a}    ELSE    Should Be True    ${b}'), [true, true]);
  assert.deepEqual(await guarded('WHILE    ${c}', '    Should Be True    ${a}', 'END', 'GROUP    Checks', '    Should Be True    ${b}', 'END'), [true, false]);
  const finallyBlock = (await model(suite('T', '    TRY', '        Should Be True    ${a}', '    EXCEPT', '        Log    x', '    FINALLY', '        Log    y', '    END'))).tests[0].tryBlocks[0];
  assert.deepEqual([finallyBlock.assertionsInside, finallyBlock.catchesAssertionFailures, finallyBlock.span.endLine], [1, true, 9]);
  const typed = (await model(suite('T', '    TRY', '        Should Be True    ${a}', '    EXCEPT    ElementNotFound*', '        Log    x', '    END'))).tests[0].tryBlocks[0];
  assert.equal(typed.catchesAssertionFailures, false);
  const unreachable = (await model(suite('T', '    Pass Execution    done', '    Should Be True    ${a}'))).tests[0].assertions[0];
  assert.equal(unreachable.reachable, false);
});

test('swallowed checks: Ignore Error and Return Status give E001 unless the result is read; Continue On Failure does not', async (t) => {
  const findings = await review(t, {
    'tests/a.robot': suite(
      'Ignored', '    Run Keyword And Ignore Error    Title Should Be    Shop',
      'Status dropped', '    Run Keyword And Return Status    Title Should Be    Shop',
      'Status read', '    ${ok}=    Run Keyword And Return Status    Title Should Be    Shop', '    Should Be True    ${ok}',
      'Status used to decide', '    ${ok}=    Run Keyword And Return Status    Element Should Be Visible    id=menu', '    IF    ${ok}    Click Button    id=menu', '    Title Should Be    Shop',
      'Continues', '    Run Keyword And Continue On Failure    Title Should Be    Shop',
      'Caught by TRY', '    TRY', '        Title Should Be    Shop', '    EXCEPT', '        Log    no', '    END',
      'Fails again', '    TRY', '        Title Should Be    Shop', '    EXCEPT    AS    ${e}', '        Fail    ${e}', '    END',
    ),
  });
  assert.deepEqual(findings, ['QCR-E001 tests/a.robot:16', 'QCR-E001 tests/a.robot:3', 'QCR-E001 tests/a.robot:5']);
});

test('skips: robot:skip tags in the test and in Settings, Skip at the top only; Skip in an IF, Skip If and a plain skip tag do not skip', async () => {
  const skips = async (text) => (await model(text)).tests.map((t) => t.skip && [t.skip.unconditional, t.skip.conditional]);
  assert.deepEqual(await skips(suite(
    'Tagged', '    [Tags]    Robot:Skip', '    Log    x', 'Plain tag', '    [Tags]    skip', '    Log    x', 'Keyword', '    Skip    not ready', '    Log    x',
    'In IF', '    IF    ${ci}', '        Skip    flaky', '    END', '    Log    x', 'Skip If', '    Skip If    ${ci}    flaky', '    Log    x',
  )), [[true, false], null, [true, false], [false, true], [false, true]]);
  for (const setting of ['Test Tags', 'Force Tags']) {
    const parsed = await model(`*** Settings ***\n${setting}    smoke    robot:skip\n${suite('A', '    Log    x')}`);
    assert.deepEqual([parsed.suites[0].modifiers, parsed.tests[0].skip], [['skip'], null], setting);
  }
  assert.deepEqual(await skips(`*** Settings ***\nDefault Tags    robot:skip\n${suite('Default', '    Log    x', 'Own tags', '    [Tags]    smoke', '    Log    x')}`), [[true, false], null]);
});

test('a browser closed through a user keyword in [Teardown] or Suite Teardown is released', async (t) => {
  const keywords = '*** Keywords ***\nClose Shop\n    Capture Page Screenshot\n    Close All Browsers\n';
  const opens = (page, ...extra) => suite('Opens', `    Open Browser    https://www.saucedemo.com/${page}    chrome`, '    Title Should Be    Swag Labs', ...extra);
  const findings = await review(t, {
    'tests/teardown.robot': `${opens('cart.html', '    [Teardown]    Close Shop')}${keywords}`,
    'tests/suite.robot': `*** Settings ***\nSuite Teardown    Run Keywords    Log    done\n...    AND    Close Shop\n${opens('inventory.html')}${keywords}`,
    'tests/left_open.robot': opens('checkout.html'),
  });
  assert.deepEqual(findings, ['QCR-C001 tests/left_open.robot:3']);
});

test('the suite is named after the file, as Robot names it', () => {
  assert.deepEqual(['tests/login_tests.robot', 'tests/01__cart.robot', 'tests/MixedCase_api.robot'].map(suiteName), ['Login Tests', 'Cart', 'MixedCase api']);
});

test('locators: strategy=value and the SeleniumLibrary strategy:value form; a space after the colon is text', async () => {
  const sel = async (value) => (await model(suite('T', `    Click Element    ${value}`))).tests[0].selectors.map((s) => [s.strategy, s.value]);
  assert.deepEqual(await Promise.all(['xpath=//a[2]', 'xpath://a[2]', 'css:.item', 'id:login', 'ID:login', '//div/a', 'name: John', 'css:'].map(sel)),
    [[['xpath', '//a[2]']], [['xpath', '//a[2]']], [['css', '.item']], [['id', 'login']], [['id', 'login']], [['xpath', '//div/a']], [], []]);
});

test('Robot time strings give the sleep length', async () => {
  const ms = async (value) => (await model(suite('T', `    Sleep    ${value}`))).tests[0].waits[0].ms;
  assert.deepEqual(await Promise.all(['2', '1.5s', '3 seconds', '1 min 30 s', '500 ms', '${DELAY}', '2 parsecs'].map(ms)), [2000, 1500, 3000, 90000, 500, null, null]);
});

test('the post-edit hook reviews a 1,000-line robot file in under 2 seconds from a cold start', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-robot-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lines = ['*** Settings ***', 'Library    SeleniumLibrary', '', '*** Test Cases ***'];
  for (let i = 0; lines.length < 1000; i += 1) lines.push(`Adds item ${i}`, `    Click Button    id=add-${i}`, '    IF    ${ci}    Log    ci', `    Element Text Should Be    css=.badge    ${i}`, '');
  lines.push('No check', '    Click Button    id=checkout', '');
  const file = path.join(dir, 'tests', 'long.robot');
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
  t.diagnostic(`robot: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines.length} lines)`);
  assert.ok(Math.min(...runs) < 2000);
});

test('messages and fixes are worded for Robot: a check with no expected value, error handling, a Robot example', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-robot-text-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'tests'));
  fs.writeFileSync(path.join(dir, 'tests', 'a.robot'), suite('Unfinished', '    Should Be Equal    ${message}', 'Ignored', '    Run Keyword And Ignore Error    Title Should Be    Shop'));
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.equal(byRule['QCR-A003'].message, 'This assertion is never finished: the keyword has no expected value, so nothing is checked.');
  assert.match(byRule['QCR-A003'].goodExample, /\.\.\.\s+Epic sadface/);
  assert.equal(byRule['QCR-E001'].message, 'This error handling catches the assertion failure and hides it.');
  assert.match(byRule['QCR-E001'].fix, /Run Keyword And Ignore Error/);
});
