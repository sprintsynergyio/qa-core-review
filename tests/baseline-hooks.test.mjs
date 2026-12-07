// The hooks with a baseline (SPEC.md Sections 11.8, 14.1 and 14.2): claude-post-edit,
// claude-stop and cursor-stop accept the findings in qa-core-review.baseline.json, so only a
// new finding blocks the agent. A baseline file that cannot be read never blocks it either.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { repoRoot } from './helpers/schema.mjs';

const cli = path.join(repoRoot, 'dist', 'cli.js');
const hasGit = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;
const needsGit = hasGit ? {} : { skip: 'git is not installed, so the stop hooks cannot be tested here' };
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
delete env.NO_COLOR;

const run = (args, cwd, input) => spawnSync(process.execPath, [cli, ...args], { cwd, input, encoding: 'utf8', windowsHide: true, shell: false, env });
/** A recorded hook input with the placeholders filled in. */
function input(agent, name, values) {
  const fill = (value) => (typeof value === 'string' ? value.replace(/__(ROOT|FILE|HOME)__/g, (_, key) => values[key.toLowerCase()] ?? os.homedir())
    : Array.isArray(value) ? value.map(fill) : value !== null && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fill(inner)])) : value);
  return JSON.stringify(fill(JSON.parse(fs.readFileSync(path.join(repoRoot, 'fixtures', 'hooks', agent, `${name}.json`), 'utf8'))));
}

const OLD = 'from shop.cart import Cart\n\n\ndef test_total():\n    Cart().total()\n';
const WITH_NEW = `${OLD}\n\ndef test_empty():\n    Cart().clear()\n`;

function project(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-baseline-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  write('pyproject.toml', '[tool.pytest.ini_options]\n');
  write('.gitignore', '.qa-core/\n');
  const git = (...args) => {
    const ran = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    assert.equal(ran.status, 0, `git ${args.join(' ')}: ${ran.stderr}`);
  };
  return { dir, write, git };
}

test('claude-post-edit: findings in the baseline do not block, a new one does', (t) => {
  const { dir, write } = project(t);
  write('tests/test_cart.py', OLD);
  const edit = () => run(['hook', 'claude-post-edit'], repoRoot, input('claude', 'post-tool-use-write', { root: dir, file: path.join(dir, 'tests', 'test_cart.py') }));
  assert.equal(edit().status, 2);
  assert.equal(run(['baseline', 'update'], dir).status, 0);
  assert.deepEqual([edit().status, edit().stdout, edit().stderr], [0, '', '']);

  write('tests/test_cart.py', WITH_NEW);
  const blocked = edit();
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /test_empty/);
  assert.equal(blocked.stderr.includes('test_total'), false);
});

test('claude-stop and cursor-stop: old findings no longer block, a new one does', needsGit, (t) => {
  const { dir, write, git } = project(t);
  git('init', '-q');
  for (const [key, value] of [['user.name', 'Hook Test'], ['user.email', 'hook-test@example.test'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git('config', key, value);
  git('add', '-A');
  git('commit', '-q', '-m', 'commit');
  write('tests/test_cart.py', OLD);
  const stop = () => run(['hook', 'claude-stop'], repoRoot, input('claude', 'stop', { root: dir }));
  const cursor = () => run(['hook', 'cursor-stop'], repoRoot, input('cursor', 'stop', { root: dir }));
  assert.equal(JSON.parse(stop().stdout).decision, 'block');
  assert.ok(JSON.parse(cursor().stdout).followup_message);

  assert.equal(run(['baseline', 'update'], dir).status, 0);
  for (const ran of [stop(), cursor()]) assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, '', '']);

  write('tests/test_cart.py', WITH_NEW);
  const blocked = JSON.parse(stop().stdout);
  assert.equal(blocked.decision, 'block');
  assert.match(blocked.reason, /"test_empty"/);
  assert.equal(blocked.reason.includes('"test_total"'), false);
  assert.match(JSON.parse(cursor().stdout).followup_message, /"test_empty"/);
});

test('a baseline file that cannot be read skips the hook with one line and never blocks', needsGit, (t) => {
  const { dir, write, git } = project(t);
  git('init', '-q');
  write('tests/test_cart.py', OLD);
  write('qa-core-review.baseline.json', '{ "version": 2 }\n');
  const message = (name) => `qa-core-review: hook ${name} skipped: the baseline file qa-core-review.baseline.json must be { "version": 1, "findings": [...] } with an id, rule, file, test and evidence for each finding. Fix it, or write it again with qa-core-review baseline update.\n`;
  const edit = run(['hook', 'claude-post-edit'], repoRoot, input('claude', 'post-tool-use-write', { root: dir, file: path.join(dir, 'tests', 'test_cart.py') }));
  assert.deepEqual([edit.status, edit.stdout, edit.stderr], [0, '', message('claude-post-edit')]);
  const stop = run(['hook', 'claude-stop'], repoRoot, input('claude', 'stop', { root: dir }));
  assert.deepEqual([stop.status, stop.stdout, stop.stderr], [0, '', message('claude-stop')]);
});
