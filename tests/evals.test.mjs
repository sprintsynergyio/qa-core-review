// Tests for the rule evals (evals/run.mjs) and the example projects (SPEC.md Section 17.5 and Milestone 16).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { builtinRules, resolveConfig, runReview } from '../dist/index.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const evals = path.join(root, 'evals');
const labels = JSON.parse(fs.readFileSync(path.join(evals, 'labels.json'), 'utf8')).files;
const gaps = JSON.parse(fs.readFileSync(path.join(evals, 'known-gaps.json'), 'utf8')).gaps;

/** The counts of SPEC.md Section 17.5. */
const MINIMUM = {
  typescript: { playwright: 10, cypress: 5, jest: 6, vitest: 6, mocha: 4, webdriverio: 4 },
  python: { pytest: 8, unittest: 4, 'playwright-python': 5, selenium: 5 },
  java: { junit5: 6, junit4: 3, testng: 4, selenium: 5, restassured: 5 },
  generic: { scala: 1, rust: 1, swift: 1 },
  ruby: { rspec: 8, capybara: 8 },
  robot: { robot: 30 },
  go: { 'go-testing': 8, testify: 8 },
  csharp: { nunit: 8, xunit: 8, mstest: 8, 'playwright-dotnet': 8 },
  php: { phpunit: 8, laravel: 4, selenium: 4 },
  kotlin: { junit5: 8, kotest: 8 },
  postman: { postman: 12 },
  perf: { k6: 12, jmeter: 8 },
};

const node = (...args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', windowsHide: true, shell: false });

/** Every file under `dir`, as paths with `/`. */
function filesUnder(dir) {
  return fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name).split(path.sep).join('/'));
}

function inTemp(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-evals-'));
  try {
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('the corpus has the files Section 17.5 asks for, in every language and framework', () => {
  for (const [language, folders] of Object.entries(MINIMUM)) {
    for (const [framework, minimum] of Object.entries(folders)) {
      const count = Object.keys(labels).filter((file) => file.startsWith(`${language}/${framework}/`)).length;
      assert.ok(count >= minimum, `${language}/${framework} has ${count} labelled files, the spec asks for ${minimum}`);
    }
  }
});

test('every label names a corpus file, a line inside it and a rule that exists', () => {
  const ids = new Set(builtinRules.map((rule) => rule.id));
  for (const [file, expected] of Object.entries(labels)) {
    const full = path.join(evals, 'corpus', file);
    assert.ok(fs.existsSync(full), `${file} is in labels.json and not in evals/corpus`);
    const lines = fs.readFileSync(full, 'utf8').split('\n').length;
    for (const label of expected) {
      assert.ok(ids.has(label.rule), `${file}: ${label.rule} is not a rule`);
      assert.ok(Number.isInteger(label.line) && label.line >= 1 && label.line <= lines, `${file}: line ${label.line} is outside the file`);
    }
  }
});

test('the corpus is not only bad tests: in each Tier 1 language, Ruby, PHP and Kotlin at least a third of the tests carry no label', async () => {
  for (const language of ['typescript', 'python', 'java', 'ruby', 'php', 'kotlin']) {
    let tests = 0;
    let clean = 0;
    for (const framework of Object.keys(MINIMUM[language])) {
      const { models } = await runReview({ root: path.join(evals, 'corpus', language, framework), config: resolveConfig({}).config, git: false });
      for (const model of models) {
        const expected = (labels[`${language}/${framework}/${model.path}`] ?? []).filter((label) => label.rule !== 'QCR-N001');
        for (const one of model.tests) {
          tests += 1;
          if (!expected.some((label) => label.line >= one.span.startLine && label.line <= one.span.endLine)) clean += 1;
        }
      }
    }
    assert.ok(clean * 3 >= tests, `${language}: ${clean} of ${tests} tests carry no label`);
  }
});

test('no corpus file and no example file is a copy of a fixture (manifests such as requirements.txt aside)', () => {
  const code = /\.(ts|js|mjs|cjs|py|java|kt|scala|rs|swift)$/;
  const fixtures = new Set(['fixtures', 'tests/fixtures'].flatMap((dir) => filesUnder(path.join(root, dir))).map((file) => fs.readFileSync(file, 'utf8').trim()));
  for (const dir of ['evals/corpus', 'example-project']) {
    for (const file of filesUnder(path.join(root, dir)).filter((name) => code.test(name))) {
      const text = fs.readFileSync(file, 'utf8').trim();
      assert.ok(text === '' || !fixtures.has(text), `${file} has the same text as a fixture file`);
    }
  }
});

test('the labels carry no marker of the tool: corpus files have no "expect:" comments', () => {
  for (const file of filesUnder(path.join(evals, 'corpus'))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /expect:\s*QCR-|[/#]~\s*QCR-/, `${file} names an expected rule in a comment`);
  }
});

test('the eval run prints precision and recall per rule and per language, and passes', () => {
  const ran = node('evals/run.mjs');
  assert.equal(ran.status, 0, ran.stderr);
  for (const title of ['TypeScript/JavaScript (35 files)', 'Python (22 files)', 'Java (23 files)', 'Robot Framework (49 files)', 'Go (17 files)', 'Ruby (23 files)', 'C# (36 files)', 'PHP (23 files)', 'Kotlin (18 files)', 'Gherkin (25 files)', 'Postman (19 files)', 'Performance (k6, JMeter) (35 files)', 'Generic (Tier 3) (3 files)', 'Overall (328 files)']) {
    assert.ok(ran.stdout.includes(title), `no table for ${title}`);
  }
  assert.match(ran.stdout, /rule\s+level\s+labelled\s+found\s+tp\s+fp\s+fn\s+hints\s+precision recall/);
  assert.match(ran.stdout, /QCR-A001\s+error\s+\d+\s+\d+\s+\d+\s+0\s+0\s+0\s+1\.00\s+1\.00\s+ok/);
  // Every known gap is printed with its numbers and its reason, on every run.
  for (const gap of gaps) {
    assert.ok(ran.stdout.includes(`${gap.rule} ${gap.metric} is ${gap.value.toFixed(2)}`), `the known gap of ${gap.rule} is not printed`);
    assert.ok(ran.stdout.includes(gap.reason));
  }
  assert.match(ran.stdout, gaps.length === 0 ? /Eval ok: error findings/ : new RegExp(`Eval ok, with ${gaps.length} known gap`));
});

test('--details lists every miss and every extra finding with its file and line', () => {
  const ran = node('evals/run.mjs', '--details');
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /Misses and extra findings \(\d+\):/);
  assert.match(ran.stdout, /missed {2}python\/pytest\/tests\/test_price_format\.py:\d+ {2}QCR-D001/);
  assert.match(ran.stdout, /extra {3}\S+:\d+ {2}QCR-\w+ \(info\) {2}\S/);
});

test('the eval run fails when a threshold is missed', () => inTemp((dir) => {
  // Two labels of an error rule are taken out, so two right findings count as wrong ones: precision 0.80.
  const changed = structuredClone(labels);
  const file = 'java/junit5/src/test/java/shop/CartTest.java';
  const before = changed[file].length;
  changed[file] = changed[file].filter((label) => label.rule !== 'QCR-A001');
  assert.ok(before - changed[file].length >= 1, 'the file this test changes has no QCR-A001 label any more');
  fs.writeFileSync(path.join(dir, 'labels.json'), JSON.stringify({ files: changed }));
  const ran = node('evals/run.mjs', '--labels', path.join(dir, 'labels.json'));
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /Eval failed:\n {2}- Java: QCR-A001 has precision of error findings 0\.\d\d, below 0\.95/);
  assert.match(ran.stdout, /QCR-A001\s+error.*FAIL: precision of error findings below 0\.95/);
}));

test('the eval run fails when a label of an error rule is not found: recall', () => inTemp((dir) => {
  const changed = structuredClone(labels);
  const file = 'typescript/jest/src/price-formatter.test.ts';
  changed[file] = [...changed[file], { rule: 'QCR-E001', line: 1 }, { rule: 'QCR-E001', line: 2 }, { rule: 'QCR-E001', line: 3 }];
  fs.writeFileSync(path.join(dir, 'labels.json'), JSON.stringify({ files: changed }));
  const ran = node('evals/run.mjs', '--labels', path.join(dir, 'labels.json'));
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /TypeScript\/JavaScript: QCR-E001 has recall 0\.\d\d, below 0\.85/);
}));

test('the list of known gaps is empty: every threshold is strict', () => {
  assert.deepEqual(gaps, []);
});

test('a known gap is printed and does not fail the run, cannot hide a worse value, and must be taken out when its check passes', () => inTemp((dir) => {
  // Three labels of an error rule that nothing can find: recall of QCR-E001 drops to 5 of 8.
  const changed = structuredClone(labels);
  const target = 'typescript/jest/src/price-formatter.test.ts';
  changed[target] = [...changed[target], { rule: 'QCR-E001', line: 1 }, { rule: 'QCR-E001', line: 2 }, { rule: 'QCR-E001', line: 3 }];
  fs.writeFileSync(path.join(dir, 'labels.json'), JSON.stringify({ files: changed }));
  const file = path.join(dir, 'gaps.json');
  const run = (list) => {
    fs.writeFileSync(file, JSON.stringify({ gaps: list }));
    return node('evals/run.mjs', '--labels', path.join(dir, 'labels.json'), '--gaps', file);
  };
  const gap = { language: 'typescript', rule: 'QCR-E001', metric: 'recall', value: 0.62, reason: 'Three labels that nothing finds.' };

  // On the list with the value it has: printed with its numbers and its reason, and the run passes.
  const known = run([gap]);
  assert.equal(known.status, 0, known.stderr);
  assert.match(known.stdout, /QCR-E001\s+error.*known gap: recall below 0\.85/);
  assert.ok(known.stdout.includes('TypeScript/JavaScript: QCR-E001 recall is 0.63, the threshold is 0.85. Three labels that nothing finds.'));
  assert.match(known.stdout, /Eval ok, with 1 known gap\./);

  // A value on file that is better than today's: the check got worse, so the run fails.
  const worse = run([{ ...gap, value: 0.84 }]);
  assert.equal(worse.status, 1);
  assert.match(worse.stderr, /QCR-E001 has recall 0\.63, below 0\.85 and below the 0\.84 in evals\/known-gaps\.json/);

  // An entry for a check that passes.
  const stale = run([gap, { language: 'java', rule: 'QCR-A001', metric: 'recall', value: 0.5, reason: 'none' }]);
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /lists java QCR-A001 recall, and that check passes now\. Take the entry out\./);
}));

test('the eval run fails on a test file with no label entry and on a label for a file that is not there', () => inTemp((dir) => {
  const changed = structuredClone(labels);
  delete changed['python/pytest/tests/test_cart.py'];
  changed['python/pytest/tests/test_gone.py'] = [];
  fs.writeFileSync(path.join(dir, 'labels.json'), JSON.stringify({ files: changed }));
  const ran = node('evals/run.mjs', '--labels', path.join(dir, 'labels.json'));
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /python\/pytest\/tests\/test_cart\.py has tests and no entry in evals\/labels\.json/);
  assert.match(ran.stderr, /python\/pytest\/tests\/test_gone\.py is labelled but was not reviewed/);
}));

/** The static rules that can apply to a file of the language. QCR-F001 (a focused test) has no form in pytest or JUnit. */
// QCR-X003 is for files with no static adapter, QCR-G001 for Gherkin steps and QCR-K001 for load scripts: the examples have none of them.
const STATIC_RULES = builtinRules.map((rule) => rule.id).filter((id) => id !== 'QCR-X003' && id !== 'QCR-G001' && id !== 'QCR-K001');
const EXPECTED = {
  typescript: STATIC_RULES,
  python: STATIC_RULES.filter((id) => id !== 'QCR-F001'),
  java: STATIC_RULES.filter((id) => id !== 'QCR-F001'),
};

test('the example projects give at least one finding of every static rule in each Tier 1 language', () => inTemp((dir) => {
  const ran = node('dist/cli.js', 'example-project', '--output', dir, '--stdout', 'json');
  assert.equal(ran.status, 1, ran.stderr);
  const report = JSON.parse(ran.stdout);
  assert.deepEqual(Object.keys(report.summary.byLanguage).sort(), ['java', 'python', 'typescript']);
  assert.ok(report.files.every((file) => file.parseStatus === 'ok'), 'an example file was not parsed with its grammar');
  const languageOf = Object.fromEntries(report.files.map((file) => [file.file, file.language]));
  for (const [language, expected] of Object.entries(EXPECTED)) {
    const found = new Set(report.findings.filter((finding) => languageOf[finding.location.file] === language || (language === 'typescript' && languageOf[finding.location.file] === 'javascript')).map((finding) => finding.ruleId));
    assert.deepEqual([...found].sort(), [...expected].sort(), `${language} example`);
  }
  const rulesOf = (file) => new Set(report.findings.filter((finding) => finding.location.file === file).map((finding) => finding.ruleId));
  // The demo file: what an AI wrote for a login test, with the four usual problems.
  const demo = rulesOf('example-project/saucedemo-ts/tests/ai-written.spec.ts');
  for (const rule of ['QCR-W001', 'QCR-A003', 'QCR-S001', 'QCR-F001']) assert.ok(demo.has(rule), `ai-written.spec.ts has no ${rule}`);
  assert.ok(rulesOf('example-project/python/tests/test_checkout.py').has('QCR-E001'), 'the swallowed assertion of the Python example is not found');
}));

test('the example projects and the corpus are not part of the npm package', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(!pkg.files.some((entry) => /^(evals|example-project)/.test(entry)), 'package.json "files" lists evals or example-project');
});
