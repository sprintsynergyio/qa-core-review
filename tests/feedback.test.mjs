// The feedback prompt (SPEC.md Section 13.4) and the outcome rule (Section 13.3): golden prompts
// for a review in three languages, and each case of the rule.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  DEFAULT_COMMAND, FEEDBACK_FILE, feedbackPrompt, fileItemId, newSession, outcomeOf, resolveConfig, rulesSession, runReview, saveFeedback, updateFinding, updateGeneral, updateTest,
} from '../dist/index.js';
import { expectGoldenText } from './helpers/golden.mjs';
import { repoRoot } from './helpers/schema.mjs';

const fixtures = path.join(repoRoot, 'fixtures', 'feedback');
const { report } = await runReview({ root: path.join(fixtures, 'shop'), config: resolveConfig({}).config, git: false });
const tests = Object.fromEntries(report.files.flatMap((file) => file.tests).map((entry) => [entry.title, entry]));
const findingOf = (ruleId, title) => {
  const found = report.findings.find((entry) => entry.ruleId === ruleId && entry.testId === tests[title].id);
  assert.ok(found, `${ruleId} on "${title}"`);
  return found.id;
};
/** A session with the changes applied. Every change must be accepted. */
const sessionWith = (changes, base = report) => {
  const session = newSession(base);
  for (const [kind, title, body] of changes) {
    const problem = kind === 'test' ? updateTest(session, tests[title]?.id ?? title, body)
      : kind === 'finding' ? updateFinding(session, findingOf(body.ruleId, title), { testId: tests[title].id, ...body.change })
        : updateGeneral(session, { comment: body });
    assert.equal(problem, null, `${kind} ${title}`);
  }
  return session;
};

test('the fixture has tests in TypeScript, Python and Java, with errors, warnings and an info', () => {
  assert.deepEqual(report.files.map((file) => [file.file, file.language, file.runner]), [
    ['src/test/java/shop/CartTest.java', 'java', 'junit5'],
    ['tests/cart.spec.ts', 'typescript', 'playwright'],
    ['tests/test_cart.py', 'python', 'pytest'],
  ]);
  assert.deepEqual([report.summary.tests, report.summary.files], [9, 3]);
  assert.deepEqual(['error', 'warn', 'info'].map((level) => report.findings.filter((entry) => entry.severity === level).length), [4, 4, 1]);
});

test('changes requested: the prompt matches the golden file (SPEC.md Section 13.4)', () => {
  const session = sessionWith([
    ['test', 'adds item to cart', { decision: 'rejected', comment: 'Use the cart badge test id.' }],
    ['finding', 'user can log in', { ruleId: 'QCR-S001', change: { comment: 'fine for now, this page has no test ids.' } }],
    ['test', 'opens the cart', { decision: 'approved' }],
    ['test', 'test_total', { decision: 'rejected' }],
    ['test', 'test_empty_cart_total_is_zero', { decision: 'approved' }],
    // test_rejects_negative_price is left undecided with its error: it is listed under Rejected.
    ['test', 'addsItem', { decision: 'approved', comment: 'Approved tests appear only in the count.' }],
    ['test', 'totalOfTwoItems', { comment: 'Keep the sleep until the cart service answers faster.\nThen use Awaitility.' }],
    ['finding', 'totalOfTwoItems', { ruleId: 'QCR-W001', change: { dismissed: true, comment: 'Dismissed findings are left out.' } }],
    ['test', 'emptyCartTotalIsZero', { decision: 'approved' }],
    ['general', '', 'Use the page objects in tests/pages for new tests.\r\nRun the suite twice before you finish.\n'],
  ]);
  assert.equal(outcomeOf(report, session), 'changes-requested');
  const prompt = feedbackPrompt(report, session);
  expectGoldenText(prompt, path.join(fixtures, 'changes-requested.md'));
  assert.doesNotMatch(prompt, /Approved tests appear only|Dismissed findings are left out|QCR-N001|opens the cart|emptyCartTotalIsZero/);
});

test('approved: the prompt matches the golden file, with only the Comments section', () => {
  const session = sessionWith([
    ['test', 'adds item to cart', { decision: 'approved' }],
    ['finding', 'user can log in', { ruleId: 'QCR-S001', change: { comment: 'fine for now, this page has no test ids.' } }],
    ['test', 'test_total', { decision: 'approved' }],
    ['test', 'test_rejects_negative_price', { comment: 'Rename it to test_accepts_negative_price.' }],
    ['finding', 'test_rejects_negative_price', { ruleId: 'QCR-A001', change: { dismissed: true } }],
    ['test', 'addsItem', { decision: 'approved' }],
  ]);
  assert.equal(outcomeOf(report, session), 'approved');
  const prompt = feedbackPrompt(report, session);
  expectGoldenText(prompt, path.join(fixtures, 'approved.md'));
  assert.doesNotMatch(prompt, /## Rejected|## General|Please fix/);
});

test('the prompt names the command of the project, and is saved to feedback.md in one step', (t) => {
  assert.equal(DEFAULT_COMMAND, 'npx qa-core-review');
  const prompt = feedbackPrompt(report, newSession(report), { command: 'npx --no-install qa-core-review' });
  assert.match(prompt, /\nWhen done, run `npx --no-install qa-core-review --diff HEAD` and make sure it reports no errors\.\n$/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-feedback-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const outputDir = path.join(dir, '.qa-core', 'review');
  const file = saveFeedback(outputDir, prompt);
  assert.deepEqual([file, FEEDBACK_FILE, fs.readFileSync(file, 'utf8'), fs.readdirSync(outputDir)], [path.join(outputDir, 'feedback.md'), 'feedback.md', prompt, ['feedback.md']]);
});

test('the static rules alone reject the tests with errors and leave the rest pending', () => {
  const session = rulesSession(report);
  const decided = Object.fromEntries(Object.entries(tests).map(([title, entry]) => [title, session.tests[entry.id].decision]));
  assert.deepEqual(decided, {
    addsItem: 'rejected', totalOfTwoItems: 'pending', emptyCartTotalIsZero: 'pending', 'adds item to cart': 'rejected', 'user can log in': 'pending',
    'opens the cart': 'pending', test_total: 'rejected', test_empty_cart_total_is_zero: 'pending', test_rejects_negative_price: 'rejected',
  });
  const prompt = feedbackPrompt(report, session, { by: 'rules', command: 'qa-core-review' });
  assert.match(prompt, /^# Test review feedback from qa-core-review\n\nOutcome: CHANGES REQUESTED\nReviewed: 9 tests in 3 changed files, by the static rules\. Rejected 4 \(with errors\), comments 2 \(with warnings only\), no findings 3\.\n\nPlease fix the rejected tests below\. Keep the other tests unchanged\./);
});

test('the outcome rule: each case of SPEC.md Section 13.3', async (t) => {
  const failing = 'adds item to cart';
  const error = { ruleId: 'QCR-A003' };
  // A report with a finding about a file as a whole that is an error, to check file items too.
  const info = report.findings.find((entry) => entry.ruleId === 'QCR-N001');
  const wholeFileError = { ...info, id: 'whole-file-error', severity: 'error' };
  const withFileError = { ...report, findings: [...report.findings, wholeFileError] };
  const calm = { ...report, findings: report.findings.filter((entry) => entry.severity !== 'error') };
  const suppressed = { ...report, findings: report.findings.map((entry) => (entry.severity === 'error' ? { ...entry, suppressed: true } : entry)) };
  const approveAllErrors = ['addsItem', 'adds item to cart', 'test_total', 'test_rejects_negative_price'].map((title) => ['test', title, { decision: 'approved' }]);
  const cases = [
    ['nothing decided, and no test has an error', calm, [], 'approved'],
    ['nothing decided, and tests still have errors', report, [], 'changes-requested'],
    ['an error is left on a test that has only a comment', report, [...approveAllErrors.slice(1), ['test', 'addsItem', { comment: 'Looks fine.' }]], 'changes-requested'],
    ['every error is on an approved test', report, approveAllErrors, 'approved'],
    ['the errors of tests that are not approved are dismissed', report, [
      ...approveAllErrors.slice(1), ['finding', 'addsItem', { ruleId: 'QCR-A002', change: { dismissed: true } }],
    ], 'approved'],
    ['a dismissed error with a comment still counts as dismissed', report, [
      ...approveAllErrors.slice(1), ['finding', 'addsItem', { ruleId: 'QCR-A002', change: { dismissed: true, comment: 'It is a placeholder.' } }],
    ], 'approved'],
    ['a test with no finding is rejected', report, [...approveAllErrors, ['test', 'opens the cart', { decision: 'rejected' }]], 'changes-requested'],
    ['a rejected test whose error is dismissed', report, [
      ...approveAllErrors.slice(0, 1), ...approveAllErrors.slice(2), ['test', failing, { decision: 'rejected' }], ['finding', failing, { ruleId: error.ruleId, change: { dismissed: true } }],
    ], 'changes-requested'],
    ['warnings and infos alone, on tests that are not decided', calm, [['test', 'user can log in', { comment: 'Maybe use a label.' }]], 'approved'],
    ['suppressed errors do not count', suppressed, [], 'approved'],
    ['an error about a file as a whole, not decided', withFileError, approveAllErrors, 'changes-requested'],
  ];
  for (const [name, base, changes, expected] of cases) {
    await t.test(name, () => {
      const session = sessionWith(changes, base);
      assert.equal(outcomeOf(base, session), expected);
      // The prompt says the same outcome, and lists something to fix exactly when changes are requested.
      const prompt = feedbackPrompt(base, session);
      assert.match(prompt, expected === 'approved' ? /\nOutcome: APPROVED\n/ : /\nOutcome: CHANGES REQUESTED\n/);
      assert.equal(prompt.includes('\n## Rejected\n'), expected === 'changes-requested');
    });
  }
  // The file item: approved, or with its error dismissed, it no longer asks for changes.
  for (const change of [{ decision: 'approved' }, null]) {
    const session = sessionWith(approveAllErrors, withFileError);
    const id = fileItemId(info.location.file);
    if (change) updateTest(session, id, change);
    else updateFinding(session, wholeFileError.id, { testId: id, dismissed: true });
    assert.equal(outcomeOf(withFileError, session), 'approved');
  }
  const fileSession = sessionWith(approveAllErrors, withFileError);
  assert.match(feedbackPrompt(withFileError, fileSession), /\n## Rejected\n\n### tests\/cart\.spec\.ts \(TypeScript, playwright\)\n- QCR-N001 \(line 3\): /);
  assert.match(feedbackPrompt(withFileError, fileSession), /\nReviewed: 9 tests and 1 file-level item in 3 files\. Approved 4, rejected 1 \(1 not decided with open errors\), comments 2 \(2 not decided with open warnings only\), not decided with nothing to fix 3\.\n/);
});

test('long lists are cut with a line that says how many more there are, and one test or file is counted in the singular', () => {
  const session = rulesSession(report);
  const prompt = feedbackPrompt(report, session, { maxItems: 2, command: 'qa-core-review' });
  assert.equal((prompt.match(/^### /gm) ?? []).length, 2);
  assert.match(prompt, /\n4 more tests or files have findings\. Run `qa-core-review --diff HEAD` to see them all\.\n/);
  assert.doesNotMatch(prompt, /## Comments/);
  const one = { ...report, files: [report.files[2]], findings: report.findings.filter((entry) => entry.location.file === 'tests/test_cart.py'), summary: { ...report.summary, files: 1 } };
  const single = { ...one, files: [{ ...one.files[0], tests: one.files[0].tests.slice(0, 1) }], findings: one.findings.filter((entry) => entry.testId === tests.test_total.id) };
  assert.match(feedbackPrompt(single, newSession(single)), /\nReviewed: 1 test in 1 file\. Approved 0, rejected 1 \(1 not decided with open errors\), comments 0\.\n/);
});
