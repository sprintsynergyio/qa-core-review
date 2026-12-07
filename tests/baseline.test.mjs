// The baseline file: existing findings are accepted, and a new finding still fails the run.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { repoRoot, schemaErrors } from './helpers/schema.mjs';

const cli = path.join(repoRoot, 'dist', 'cli.js');
const run = (cwd, args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', windowsHide: true, shell: false });

const ADDS = "import { test } from 'vitest';\n\ntest('adds an item', () => {\n  cart.add('backpack');\n});\n";
const COUPON = "import { test } from 'vitest';\n\ntest('applies a coupon', () => {\n  cart.apply('SAVE10');\n});\n";

function project(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-baseline-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'tests'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{ "devDependencies": { "vitest": "^2.0.0" } }\n');
  fs.writeFileSync(path.join(dir, 'tests', 'cart.test.ts'), ADDS);
  return dir;
}

test('a review with no baseline fails on the current finding, and update then makes that review pass', (t) => {
  const dir = project(t);
  const first = run(dir, ['--quiet']);
  assert.equal(first.status, 1);
  assert.match(first.stdout, /1 error/);
  assert.equal(first.stdout.includes('baselined'), false);

  const updated = run(dir, ['baseline', 'update']);
  assert.equal(updated.status, 0);
  assert.match(updated.stdout, /^Recorded \d+ findings? in qa-core-review\.baseline\.json\.\n$/);
  const file = JSON.parse(fs.readFileSync(path.join(dir, 'qa-core-review.baseline.json'), 'utf8'));
  assert.equal(file.version, 1);
  assert.ok(file.findings.some((entry) => entry.ruleId === 'QCR-A001' && entry.file === 'tests/cart.test.ts' && entry.test === 'adds an item'));

  const accepted = run(dir, ['--quiet', '--baseline', 'qa-core-review.baseline.json']);
  assert.equal(accepted.status, 0);
  assert.match(accepted.stdout, /0 errors, 0 warnings, 0 info\. 0 suppressed\. \d+ baselined\./);
  const report = JSON.parse(fs.readFileSync(path.join(dir, '.qa-core', 'review', 'report.json'), 'utf8'));
  assert.deepEqual(schemaErrors('report.schema.json', report), []);
  assert.equal(report.mode.baseline, 'qa-core-review.baseline.json');
  assert.ok(report.summary.baselined > 0);
  assert.ok(report.findings.some((finding) => finding.ruleId === 'QCR-A001' && finding.baselined === true));
  assert.equal(report.summary.fail, 0);
});

test('a finding that is not in the baseline still fails the run', (t) => {
  const dir = project(t);
  assert.equal(run(dir, ['baseline', 'update']).status, 0);
  fs.writeFileSync(path.join(dir, 'tests', 'coupon.test.ts'), COUPON);
  const ran = run(dir, ['--quiet', '--baseline', 'qa-core-review.baseline.json']);
  assert.equal(ran.status, 1);
  assert.match(ran.stdout, /1 error/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, '.qa-core', 'review', 'report.json'), 'utf8'));
  const open = report.findings.filter((finding) => finding.baselined !== true && !finding.suppressed && finding.severity === 'error');
  assert.deepEqual(open.map((finding) => [finding.ruleId, finding.location.file]), [['QCR-A001', 'tests/coupon.test.ts']]);
});

test('prune drops findings that are gone and does not accept a new one', (t) => {
  const dir = project(t);
  assert.equal(run(dir, ['baseline', 'update']).status, 0);
  fs.rmSync(path.join(dir, 'tests', 'cart.test.ts'));
  fs.writeFileSync(path.join(dir, 'tests', 'coupon.test.ts'), COUPON);
  const pruned = run(dir, ['baseline', 'prune']);
  assert.equal(pruned.status, 0);
  assert.match(pruned.stdout, /^Removed \d+ findings? that (?:is|are) no longer reported\. 0 remain in qa-core-review\.baseline\.json\.\n$/);
  const file = JSON.parse(fs.readFileSync(path.join(dir, 'qa-core-review.baseline.json'), 'utf8'));
  assert.deepEqual(file.findings, []);
  assert.equal(run(dir, ['--quiet', '--baseline', 'qa-core-review.baseline.json']).status, 1);
});

test('a missing baseline file and a file that is not a baseline exit 2', (t) => {
  const dir = project(t);
  const missing = run(dir, ['--baseline', 'missing.json']);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /no baseline file at missing\.json/);
  assert.match(missing.stderr, /baseline update --baseline missing\.json/);
  fs.writeFileSync(path.join(dir, 'notes.json'), '{}\n');
  const bad = run(dir, ['--baseline', 'notes.json']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /must be \{ "version": 1/);
  const prune = run(dir, ['baseline', 'prune', '--baseline', 'missing.json']);
  assert.equal(prune.status, 2);
  assert.match(prune.stderr, /no baseline file/);
});

test('baseline --help prints the two commands', () => {
  const ran = run(repoRoot, ['baseline', '--help']);
  assert.equal(ran.status, 0);
  assert.match(ran.stdout, /baseline update/);
  assert.match(ran.stdout, /baseline prune/);
});
