// Patches on findings: a local edit the rule can name, shown on the review page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { resolveConfig, runReview } from '../dist/index.js';
import { patchRows as pageRows } from '../ui/app.js';
import { patchRows } from '../dist/report/patches.js';

function project(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-patch-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

const review = (dir) => runReview({ root: dir, config: resolveConfig({ rules: { 'QCR-N001': 'off' } }).config, git: false });

test('a focused test still fails, and the finding carries a patch that removes .only', async (t) => {
  const dir = project(t, {
    'tests/cart.test.ts': "import { test, expect } from 'vitest';\n\ntest.only('adds an item', () => {\n  expect(cart.size()).toBe(1);\n});\n",
  });
  const { report } = await review(dir);
  const finding = report.findings.find((entry) => entry.ruleId === 'QCR-F001');
  assert.ok(finding);
  assert.match(finding.patch, /^-test\.only\('adds an item'/m);
  assert.match(finding.patch, /^\+test\('adds an item'/m);
  assert.equal(report.summary.fail, 1);
  const rows = patchRows(finding.patch);
  assert.deepEqual(pageRows(finding.patch), rows);
  assert.ok(rows.some((row) => row.kind === 'del' && row.text.includes('test.only')));
  assert.ok(rows.some((row) => row.kind === 'add' && row.text.includes("test('adds an item'")));
});

test('a line that is only a fixed sleep is deleted in the patch, and a test with no mechanical edit has none', async (t) => {
  const dir = project(t, {
    'tests/wait.test.ts': "import { test, expect } from 'vitest';\n\ntest('adds an item', async () => {\n  await page.waitForTimeout(3000);\n  expect(cart.size()).toBe(1);\n});\n",
    'tests/empty.test.ts': "import { test } from 'vitest';\n\ntest('opens the shop', () => {\n  cart.open();\n});\n",
  });
  const { report } = await review(dir);
  const wait = report.findings.find((entry) => entry.ruleId === 'QCR-W001');
  const missing = report.findings.find((entry) => entry.ruleId === 'QCR-A001');
  assert.ok(wait?.patch?.includes('-  await page.waitForTimeout(3000);'));
  assert.deepEqual(patchRows(wait.patch).filter((row) => row.kind === 'add'), []);
  assert.equal(missing.patch, undefined);
  assert.equal(report.summary.errors > 0, true);
});

test('an unawaited expect gets await in the patch', async (t) => {
  const dir = project(t, {
    'tests/visible.test.ts': "import { test, expect } from '@playwright/test';\n\ntest('shows the title', async ({ page }) => {\n  expect(page.getByText('Products')).toBeVisible();\n});\n",
  });
  const { report } = await review(dir);
  const finding = report.findings.find((entry) => entry.ruleId === 'QCR-A003' && /await/i.test(entry.message));
  assert.ok(finding?.patch);
  assert.match(finding.patch, /^\+  await expect\(page\.getByText\('Products'\)\)\.toBeVisible\(\);/m);
});
