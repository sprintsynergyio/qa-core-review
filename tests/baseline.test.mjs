// The baseline file (SPEC.md Section 11.8): existing findings are accepted, and a new finding
// still fails the run. review, ui, the hooks and comment use qa-core-review.baseline.json by
// themselves; `baseline update` and `prune` never apply a baseline to themselves.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { fakeProvider, runCli } from './helpers/fake-llm.mjs';
import { llmProject } from './helpers/llm.mjs';
import { repoRoot, sarifErrors, schemaErrors } from './helpers/schema.mjs';
import { reviewFiles } from './helpers/temp-project.mjs';

const cli = path.join(repoRoot, 'dist', 'cli.js');
const run = (cwd, args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', windowsHide: true, shell: false, env: { ...process.env, NO_COLOR: '1' } });
const { applyBaseline, entriesFrom } = await import(pathToFileURL(path.join(repoRoot, 'dist', 'baseline.js')).href);
const { refreshReport } = await import(pathToFileURL(path.join(repoRoot, 'dist', 'engine', 'summary.js')).href);

const ADDS = "import { test } from 'vitest';\n\ntest('adds an item', () => {\n  cart.add('backpack');\n});\n";
const COUPON = "import { test } from 'vitest';\n\ntest('applies a coupon', () => {\n  cart.apply('SAVE10');\n});\n";
const BASELINE = 'qa-core-review.baseline.json';

function project(t, files = { 'package.json': '{ "devDependencies": { "vitest": "^2.0.0" } }\n', 'tests/cart.test.ts': ADDS }) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-baseline-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  for (const [file, text] of Object.entries(files)) write(file, text);
  const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8');
  return { dir, write, read, report: () => JSON.parse(read('.qa-core/review/report.json')) };
}
const open = (report) => report.findings.filter((finding) => !finding.suppressed && finding.baselined !== true);

test('the baseline file in the root is used by itself: the review passes, says so on one line, and --no-baseline turns it off', (t) => {
  const p = project(t);
  const first = run(p.dir, []);
  assert.equal(first.status, 1);
  assert.equal(first.stdout.includes('accepted by'), false);

  const updated = run(p.dir, ['baseline', 'update']);
  assert.deepEqual([updated.status, updated.stdout, updated.stderr], [0, 'Recorded 1 finding in qa-core-review.baseline.json.\n', '']);
  const file = JSON.parse(p.read(BASELINE));
  assert.deepEqual(file, { version: 1, findings: [{ id: file.findings[0].id, ruleId: 'QCR-A001', file: 'tests/cart.test.ts', test: 'adds an item', evidence: file.findings[0].evidence }] });

  const accepted = run(p.dir, []);
  assert.equal(accepted.status, 0, accepted.stdout);
  // The test keeps its verdict, and its line says which finding the baseline accepted.
  assert.match(accepted.stdout, /\npass {2}tests\/cart\.test\.ts:3 {2}adds an item {2}\(baselined: QCR-A001\)\n/);
  assert.match(accepted.stdout, /\nSummary: 1 pass, 0 review, 0 fail\. 0 errors, 0 warnings, 0 info\. 0 suppressed\.\n1 finding accepted by qa-core-review\.baseline\.json\.\n/);
  assert.equal(run(p.dir, ['--quiet']).stdout, 'Summary: 1 pass, 0 review, 0 fail. 0 errors, 0 warnings, 0 info. 0 suppressed.\n1 finding accepted by qa-core-review.baseline.json.\n');
  const report = p.report();
  assert.deepEqual(schemaErrors('report.schema.json', report), []);
  assert.deepEqual([report.mode.baseline, report.summary.baselined, report.summary.fail, report.findings.map((finding) => finding.baselined)], [BASELINE, 1, 0, [true]]);

  const off = run(p.dir, ['--no-baseline', '--quiet']);
  assert.deepEqual([off.status, off.stdout], [1, 'Summary: 0 pass, 0 review, 1 fail. 1 error, 0 warnings, 0 info. 0 suppressed.\n']);
  assert.equal(p.report().mode.baseline, undefined);
  assert.equal(p.report().findings[0].baselined, undefined);
  const both = run(p.dir, ['--no-baseline', '--baseline', BASELINE]);
  assert.deepEqual([both.status, both.stderr], [2, 'qa-core-review: use --baseline or --no-baseline, not both\nRun qa-core-review --help\n']);
});

test('a new finding still fails; moved lines and the same finding written again are told apart', (t) => {
  const p = project(t, {
    'pyproject.toml': '[tool.pytest.ini_options]\n',
    'tests/test_cart.py': 'import time\n\n\ndef test_total():\n    time.sleep(2)\n    time.sleep(2)\n    assert total() == 10\n',
  });
  assert.equal(run(p.dir, ['baseline', 'update']).stdout, 'Recorded 2 findings in qa-core-review.baseline.json.\n');
  assert.equal(run(p.dir, ['--fail-on', 'warn']).status, 0);

  // Lines moved: new lines above the test change no id.
  p.write('tests/test_cart.py', `"""Cart tests."""\nimport time\n\n# A comment\n\n\ndef test_total():\n    time.sleep(2)\n    time.sleep(2)\n    assert total() == 10\n`);
  const moved = run(p.dir, ['--fail-on', 'warn', '--quiet']);
  assert.deepEqual([moved.status, moved.stdout], [0, 'Summary: 1 pass, 0 review, 0 fail. 0 errors, 0 warnings, 0 info. 0 suppressed.\n2 findings accepted by qa-core-review.baseline.json.\n']);

  // The same sleep a third time: exactly one finding is new.
  p.write('tests/test_cart.py', 'import time\n\n\ndef test_total():\n    time.sleep(2)\n    time.sleep(2)\n    time.sleep(2)\n    assert total() == 10\n');
  const third = run(p.dir, ['--fail-on', 'warn']);
  assert.equal(third.status, 1);
  assert.deepEqual(open(p.report()).map((finding) => [finding.ruleId, finding.location.startLine]), [['QCR-W001', 7]]);
  assert.equal(p.report().summary.baselined, 2);

  // A Python file that is new.
  p.write('tests/test_coupon.py', 'def test_coupon():\n    apply("SAVE10")\n');
  assert.equal(run(p.dir, []).status, 1);
  assert.deepEqual(open(p.report()).filter((finding) => finding.severity === 'error').map((finding) => [finding.ruleId, finding.location.file]), [['QCR-A001', 'tests/test_coupon.py']]);
});

test('a renamed file or a renamed test makes its findings new again', (t) => {
  const p = project(t);
  run(p.dir, ['baseline', 'update']);
  p.write('tests/cart.test.ts', ADDS.replace("'adds an item'", "'adds one item'"));
  assert.equal(run(p.dir, []).status, 1);
  fs.rmSync(path.join(p.dir, 'tests', 'cart.test.ts'));
  p.write('tests/basket.test.ts', ADDS);
  assert.equal(run(p.dir, []).status, 1);
  assert.deepEqual(open(p.report()).map((finding) => finding.location.file), ['tests/basket.test.ts']);
});

test('update twice gives the same bytes, and neither update nor prune applies the baseline to itself', (t) => {
  const p = project(t);
  p.write('tests/coupon.test.ts', COUPON);
  run(p.dir, ['baseline', 'update']);
  const once = p.read(BASELINE);
  assert.equal(run(p.dir, ['baseline', 'update']).stdout, 'Recorded 2 findings in qa-core-review.baseline.json.\n');
  assert.equal(p.read(BASELINE), once);
  assert.equal(p.report().mode.baseline, undefined);
  assert.equal(run(p.dir, ['baseline', 'prune']).stdout, 'Removed 0 findings that are no longer reported. 2 remain in qa-core-review.baseline.json.\n');
  assert.equal(p.read(BASELINE), once);
  assert.equal(p.report().mode.baseline, undefined);
});

test('prune drops findings that are gone and does not accept a new one', (t) => {
  const p = project(t);
  run(p.dir, ['baseline', 'update']);
  fs.rmSync(path.join(p.dir, 'tests', 'cart.test.ts'));
  p.write('tests/coupon.test.ts', COUPON);
  const pruned = run(p.dir, ['baseline', 'prune']);
  assert.deepEqual([pruned.status, pruned.stdout], [0, 'Removed 1 finding that is no longer reported. 0 remain in qa-core-review.baseline.json.\n']);
  assert.deepEqual(JSON.parse(p.read(BASELINE)).findings, []);
  assert.equal(run(p.dir, []).status, 1);
});

test('update and prune refuse paths and the flags that would record part of the project, and change no file', (t) => {
  const p = project(t);
  run(p.dir, ['baseline', 'update']);
  const before = p.read(BASELINE);
  const cases = [
    [['update', 'tests/cart.test.ts'], 'baseline update reviews the whole project and takes no paths (got "tests/cart.test.ts")'],
    [['prune', 'tests'], 'baseline prune reviews the whole project and takes no paths (got "tests")'],
    [['update', '--diff', 'HEAD'], 'baseline update records the findings of the whole project, so it does not take --diff'],
    [['prune', '--diff', 'HEAD'], 'baseline prune records the findings of the whole project, so it does not take --diff'],
    [['update', '--staged'], 'baseline update records the findings of the whole project, so it does not take --staged'],
    [['prune', '--rules', 'QCR-A001'], 'baseline prune records the findings of the whole project, so it does not take --rules'],
    [['update', '--disable', 'QCR-A001'], 'baseline update records the findings of the whole project, so it does not take --disable'],
    [['update', '--language', 'python'], 'baseline update records the findings of the whole project, so it does not take --language'],
    [['prune', '--framework', 'pytest'], 'baseline prune records the findings of the whole project, so it does not take --framework'],
    [['update', '--llm', 'anthropic'], 'baseline update records static findings only, so it does not take --llm'],
    [['update', '--llm-model', 'some-model'], 'baseline update records static findings only, so it does not take --llm-model'],
    [['update', '--quiet'], "Unknown option '--quiet'"],
    [['refresh'], 'baseline needs update or prune, not "refresh"'],
    [[], 'baseline needs update or prune'],
  ];
  for (const [args, message] of cases) {
    const ran = run(p.dir, ['baseline', ...args]);
    assert.deepEqual([ran.status, ran.stdout, ran.stderr], [2, '', `qa-core-review: ${message}\nRun qa-core-review baseline --help\n`], args.join(' '));
  }
  assert.equal(p.read(BASELINE), before);
  const help = run(p.dir, ['baseline', '--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^Usage: qa-core-review baseline update \[flags\]\n {7}qa-core-review baseline prune \[flags\]\n/);
  assert.equal(/\[paths|--diff, --staged, --language/.test(help.stdout.split('Flags:')[1].split('\n\n')[0]), false);
});

test('update records static findings only, also when the config turns LLM mode on, and sends nothing', (t) => {
  const p = project(t);
  p.write('qa-core-review.config.json', '{ "llm": { "mode": "anthropic" } }\n');
  const ran = spawnSync(process.execPath, [cli, 'baseline', 'update'], { cwd: p.dir, encoding: 'utf8', env: { ...process.env, ANTHROPIC_API_KEY: '', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' } });
  assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, 'Recorded 1 finding in qa-core-review.baseline.json.\n', '']);
  assert.equal(p.report().mode.llm, 'off');
});

test('--baseline: a path with backslashes, an absolute path outside the root, and files that cannot be used', (t) => {
  const p = project(t);
  assert.equal(run(p.dir, ['baseline', 'update', '--baseline', 'baselines\\qa.json']).stdout, 'Recorded 1 finding in baselines/qa.json.\n');
  assert.ok(fs.existsSync(path.join(p.dir, 'baselines', 'qa.json')));
  assert.equal(run(p.dir, ['--baseline', 'baselines\\qa.json']).status, 0);
  assert.equal(p.report().mode.baseline, 'baselines/qa.json');
  // No default file here, so a plain review fails.
  assert.equal(run(p.dir, []).status, 1);

  const outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-baseline-outside-')));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  const absolute = path.join(outside, 'accepted.json');
  const shown = absolute.split(path.sep).join('/');
  assert.equal(run(p.dir, ['baseline', 'update', '--baseline', absolute]).stdout, `Recorded 1 finding in ${shown}.\n`);
  const ran = run(p.dir, ['--baseline', absolute]);
  assert.equal(ran.status, 0);
  assert.match(ran.stdout, new RegExp(`\\n1 finding accepted by ${shown.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.\\n`));
  assert.equal(p.report().mode.baseline, shown);

  const missing = run(p.dir, ['--baseline', 'missing.json']);
  assert.equal(missing.status, 2);
  assert.equal(missing.stderr, 'qa-core-review: no baseline file at missing.json. Record the current findings with: qa-core-review baseline update --baseline missing.json\nRun qa-core-review --help\n');
  p.write('notes.json', '{}\n');
  assert.match(run(p.dir, ['--baseline', 'notes.json']).stderr, /^qa-core-review: the baseline file notes\.json must be \{ "version": 1/);
  // A default file that is broken is an error too, and so is a missing file for prune.
  p.write(BASELINE, 'not json');
  const broken = run(p.dir, []);
  assert.deepEqual([broken.status, broken.stderr], [2, 'qa-core-review: the baseline file qa-core-review.baseline.json is not JSON.\nRun qa-core-review --help\n']);
  assert.equal(run(p.dir, ['--no-baseline']).status, 1);
  assert.match(run(p.dir, ['baseline', 'prune', '--baseline', 'missing.json']).stderr, /^qa-core-review: no baseline file at missing\.json\.\nRun qa-core-review baseline --help\n$/);
});

test('Markdown and SARIF: a count line, a folded list, and SARIF results with an external suppression', (t) => {
  const p = project(t);
  run(p.dir, ['baseline', 'update']);
  p.write('tests/coupon.test.ts', COUPON);
  const markdown = run(p.dir, ['--stdout', 'markdown']).stdout;
  assert.match(markdown, /\n\| fail \| `tests\/coupon\.test\.ts:3` \| TS \| applies a coupon \| QCR-A001 \|\n\n1 finding accepted by `qa-core-review\.baseline\.json`\. They are not in the table and do not change a verdict\.\n/);
  assert.match(markdown, /\n<details>\n<summary>Accepted by baseline: 1 test or file<\/summary>\n\n- `tests\/cart\.test\.ts:3` adds an item: QCR-A001\n\n<\/details>\n/);

  const sarif = JSON.parse(run(p.dir, ['--stdout', 'sarif']).stdout);
  assert.deepEqual(sarifErrors(sarif), []);
  assert.deepEqual(sarif.runs[0].results.map((result) => [result.locations[0].physicalLocation.artifactLocation.uri, result.suppressions ?? null]), [
    ['tests/cart.test.ts', [{ kind: 'external', justification: 'baseline' }]],
    ['tests/coupon.test.ts', null],
  ]);
});

test('the summary counts baselined findings again after a later stage changes the findings', async () => {
  const { report } = await reviewFiles({ 'tests/cart.test.ts': ADDS, 'tests/coupon.test.ts': COUPON }, { dependencies: { vitest: '2.0.0' } });
  const [first] = entriesFrom(report);
  applyBaseline(report, { version: 1, findings: [first] }, BASELINE);
  assert.deepEqual([report.summary.baselined, report.summary.errors, report.summary.fail], [1, 1, 1]);
  // What the LLM review does: add a finding, then refresh.
  report.findings.push({ ...report.findings[1], id: '0123456789abcdef', source: 'llm', baselined: undefined });
  refreshReport(report);
  assert.deepEqual([report.summary.baselined, report.summary.errors], [1, 2]);
  // Applying the same file again gives the same marks, and a finding the file no longer has is open again.
  applyBaseline(report, { version: 1, findings: [] }, BASELINE);
  assert.deepEqual([report.summary.baselined, report.summary.errors, report.findings.map((finding) => finding.baselined)], [0, 3, [false, false, false]]);
});

test('LLM mode: the baseline is applied after the LLM review, so its findings are matched and counted too', async (t) => {
  const dir = llmProject(t);
  const update = await runCli(['baseline', 'update'], dir);
  assert.equal(update.status, 0, update.stderr);
  const fake = await fakeProvider(t);
  const result = await runCli(['--llm', 'anthropic', '--yes-send-code', '--fail-on', 'warn', '--quiet'], dir, fake.env);
  const report = JSON.parse(fs.readFileSync(path.join(dir, '.qa-core', 'review', 'report.json'), 'utf8'));
  assert.deepEqual(schemaErrors('report.schema.json', report), []);
  const statics = report.findings.filter((finding) => finding.source === 'static' && !finding.suppressed);
  const llm = report.findings.filter((finding) => finding.source === 'llm');
  assert.ok(llm.length > 0);
  // Every static finding but QCR-X003, which the LLM review takes out for the files it reads, was recorded.
  assert.deepEqual(statics.filter((finding) => finding.baselined !== true).map((finding) => finding.ruleId), []);
  assert.deepEqual(llm.map((finding) => finding.baselined), llm.map(() => false));
  assert.equal(report.summary.baselined, statics.length);
  assert.equal(result.status, 1);
  assert.match(result.stdout, new RegExp(`\\n${statics.length} findings accepted by qa-core-review\\.baseline\\.json\\.\\n$`));
});
