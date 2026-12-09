// Rule evals (SPEC.md Section 17.5): reviews the files in evals/corpus and compares the
// findings with the labels in evals/labels.json, which were written by hand.
//
// Every folder evals/corpus/<language>/<framework>/ is a small project of its own and is
// reviewed on its own, with the default config. A finding and a label match when the file,
// the rule and the line are the same.
//
// Output: precision and recall per rule and per language, and overall. The run fails when, in a
// Tier 1 or Tier 2 language,
//   - the findings of a rule that are errors have precision below 0.95,
//   - the findings of a rule that are warnings have precision below 0.85,
//   - a rule whose default level is error has recall below 0.85,
// or when a Tier 3 file gives anything but QCR-X003, a review crashes, a corpus folder has fewer
// files than Section 17.5 asks for, or a test file has no label entry.
//
// Precision is gated by the level of each finding, not of its rule: some rules have a case that
// is a hint (info, low confidence), and a hint does not fail a build or ask for a review. Hints
// that match no label are counted in the "hints" column and listed by --details. Recall counts
// every label.
//
// evals/known-gaps.json lists the checks that are below their threshold today, each with the
// value it has and the reason. Such a check is printed as a known gap and does not fail the run,
// as long as it is no worse than the value on file. An entry whose check passes again must be
// taken out, so the list cannot go stale.
//
// Usage: node evals/run.mjs [--details] [--labels <file>] [--gaps <file>]
//   --details lists every miss and every extra finding. The other two name another labels file
//   or known gaps file than the ones next to this script. The tests use them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtinRules, resolveConfig, runReview } from '../dist/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const corpus = path.join(here, 'corpus');
const details = process.argv.includes('--details');
const option = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : path.join(here, fallback));

const LANGUAGES = { typescript: 'TypeScript/JavaScript', python: 'Python', java: 'Java', robot: 'Robot Framework', go: 'Go', ruby: 'Ruby', csharp: 'C#', php: 'PHP', kotlin: 'Kotlin', gherkin: 'Gherkin', postman: 'Postman', perf: 'Performance (k6, JMeter)' };
/** The smallest number of test files per folder (Section 17.5). */
const MINIMUM_FILES = {
  typescript: { playwright: 10, cypress: 5, jest: 6, vitest: 6, mocha: 4, webdriverio: 4 },
  python: { pytest: 8, unittest: 4, 'playwright-python': 5, selenium: 5 },
  java: { junit5: 6, junit4: 3, testng: 4, selenium: 5, restassured: 5 },
  ruby: { rspec: 8, capybara: 8 },
  robot: { robot: 30 },
  go: { 'go-testing': 8, testify: 8 },
  csharp: { nunit: 8, xunit: 8, mstest: 8, 'playwright-dotnet': 8 },
  php: { phpunit: 8, laravel: 4, selenium: 4 },
  kotlin: { junit5: 8, kotest: 8 },
  // Gherkin counts feature files, 12 in all: Section 17.5 asks for 8 per Tier 2 adapter, and the brief for 12 over the step definition languages.
  gherkin: { 'cucumber-js': 5, 'playwright-bdd': 2, behave: 3, 'pytest-bdd': 2, 'cucumber-jvm': 3, 'cucumber-ruby': 4, reqnroll: 3, specflow: 2, mixed: 1 },
  postman: { postman: 12 },
  generic: { scala: 1, rust: 1, swift: 1 },
  perf: { k6: 12, jmeter: 8 },
};
const THRESHOLDS = { error: { precision: 0.95, recall: 0.85 }, warn: { precision: 0.85, recall: null }, info: { precision: null, recall: null } };

const labels = JSON.parse(fs.readFileSync(option('--labels', 'labels.json'), 'utf8')).files;
const knownGaps = JSON.parse(fs.readFileSync(option('--gaps', 'known-gaps.json'), 'utf8')).gaps;
const severityOf = Object.fromEntries(builtinRules.map((rule) => [rule.id, rule.defaultSeverity]));
const ratio = (part, whole) => (whole === 0 ? null : part / whole);
const show = (value) => (value === null ? '   -' : value.toFixed(2));
const problems = [];

/** One count per language and rule. */
const counts = new Map();
const countOf = (language, rule) => {
  const key = `${language} ${rule}`;
  if (!counts.has(key)) counts.set(key, { language, rule, tp: 0, fp: 0, fn: 0, error: { tp: 0, fp: 0 }, warn: { tp: 0, fp: 0 }, info: { tp: 0, fp: 0 } });
  return counts.get(key);
};
const notes = [];
const seen = new Set();

for (const [language, folders] of Object.entries(MINIMUM_FILES)) {
  for (const [framework, minimum] of Object.entries(folders)) {
    const prefix = `${language}/${framework}/`;
    const expected = Object.keys(labels).filter((file) => file.startsWith(prefix));
    if (expected.length < minimum) problems.push(`${prefix} has ${expected.length} labelled files, Section 17.5 asks for ${minimum}`);
    let report;
    try {
      ({ report } = await runReview({ root: path.join(corpus, language, framework), config: resolveConfig({}).config, git: false }));
    } catch (error) {
      problems.push(`${prefix} the review crashed: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    for (const file of expected) {
      seen.add(file);
      const name = file.slice(prefix.length);
      if (!report.files.some((entry) => entry.file === name)) problems.push(`${file} is labelled but was not reviewed`);
      const wanted = labels[file].map((label) => `${label.rule}@${label.line}`);
      const found = report.findings.filter((finding) => finding.location.file === name && !finding.suppressed).map((finding) => `${finding.ruleId}@${finding.location.startLine}`);
      for (const key of new Set([...wanted, ...found])) {
        const rule = key.split('@')[0];
        const count = countOf(language, rule);
        const here = report.findings.filter((finding) => finding.location.file === name && !finding.suppressed && `${finding.ruleId}@${finding.location.startLine}` === key);
        const hits = Math.min(wanted.filter((entry) => entry === key).length, here.length);
        count.tp += hits;
        count.fn += wanted.filter((entry) => entry === key).length - hits;
        count.fp += here.length - hits;
        here.forEach((finding, index) => { count[finding.severity][index < hits ? 'tp' : 'fp'] += 1; });
        if (hits === 0 && wanted.includes(key)) notes.push(`missed  ${file}:${key.split('@')[1]}  ${rule}`);
        for (const finding of here.slice(hits)) notes.push(`extra   ${file}:${key.split('@')[1]}  ${rule} (${finding.severity})  ${finding.message}`);
      }
      if (language === 'generic' && found.some((key) => !key.startsWith('QCR-X003@'))) problems.push(`${file} is a Tier 3 file and gave ${found.join(', ')}; only QCR-X003 is allowed`);
    }
    // A test file in the folder with no entry in labels.json would be reviewed and never compared.
    for (const entry of report.files) {
      if (entry.tests.length > 0 && !(`${prefix}${entry.file}` in labels)) problems.push(`${prefix}${entry.file} has tests and no entry in evals/labels.json`);
    }
  }
}
for (const file of Object.keys(labels)) if (!seen.has(file)) problems.push(`${file} is in evals/labels.json and in no corpus folder that is reviewed`);

const line = (label, { tp, fp, fn, hints }, severity, gate) => {
  const precision = ratio(tp, tp + fp);
  const recall = ratio(tp, tp + fn);
  return `  ${label.padEnd(10)} ${severity.padEnd(6)} ${String(tp + fn).padStart(8)} ${String(tp + fp).padStart(6)} ${String(tp).padStart(4)} ${String(fp).padStart(4)} ${String(fn).padStart(4)} ${String(hints).padStart(6)}    ${show(precision)}   ${show(recall)}  ${gate}`.trimEnd();
};
const HEADER = `  ${'rule'.padEnd(10)} ${'level'.padEnd(6)} labelled  found   tp   fp   fn  hints  precision recall`;
const total = { tp: 0, fp: 0, fn: 0, hints: 0 };
const usedGaps = new Set();
const gapNotes = [];
/** A check below its threshold fails the run, unless evals/known-gaps.json lists it with a value that is no better than today's. */
function below(language, title, rule, metric, value, limit) {
  const gap = knownGaps.find((entry) => entry.language === language && entry.rule === rule && entry.metric === metric);
  if (gap && value + 0.005 >= gap.value) {
    usedGaps.add(gap);
    gapNotes.push(`${title}: ${rule} ${metric} is ${value.toFixed(2)}, the threshold is ${limit}. ${gap.reason}`);
    return `known gap: ${metric} below ${limit}`;
  }
  problems.push(`${title}: ${rule} has ${metric} ${value.toFixed(2)}, below ${limit}${gap ? ` and below the ${gap.value} in evals/known-gaps.json` : ''}`);
  return `FAIL: ${metric} below ${limit}`;
}

for (const [language, title] of [...Object.entries(LANGUAGES), ['generic', 'Generic (Tier 3)']]) {
  const rows = [...counts.values()].filter((count) => count.language === language).sort((a, b) => builtinRules.findIndex((rule) => rule.id === a.rule) - builtinRules.findIndex((rule) => rule.id === b.rule));
  const files = Object.keys(labels).filter((file) => file.startsWith(`${language}/`)).length;
  console.log(`\n${title} (${files} files)\n${HEADER}`);
  const sum = { tp: 0, fp: 0, fn: 0, hints: 0 };
  for (const row of rows) {
    const severity = severityOf[row.rule] ?? 'info';
    // What the columns show: the findings that are errors or warnings. Hints that match no label are counted apart.
    const shown = { tp: row.tp, fp: row.fp - row.info.fp, fn: row.fn, hints: row.info.fp };
    const low = [];
    if (language !== 'generic') {
      for (const level of ['error', 'warn']) {
        const precision = ratio(row[level].tp, row[level].tp + row[level].fp);
        if (precision !== null && precision < THRESHOLDS[level].precision) low.push(below(language, title, row.rule, `precision of ${level} findings`, precision, THRESHOLDS[level].precision));
      }
      const recall = ratio(row.tp, row.tp + row.fn);
      if (severity === 'error' && recall !== null && recall < THRESHOLDS.error.recall) low.push(below(language, title, row.rule, 'recall', recall, THRESHOLDS.error.recall));
    }
    console.log(line(row.rule, shown, severity, low.length > 0 ? low.join(', ') : language === 'generic' || severity === 'info' ? '' : 'ok'));
    for (const key of ['tp', 'fp', 'fn', 'hints']) { sum[key] += shown[key]; total[key] += shown[key]; }
  }
  console.log(line('all rules', sum, '', ''));
}
console.log(`\nOverall (${Object.keys(labels).length} files)\n${HEADER}\n${line('all rules', total, '', '')}`);
console.log(`  With the ${total.hints} hints that match no label counted as false positives: precision ${show(ratio(total.tp, total.tp + total.fp + total.hints)).trim()}.`);

if (details) console.log(`\nMisses and extra findings (${notes.length}):\n${notes.sort().map((note) => `  ${note}`).join('\n')}`);
else if (notes.length > 0) console.log(`\n${notes.length} labels were missed or findings were extra. Run "node evals/run.mjs --details" to list them.`);

for (const gap of knownGaps) if (!usedGaps.has(gap)) problems.push(`evals/known-gaps.json lists ${gap.language} ${gap.rule} ${gap.metric}, and that check passes now. Take the entry out.`);
if (gapNotes.length > 0) console.log(`\nKnown gaps, below their threshold and accepted for now (evals/known-gaps.json):\n${gapNotes.map((note) => `  - ${note}`).join('\n')}`);

if (problems.length > 0) {
  console.error(`\nEval failed:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
  process.exit(1);
}
console.log(gapNotes.length > 0
  ? `\nEval ok, with ${gapNotes.length} known ${gapNotes.length === 1 ? 'gap' : 'gaps'}. Every other check meets its threshold: error findings 0.95 precision, warn findings 0.85 precision, error rules 0.85 recall.`
  : '\nEval ok: error findings have precision of at least 0.95, warn findings of at least 0.85, and every error rule has recall of at least 0.85, in each Tier 1 and Tier 2 language.');
