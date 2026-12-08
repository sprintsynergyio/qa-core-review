// Cold start timing of the post-edit hook (SPEC.md Section 14.1 a, step 6, and Milestone 19):
// a fresh process reviews a 1,000-line test file in each Tier 1 language. The time is wall
// clock from before the spawn to the exit, so it includes Node startup, reading the stdin JSON,
// loading the parser runtime and the one grammar, the review and the report.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { BIG_FILES } from './helpers/big-files.mjs';
import { repoRoot } from './helpers/schema.mjs';

const LIMIT_MS = 2000;
// Every run is a new process, so every run is a cold start. The best of three removes noise
// from a busy CI machine without hiding a real slowdown (the same margin as parse-timing).
const RUNS = 3;
const cliPath = path.join(repoRoot, 'dist', 'cli.js');
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;

for (const [grammar, big] of Object.entries(BIG_FILES)) {
  test(`the post-edit hook reviews a 1,000-line ${grammar} file in under ${LIMIT_MS} ms from a cold start`, (t) => {
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-hook-timing-')));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const file = path.join(dir, 'tests', big.name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // A few lines more make the file break a rule, so the timed run also builds the report.
    fs.writeFileSync(file, grammar === 'java' ? big.text.replace(/\}\n$/, '    @Test\n    void noCheck() {\n        new Cart().total();\n    }\n}\n')
      : grammar === 'python' ? `${big.text}\ndef test_no_check():\n    Cart().total()\n`
        : grammar === 'ruby' ? big.text.replace(/end\n$/, "  it 'checks nothing' do\n    cart.total\n  end\nend\n") : `${big.text}\ntest('no check', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/');\n});\n`);
    const input = JSON.stringify({ cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file, content: '' } });

    const runs = Array.from({ length: RUNS }, () => {
      const started = process.hrtime.bigint();
      const ran = spawnSync(process.execPath, [cliPath, 'hook', 'claude-post-edit'], { cwd: dir, input, encoding: 'utf8', windowsHide: true, shell: false, env });
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      assert.equal(ran.status, 2, ran.stderr);
      assert.match(ran.stderr, /QCR-A001/);
      return ms;
    });
    const best = Math.min(...runs);
    t.diagnostic(`${grammar}: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${big.text.split('\n').length} lines)`);
    assert.ok(big.text.split('\n').length >= 1000);
    assert.ok(best < LIMIT_MS, `best of ${RUNS} cold runs was ${Math.round(best)} ms`);
  });
}

test('the post-edit review of one file loads only the grammar of that file', async (t) => {
  const { reviewEditedFile } = await import('../dist/commands/hook.js');
  const { createTreeSitterService, resolveConfig } = await import('../dist/index.js');
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-hook-grammar-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const big of Object.values(BIG_FILES)) {
    fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'tests', big.name), big.text);
  }
  const config = resolveConfig({}).config;
  for (const [grammar, big] of Object.entries(BIG_FILES)) {
    const parser = createTreeSitterService();
    const report = await reviewEditedFile(dir, `tests/${big.name}`, config, parser);
    assert.deepEqual([report.files.map((file) => file.file), parser.loadedGrammars()], [[`tests/${big.name}`], [grammar]]);
  }
  assert.equal(await reviewEditedFile(dir, 'README.md', config), null);
});
