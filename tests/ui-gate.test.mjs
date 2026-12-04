// Gate mode (SPEC.md Sections 11.2, 11.3 and 14.1 b): `ui --gate` and the Claude Code Stop hook
// with `claude.stopGate: "ui"`, run as child processes on dist/cli.js with no browser, and driven
// through the API at the address they print on stderr.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { repoRoot } from './helpers/schema.mjs';
import { call } from './helpers/ui.mjs';

const cliPath = path.join(repoRoot, 'dist', 'cli.js');
const shop = path.join(repoRoot, 'fixtures', 'feedback', 'shop');
const hasGit = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;
const noSignals = process.platform === 'win32' ? 'a child process cannot be sent Ctrl+C on Windows' : false;
// The tests may run inside a Claude Code session. Its project folder must not leak into the hook.
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;

/** A copy of the three-language shop fixture in a temp folder, removed when the test ends. */
function copyShop(t, extra = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-gate-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(shop, dir, { recursive: true });
  for (const [file, text] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  return dir;
}

/**
 * Runs the CLI and resolves when the review page address shows up on stderr, with a handle that
 * looks like a server to `call`. `exited` resolves with the exit code and both outputs.
 */
function startGate(t, args, { cwd, input } = {}) {
  const child = spawn(process.execPath, [cliPath, ...args], { cwd, env, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
  t.after(() => child.kill());
  child.stdin.end(input ?? '');
  const output = { stdout: '', stderr: '' };
  child.stdout.on('data', (chunk) => (output.stdout += chunk));
  const exited = new Promise((resolve) => child.on('close', (code, signal) => resolve({ code, signal, ...output })));
  const ready = new Promise((resolve, reject) => {
    child.stderr.on('data', (chunk) => {
      output.stderr += chunk;
      const found = /^Review page: http:\/\/127\.0\.0\.1:(\d+)\/\?t=([0-9a-f]{64})$/m.exec(output.stderr);
      if (found) resolve({ port: Number(found[1]), token: found[2], child, exited, output });
    });
    exited.then((result) => reject(new Error(`stopped before it printed the address: ${JSON.stringify(result)}`)));
  });
  return ready;
}

const testIds = async (page) => Object.fromEntries((await call(page, 'GET', '/api/report')).json.files.flatMap((file) => file.tests).map((entry) => [entry.title, entry.id]));
const ERROR_TESTS = ['addsItem', 'adds item to cart', 'test_total', 'test_rejects_negative_price'];
const feedbackFile = (dir) => path.join(dir, '.qa-core', 'review', 'feedback.md');
const urlFile = (dir) => path.join(dir, '.qa-core', 'review', 'gate-url.txt');

/**
 * While a gate waits, gate-url.txt holds the full address of the page, token and all, and only the
 * owner may read it. The address printed on stderr names the file.
 */
function assertUrlFile(dir, page) {
  assert.equal(fs.readFileSync(urlFile(dir), 'utf8'), `http://127.0.0.1:${page.port}/?t=${page.token}\n`);
  if (process.platform !== 'win32') assert.equal(fs.statSync(urlFile(dir)).mode & 0o777, 0o600);
  assert.match(page.output.stderr, /\nDecide on each test there, then click Finish\. Press Ctrl\+C to stop\. If no browser opens, open the address in \.qa-core\/review\/gate-url\.txt\.\n/);
}

/** The token is in no file of the output folder once the gate is done: not in a report, not in the session. */
function assertNoToken(dir, token) {
  assert.ok(!fs.existsSync(urlFile(dir)), 'gate-url.txt is removed when the page closes');
  const folder = path.dirname(urlFile(dir));
  for (const name of fs.readdirSync(folder)) assert.ok(!fs.readFileSync(path.join(folder, name), 'utf8').includes(token), name);
}

test('ui --gate: changes requested exits 1 and prints only the feedback prompt to stdout, the same text as feedback.md', async (t) => {
  const dir = copyShop(t);
  const page = await startGate(t, ['ui', '--gate', '--no-open'], { cwd: dir });
  // Before Finish nothing is on stdout: the summary and the address went to stderr.
  assert.equal(page.output.stdout, '');
  assert.match(page.output.stderr, /^Summary: 3 pass, 2 review, 4 fail\. 4 errors, 4 warnings, 1 info\. 0 suppressed\.\nReports: \.qa-core\/review\/report\.json\nReview page: /);
  assertUrlFile(dir, page);
  const ids = await testIds(page);
  await call(page, 'PUT', `/api/session/tests/${ids['adds item to cart']}`, { body: { decision: 'rejected', comment: 'Use the cart badge test id.' } });
  const preview = (await call(page, 'GET', '/api/prompt')).text;
  const finished = (await call(page, 'POST', '/api/finish', { body: {} })).json;
  assert.deepEqual([finished.outcome, finished.prompt, finished.path], ['changes-requested', preview, '.qa-core/review/feedback.md']);

  const ended = await page.exited;
  assert.deepEqual([ended.code, ended.stdout], [1, preview]);
  assert.equal(fs.readFileSync(feedbackFile(dir), 'utf8'), preview);
  assert.match(preview, /^# Test review feedback from qa-core-review\n\nOutcome: CHANGES REQUESTED\n/);
  assert.match(preview, /\n### tests\/cart\.spec\.ts:3 "adds item to cart" \(TypeScript, playwright\)\nReviewer comment: Use the cart badge test id\.\n/);
  // The project does not list the tool in package.json, so the last line names the binary.
  assert.match(preview, /\nWhen done, run `qa-core-review --diff HEAD` and make sure it reports no errors\.\n$/);
  assert.match(ended.stderr, /\nReview finished: changes requested\. Decisions are saved in \.qa-core\/review\/session\.json\. Feedback prompt: \.qa-core\/review\/feedback\.md\n$/);
  assertNoToken(dir, page.token);
});

test('ui --gate: approved exits 0 and prints the approved prompt', async (t) => {
  const dir = copyShop(t);
  const page = await startGate(t, ['ui', '--gate', '--no-open'], { cwd: dir });
  const ids = await testIds(page);
  for (const title of ERROR_TESTS) await call(page, 'PUT', `/api/session/tests/${ids[title]}`, { body: { decision: 'approved' } });
  await call(page, 'PUT', '/api/session/general', { body: { comment: 'Good work.' } });
  assert.equal((await call(page, 'POST', '/api/finish', { body: {} })).json.outcome, 'approved');
  const ended = await page.exited;
  assert.equal(ended.code, 0);
  assert.match(ended.stdout, /^# Test review feedback from qa-core-review\n\nOutcome: APPROVED\n/);
  assert.match(ended.stdout, /\n## General\nGood work\.\n\n/);
  assert.equal(fs.readFileSync(feedbackFile(dir), 'utf8'), ended.stdout);
});

test('ui --gate: closing the page before Finish exits 1 with nothing on stdout', { skip: noSignals }, async (t) => {
  const dir = copyShop(t);
  const page = await startGate(t, ['ui', '--gate', '--no-open'], { cwd: dir });
  assertUrlFile(dir, page);
  page.child.kill('SIGINT');
  const ended = await page.exited;
  assert.deepEqual([ended.code, ended.stdout], [1, '']);
  assert.match(ended.stderr, /\nThe review page was closed before Finish\. The gate did not pass\. Decisions are saved in \.qa-core\/review\/session\.json\n$/);
  assertNoToken(dir, page.token);
});

test('ui --gate: when gate-url.txt cannot be written, the gate says so and still works', async (t) => {
  const dir = copyShop(t, { '.qa-core/review/gate-url.txt/keep': 'a folder in the way\n' });
  const page = await startGate(t, ['ui', '--gate', '--no-open'], { cwd: dir });
  for (let tries = 0; tries < 100 && !page.output.stderr.includes('Could not write'); tries += 1) await new Promise((resolve) => setTimeout(resolve, 20));
  assert.match(page.output.stderr, /Press Ctrl\+C to stop\.\nCould not write \.qa-core\/review\/gate-url\.txt, so the address above is the only place to find the page\.\n/);
  assert.equal((await call(page, 'POST', '/api/finish', { body: {} })).json.outcome, 'changes-requested');
  assert.equal((await page.exited).code, 1);
  // The folder that was in the way is left alone.
  assert.equal(fs.readFileSync(path.join(urlFile(dir), 'keep'), 'utf8'), 'a folder in the way\n');
});

test('ui without --gate writes no gate-url.txt: the address is printed for the person who runs it', async (t) => {
  const dir = copyShop(t);
  const child = spawn(process.execPath, [cliPath, 'ui', '--no-open'], { cwd: dir, env, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => child.kill());
  let stdout = '';
  const exited = new Promise((resolve) => child.on('close', resolve));
  const page = await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      const found = /^Review page: http:\/\/127\.0\.0\.1:(\d+)\/\?t=([0-9a-f]{64})$/m.exec(stdout);
      if (found) resolve({ port: Number(found[1]), token: found[2] });
    });
    exited.then(() => reject(new Error(`ui stopped: ${stdout}`)));
  });
  assert.ok(!fs.existsSync(urlFile(dir)));
  assert.doesNotMatch(stdout, /gate-url/);
  await call(page, 'POST', '/api/finish', { body: {} });
  await exited;
});

test('ui --gate with nothing to review exits 0, opens no page and prints nothing to stdout', (t) => {
  const dir = copyShop(t);
  const ran = spawnSync(process.execPath, [cliPath, 'ui', 'pom.xml', '--gate', '--no-open'], { cwd: dir, env, encoding: 'utf8', windowsHide: true, shell: false });
  assert.deepEqual([ran.status, ran.stdout], [0, '']);
  assert.match(ran.stderr, /\nNothing to review, so the review page was not opened\.\n$/);
});

// The Stop hook with claude.stopGate "ui". `ui.open: false` in the config is the --no-open of the hook.
const GATE_CONFIG = JSON.stringify({ claude: { stopGate: 'ui' }, ui: { open: false } });
const stopInput = (dir, active = false) => JSON.stringify({ session_id: 'abc123', cwd: dir, hook_event_name: 'Stop', stop_hook_active: active, last_assistant_message: 'I added the tests for the cart.' });
function gitProject(t) {
  const dir = copyShop(t, { 'qa-core-review.config.json': GATE_CONFIG, '.gitignore': '.qa-core/\n' });
  const git = (...args) => assert.equal(spawnSync('git', args, { cwd: dir, encoding: 'utf8' }).status, 0, `git ${args.join(' ')}`);
  git('init', '-q');
  for (const [key, value] of [['user.name', 'Hook Test'], ['user.email', 'hook-test@example.test'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git('config', key, value);
  // The test files are new since the commit: Claude wrote one in each language.
  git('add', 'package.json', 'pyproject.toml', 'pom.xml', 'qa-core-review.config.json', '.gitignore');
  git('commit', '-q', '-m', 'commit');
  return dir;
}

test('Stop hook, gate "ui": changes requested blocks Claude with the feedback prompt, approved lets it stop', { skip: hasGit ? false : 'git is not installed' }, async (t) => {
  const dir = gitProject(t);
  const page = await startGate(t, ['hook', 'claude-stop'], { cwd: dir, input: stopInput(dir) });
  assert.equal(page.output.stdout, '');
  // Claude Code shows nothing of a hook that is still running, so the address is in a file too.
  assertUrlFile(dir, page);
  const ids = await testIds(page);
  assert.deepEqual(Object.keys(ids).length, 9);
  await call(page, 'PUT', `/api/session/tests/${ids.test_total}`, { body: { decision: 'rejected', comment: 'Check the total.' } });
  assert.equal((await call(page, 'POST', '/api/finish', { body: {} })).json.outcome, 'changes-requested');
  const blocked = await page.exited;
  assert.equal(blocked.code, 0, blocked.stderr);
  const output = JSON.parse(blocked.stdout);
  assert.deepEqual(Object.keys(output), ['decision', 'reason']);
  assert.equal(output.decision, 'block');
  assert.equal(output.reason, fs.readFileSync(feedbackFile(dir), 'utf8'));
  assertNoToken(dir, page.token);
  assert.ok(!blocked.stdout.includes(page.token));
  assert.match(output.reason, /^# Test review feedback from qa-core-review\n\nOutcome: CHANGES REQUESTED\nReviewed: 9 tests and 1 file-level item in 3 files\./);
  assert.match(output.reason, /\n### tests\/test_cart\.py:6 "test_total" \(Python, pytest\)\nReviewer comment: Check the total\.\n/);
  // The old fallback line of Milestone 19 is gone.
  assert.doesNotMatch(blocked.stderr, /later milestone|Using "report"/);

  // When Claude stops again, stop_hook_active is true: no page, no output.
  const again = spawnSync(process.execPath, [cliPath, 'hook', 'claude-stop'], { cwd: dir, env, input: stopInput(dir, true), encoding: 'utf8', windowsHide: true, shell: false });
  assert.deepEqual([again.status, again.stdout, again.stderr], [0, '', '']);

  // A later stop: the earlier decisions are back, and approving the errors lets Claude stop.
  const next = await startGate(t, ['hook', 'claude-stop'], { cwd: dir, input: stopInput(dir) });
  assert.equal((await call(next, 'GET', '/api/session')).json.tests[ids.test_total].decision, 'rejected');
  for (const title of ERROR_TESTS) await call(next, 'PUT', `/api/session/tests/${ids[title]}`, { body: { decision: 'approved' } });
  assert.equal((await call(next, 'POST', '/api/finish', { body: {} })).json.outcome, 'approved');
  const approved = await next.exited;
  assert.deepEqual([approved.code, approved.stdout], [0, '']);
});

test('Stop hook, gate "ui": a page closed before Finish (the hook timeout) sends nothing and exits 0', { skip: !hasGit ? 'git is not installed' : noSignals }, async (t) => {
  const dir = gitProject(t);
  const page = await startGate(t, ['hook', 'claude-stop'], { cwd: dir, input: stopInput(dir) });
  // Claude Code ends a hook that runs past its timeout.
  page.child.kill('SIGTERM');
  const ended = await page.exited;
  assert.deepEqual([ended.code, ended.stdout], [0, '']);
  assertNoToken(dir, page.token);
  assert.match(ended.stderr, /\nqa-core-review: the review page was closed before Finish, so nothing was sent to Claude\. Decisions are saved in \.qa-core\/review\/session\.json\.\n$/);
});

test('Stop hook, gate "ui": no changed test file opens no page', { skip: hasGit ? false : 'git is not installed' }, (t) => {
  const dir = gitProject(t);
  for (const folder of ['tests', 'src']) fs.rmSync(path.join(dir, folder), { recursive: true });
  fs.writeFileSync(path.join(dir, 'notes.md'), '# Notes\n');
  const ran = spawnSync(process.execPath, [cliPath, 'hook', 'claude-stop'], { cwd: dir, env, input: stopInput(dir), encoding: 'utf8', windowsHide: true, shell: false });
  assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, '', '']);
});
