// The Claude Code hooks (SPEC.md Section 14.1 a and b, Milestone 19): `hook claude-post-edit`
// and `hook claude-stop` run on dist/cli.js with the recorded stdin JSON in fixtures/hooks/claude/.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { repoRoot } from './helpers/schema.mjs';

const cliPath = path.join(repoRoot, 'dist', 'cli.js');
const LAST_LINE = 'Fix these test problems before you continue. Do not delete tests or weaken assertions to silence them.';
const hasGit = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;
const needsGit = hasGit ? {} : { skip: 'git is not installed, so the Stop hook cannot be tested here' };
// The tests may run inside a Claude Code session. Its project folder must not leak into the hooks.
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
delete env.NO_COLOR;

/** A recorded hook input with the placeholders filled in. Paths go in as values, so Windows backslashes need no escaping. */
function input(name, values) {
  const fill = (value) => (typeof value === 'string' ? value.replace(/__(ROOT|FILE|HOME)__/g, (_, key) => values[key.toLowerCase()] ?? os.homedir())
    : Array.isArray(value) ? value.map(fill) : value !== null && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fill(inner)])) : value);
  return JSON.stringify(fill(JSON.parse(fs.readFileSync(path.join(repoRoot, 'fixtures', 'hooks', 'claude', `${name}.json`), 'utf8'))));
}

const runHook = (name, stdin, { cwd = repoRoot, preload = [] } = {}) => spawnSync(process.execPath, [...preload, cliPath, 'hook', name], { cwd, input: stdin, encoding: 'utf8', windowsHide: true, shell: false, env });

function project(t, files = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  for (const [file, text] of Object.entries(files)) write(file, text);
  const git = (...args) => {
    const ran = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    assert.equal(ran.status, 0, `git ${args.join(' ')}: ${ran.stderr}`);
  };
  const initGit = () => {
    git('init', '-q');
    // Only for this repo: nothing is written to the settings of the person or the machine.
    for (const [key, value] of [['user.name', 'Hook Test'], ['user.email', 'hook-test@example.test'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git('config', key, value);
  };
  const commit = () => {
    git('add', '-A');
    git('commit', '-q', '-m', 'commit');
  };
  const postEdit = (file, fixture = 'post-tool-use-write', options = {}) => runHook('claude-post-edit', input(fixture, { root: dir, file: path.join(dir, ...file.split('/')) }), options);
  const stop = (fixture = 'stop', options = {}) => runHook('claude-stop', input(fixture, { root: dir }), options);
  return { dir, write, git, initGit, commit, postEdit, stop };
}

const silent = (ran, status = 0) => assert.deepEqual([ran.status, ran.stdout, ran.stderr], [status, '', '']);

const GOOD = {
  'tests/cart.spec.ts': "import { test, expect } from '@playwright/test';\n\ntest('adds an item', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/inventory.html');\n  await expect(page.getByTestId('shopping-cart-badge')).toHaveText('1');\n});\n",
  'tests/test_cart.py': 'import pytest\nfrom shop.cart import Cart\n\n\ndef test_total():\n    cart = Cart()\n    cart.add("backpack", 10)\n    assert cart.total() == 10\n',
  'src/test/java/shop/CartTest.java': 'package shop;\n\nimport static org.junit.jupiter.api.Assertions.assertEquals;\nimport org.junit.jupiter.api.Test;\n\nclass CartTest {\n    @Test\n    void total() {\n        Cart cart = new Cart();\n        cart.add("backpack", 10);\n        assertEquals(10, cart.total());\n    }\n}\n',
};
const BAD = {
  'tests/cart.spec.ts': "import { test, expect } from '@playwright/test';\n\ntest('adds an item', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/inventory.html');\n  expect(page.locator('#checkout')).toBeTruthy();\n});\n\ntest.only('opens the cart', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/cart.html');\n});\n",
  'tests/test_cart.py': 'import pytest\nfrom shop.cart import Cart\n\n\ndef test_total():\n    cart = Cart()\n    cart.add("backpack", 10)\n    cart.total()\n',
  'src/test/java/shop/CartTest.java': 'package shop;\n\nimport org.junit.jupiter.api.Test;\n\nclass CartTest {\n    @Test\n    void total() {\n        Cart cart = new Cart();\n        cart.add("backpack", 10);\n        cart.total();\n    }\n}\n',
};
const MANIFESTS = { 'package.json': '{ "devDependencies": { "@playwright/test": "^1.49.0" } }\n', 'pyproject.toml': '[tool.pytest.ini_options]\n', 'pom.xml': '<project><dependencies><dependency><artifactId>junit-jupiter</artifactId></dependency></dependencies></project>\n' };

test('post-edit: a file that is not a test, a clean test file, an excluded file and a file outside the project exit 0 with no output', (t) => {
  const { dir, write, postEdit } = project(t, { ...MANIFESTS, ...GOOD, 'src/cart.ts': 'export const total = (items: number[]) => items.reduce((a, b) => a + b, 0);\n', 'README.md': '# Shop\n' });
  for (const file of ['src/cart.ts', 'README.md', 'package.json', ...Object.keys(GOOD)]) silent(postEdit(file), 0);
  silent(postEdit('src/cart.ts', 'post-tool-use-edit'));
  // A file that is gone (deleted after the edit) and a file outside the cwd of the hook.
  silent(postEdit('tests/gone.spec.ts'));
  const outside = runHook('claude-post-edit', input('post-tool-use-write', { root: path.join(dir, 'tests'), file: path.join(dir, 'src', 'cart.ts') }));
  silent(outside);
  // An excluded folder: the config is read from the project.
  write('legacy/cart.spec.ts', BAD['tests/cart.spec.ts']);
  write('qa-core-review.config.json', JSON.stringify({ exclude: ['legacy/**'] }));
  silent(postEdit('legacy/cart.spec.ts'));
  // No file path in the input at all, as for a tool that has none.
  silent(runHook('claude-post-edit', JSON.stringify({ cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'ls' } })));
});

test('post-edit: a bad TypeScript, Python or Java test file exits 2 with the report on stderr, in at most 40 lines', (t) => {
  const { postEdit } = project(t, { ...MANIFESTS, ...BAD });
  const expected = {
    'tests/cart.spec.ts': [/^QCR-A003 line 5 "adds an item": /m, /^QCR-F001 line 8 "opens the cart": /m, /^QCR-A001 line 8 "opens the cart": /m],
    'tests/test_cart.py': [/^QCR-A001 line 5 "test_total": This test has no assertion/m],
    'src/test/java/shop/CartTest.java': [/^QCR-A001 line 6 "CartTest > total": This test has no assertion/m],
  };
  for (const [file, patterns] of Object.entries(expected)) {
    for (const fixture of ['post-tool-use-write', 'post-tool-use-edit']) {
      const ran = postEdit(file, fixture);
      assert.equal(ran.status, 2, `${file}: ${ran.stderr}`);
      assert.equal(ran.stdout, '');
      const lines = ran.stderr.trimEnd().split('\n');
      assert.ok(lines.length <= 40, `${file}: ${lines.length} lines`);
      assert.match(lines[0], new RegExp(`^qa-core-review found \\d+ test problems? in ${file.replace(/\./g, '\\.')}:$`));
      assert.equal(lines.at(-1), LAST_LINE);
      for (const pattern of patterns) assert.match(ran.stderr, pattern, file);
      assert.match(ran.stderr, /^ {2}Fix: \S/m);
      // Only errors block: the report has no warning or info rule of the file.
      assert.doesNotMatch(ran.stderr, /QCR-(N001|W001|S001)/);
    }
  }
});

test('post-edit: a file with many error findings is cut to 40 lines and says how many were left out', (t) => {
  const tests = Array.from({ length: 30 }, (_, index) => `def test_case_${index}():\n    Cart().total()\n`).join('\n\n');
  const { postEdit } = project(t, { 'pyproject.toml': '[tool.pytest.ini_options]\n', 'tests/test_many.py': `import pytest\nfrom shop.cart import Cart\n\n\n${tests}` });
  const ran = postEdit('tests/test_many.py');
  assert.equal(ran.status, 2);
  const lines = ran.stderr.trimEnd().split('\n');
  // Two lines per finding: 18 fit, with the header, the line about the rest and the last sentence.
  assert.equal(lines.length, 39);
  assert.equal(lines[0], 'qa-core-review found 30 test problems in tests/test_many.py:');
  assert.equal(lines.at(-2), '...and 12 more. Run `qa-core-review tests/test_many.py` to see them all.');
  assert.equal(lines.at(-1), LAST_LINE);
});

test('post-edit: a Tier 3 file exits 0 with no output, unless a generic config entry gives it patterns', (t) => {
  const scala = 'class CartSpec extends AnyFlatSpec {\n  it should "add an item" in {\n    new Cart().add("backpack")\n  }\n}\n';
  const { write, postEdit } = project(t, { 'src/test/scala/CartSpec.scala': scala });
  silent(postEdit('src/test/scala/CartSpec.scala'));
  write('qa-core-review.config.json', JSON.stringify({ generic: [{ glob: '**/*Spec.scala', language: 'scala', patterns: { testPattern: '^\\s*it should "', assertionPattern: '\\b(assert|should be)\\b' } }] }));
  const ran = postEdit('src/test/scala/CartSpec.scala');
  assert.equal(ran.status, 2, ran.stderr);
  assert.match(ran.stderr, /^QCR-A001 line 2 /m);
});

test('stop: stop_hook_active true exits 0 at once, and so do the gate set to off and a project with no change', needsGit, (t) => {
  const { write, initGit, commit, stop } = project(t, { ...MANIFESTS, ...GOOD });
  initGit();
  commit();
  silent(stop());
  write('tests/cart.spec.ts', BAD['tests/cart.spec.ts']);
  silent(stop('stop-active'));
  write('qa-core-review.config.json', JSON.stringify({ claude: { stopGate: 'off' } }));
  silent(stop());
});

test('stop: a change to files that are not tests exits 0 with no output', needsGit, (t) => {
  const { write, initGit, commit, stop } = project(t, { ...MANIFESTS, ...GOOD, 'src/cart.ts': 'export const total = 0;\n' });
  initGit();
  commit();
  write('src/cart.ts', 'export const total = 1;\n');
  write('notes.md', '# Notes\n');
  silent(stop());
});

test('stop: with error findings in changed tests it prints {"decision":"block","reason":...} with the feedback prompt, and exits 0', needsGit, (t) => {
  const { write, initGit, commit, stop } = project(t, { ...MANIFESTS, ...GOOD, '.gitignore': '.qa-core/\n' });
  initGit();
  commit();
  // A change that keeps the tests good: no output.
  write('tests/test_cart.py', `${GOOD['tests/test_cart.py']}\n\ndef test_empty():\n    assert Cart().total() == 0\n`);
  silent(stop());
  // A tracked file made worse in each language, and a new file that git does not track yet.
  for (const [file, text] of Object.entries(BAD)) write(file, text);
  write('tests/login.spec.ts', "import { test, expect } from '@playwright/test';\n\ntest('logs in', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/');\n  await page.waitForTimeout(2000);\n  await expect(page).toHaveURL(/inventory/);\n});\n");
  const ran = stop();
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(ran.stderr, '');
  const output = JSON.parse(ran.stdout);
  assert.deepEqual(Object.keys(output), ['decision', 'reason']);
  assert.equal(output.decision, 'block');
  const reason = output.reason;
  assert.match(reason, /^# Test review feedback from qa-core-review\n\nOutcome: CHANGES REQUESTED\nReviewed: \d+ tests in 4 changed files, by the static rules\. Rejected 4, comment only 1, no findings \d+\.\n\nPlease fix the rejected tests below\./);
  assert.match(reason, /\n## Rejected\n\n### src\/test\/java\/shop\/CartTest\.java:6 "CartTest > total" \(Java, junit5\)\n- QCR-A001 \(line 6\): This test has no assertion, so it passes whatever the code does\. Fix: add an assertion/);
  assert.match(reason, /\n### tests\/cart\.spec\.ts:3 "adds an item" \(TypeScript, playwright\)\n- QCR-A003 \(line 5\): /);
  assert.match(reason, /\n### tests\/test_cart\.py:5 "test_total" \(Python, pytest\)\n- QCR-A001 \(line 5\)/);
  assert.match(reason, /\n## Comments \(change only if you agree\)\n\n### tests\/login\.spec\.ts:3 "logs in" \(TypeScript, playwright\)\n- QCR-W001 \(line 5\): /);
  // The project does not have the tool in its package.json, so the prompt names the binary.
  assert.match(reason, /\nWhen done, run `qa-core-review --diff HEAD` and make sure it reports no errors\.\n$/);
  assert.doesNotMatch(reason, /QCR-N001/);

  // Gate "ui": the review page gate is not built yet, so it says so on one line and works like "report".
  write('qa-core-review.config.json', JSON.stringify({ claude: { stopGate: 'ui' } }));
  const ui = stop();
  assert.equal(ui.status, 0);
  assert.equal(ui.stderr, 'qa-core-review: claude.stopGate "ui" needs the review page gate, which comes in a later milestone. Using "report" for now.\n');
  assert.equal(JSON.parse(ui.stdout).reason, reason);
});

test('stop: a repo with no commit yet reviews every file, and a folder outside git exits 0 with one line', needsGit, (t) => {
  const fresh = project(t, { ...MANIFESTS, 'tests/test_cart.py': BAD['tests/test_cart.py'] });
  fresh.initGit();
  const ran = fresh.stop();
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(JSON.parse(ran.stdout).reason, /### tests\/test_cart\.py:5 "test_total" \(Python, pytest\)/);

  const plain = project(t, { 'tests/test_cart.py': BAD['tests/test_cart.py'] });
  const outside = plain.stop();
  assert.deepEqual([outside.status, outside.stdout], [0, '']);
  assert.equal(outside.stderr.split('\n').length, 2);
  assert.match(outside.stderr, /^qa-core-review: the Stop hook reviews the test files changed since the last commit, and this folder is not in a git repository\. Nothing was reviewed\.\n$/);
});

test('internal errors print one line to stderr and exit 0: bad stdin, a bad config, a crash inside the review', (t) => {
  const { dir, write, postEdit, stop } = project(t, { ...MANIFESTS, ...BAD });
  const oneLine = (ran, pattern) => {
    assert.deepEqual([ran.status, ran.stdout], [0, ''], ran.stderr);
    assert.equal(ran.stderr.split('\n').length, 2, ran.stderr);
    assert.match(ran.stderr, pattern);
  };
  for (const name of ['claude-post-edit', 'claude-stop']) {
    oneLine(runHook(name, 'not json'), new RegExp(`^qa-core-review: hook ${name} skipped because of an internal error: `));
    oneLine(runHook(name, '[1, 2]'), /the hook input on stdin is not a JSON object/);
  }
  const preload = ['--import', pathToFileURL(path.join(repoRoot, 'tests', 'helpers', 'spawn-crash-preload.mjs')).href];
  oneLine(postEdit('tests/test_cart.py', 'post-tool-use-write', { preload }), /^qa-core-review: hook claude-post-edit skipped because of an internal error: boom from the spawn crash preload\n$/);
  oneLine(stop('stop', { preload }), /^qa-core-review: hook claude-stop skipped because of an internal error: boom from the spawn crash preload\n$/);
  write('qa-core-review.config.json', '{ "failOn": "sometimes" }');
  oneLine(postEdit('tests/test_cart.py'), /qa-core-review\.config\.json/);
  oneLine(stop(), /qa-core-review\.config\.json/);
  assert.ok(fs.existsSync(dir));
});

test('hook usage: --help, an unknown hook name and extra arguments', () => {
  const help = spawnSync(process.execPath, [cliPath, 'hook', '--help'], { encoding: 'utf8', env });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^Usage: qa-core-review hook claude-post-edit\n {7}qa-core-review hook claude-stop\n {7}qa-core-review hook cursor-stop\n/);
  for (const [args, message] of [[['hook'], /hook needs one of claude-post-edit, claude-stop, cursor-stop\n/], [['hook', 'codex-stop'], /not "codex-stop"/], [['hook', 'claude-stop', 'extra'], /takes no arguments/]]) {
    const ran = spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', input: '{}', env });
    assert.deepEqual([ran.status, ran.stdout], [2, '']);
    assert.match(ran.stderr, message);
  }
  assert.match(spawnSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8', env }).stdout, /qa-core-review hook <name> {17}Run an agent hook: claude-post-edit, claude-stop or cursor-stop/);
});

test('the Stop prompt lists at most 30 tests or files, puts file findings under the file, and leaves out info findings', async () => {
  const { stopPrompt, STOP_MAX_ITEMS } = await import('../dist/integrations/claude.js');
  const finding = (index, severity, testId) => ({
    id: `f${index}`, ruleId: severity === 'error' ? 'QCR-A001' : 'QCR-W001', ruleName: 'x', severity, source: 'static', message: `Problem ${index}.`, evidence: 'x', fix: index % 2 ? 'Use a check.' : '',
    location: { file: 'tests/test_many.py', startLine: index + 1, startColumn: 1, endLine: index + 1, endColumn: 2 }, testId, confidence: 'high', suppressed: false, docsUrl: '',
  });
  const tests = Array.from({ length: 40 }, (_, index) => ({ id: `t${index}`, title: `t${index}`, fullTitle: `test ${index}`, location: { file: 'tests/test_many.py', startLine: index + 1 }, verdict: 'fail' }));
  const report = {
    files: [{ file: 'tests/test_many.py', language: 'generic', languageHint: 'scala', runner: 'unknown', tests }],
    findings: [finding(99, 'warn', null), finding(98, 'info', 't0'), ...tests.map((entry, index) => finding(index, 'error', entry.id))],
    summary: { tests: 40, files: 1 },
  };
  const prompt = stopPrompt(report, 'qa-core-review');
  assert.equal((prompt.match(/^### /gm) ?? []).length, STOP_MAX_ITEMS);
  assert.match(prompt, /\n11 more tests or files have findings\. Run `qa-core-review --diff HEAD` to see them all\.\n/);
  assert.match(prompt, /### tests\/test_many\.py:1 "test 0" \(Scala\)\n- QCR-A001 \(line 1\): Problem 0\.\n/);
  assert.match(prompt, /- QCR-A001 \(line 2\): Problem 1\. Fix: use a check\.\n/);
  assert.doesNotMatch(prompt, /Problem 98/);
  // Only warnings: the outcome is approved and there is nothing to reject.
  const approved = stopPrompt({ ...report, findings: [finding(99, 'warn', null)] }, 'qa-core-review');
  assert.match(approved, /^# Test review feedback from qa-core-review\n\nOutcome: APPROVED\nReviewed: 40 tests in 1 changed file, by the static rules\. Rejected 0, comment only 1, no findings 0\.\n\n## Comments \(change only if you agree\)\n\n### tests\/test_many\.py \(Scala\)\n- QCR-W001 \(line 100\): Problem 99\. Fix: use a check\.\n/);
});
