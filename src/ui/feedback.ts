// The feedback prompt for the coding agent (SPEC.md Section 13.4). One builder for both places
// that send one: the review page (Finish, Copy prompt, GET /api/prompt), where a person decided,
// and the Claude Code Stop hook in "report" mode, where only the static rules decided.
import fs from 'node:fs';
import path from 'node:path';
import { languageName } from '../model/languages.js';
import type { FileResult, Finding, Report } from '../rules/types.js';
import { newSession, outcomeOf, reviewItems, type ReviewItem, type ReviewSession } from './session.js';

/** The name of the saved prompt, next to the report: `.qa-core/review/feedback.md`. */
export const FEEDBACK_FILE = 'feedback.md';
/** The command in the last line when the caller does not name one, as in the template. */
export const DEFAULT_COMMAND = 'npx qa-core-review';

export interface FeedbackOptions {
  /** How the project runs the tool, for the last line: `npx --no-install qa-core-review` or `qa-core-review`. */
  command?: string;
  /**
   * Who decided. `person` (default): a reviewer on the review page. `rules`: nobody, only the
   * static rules (the Stop hook in "report" mode), which changes the counts line and says so.
   */
  by?: 'person' | 'rules';
  /** List at most this many tests or files. The rest is counted in one line. Default: all. */
  maxItems?: number;
}

const TOOL = 'qa-core-review';
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
const clip = (text: string, max = 400): string => (text.length > max ? `${text.slice(0, max - 3)}...` : text);
/** A sentence that ends with a stop, so the next one can follow on the same line. */
const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);
/** "fix: wait for a condition" as in the template: the first letter of a sentence is lower case. */
const lowerFirst = (text: string): string => (/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
const count = (n: number, word: string): string => `${n} ${n === 1 ? word : `${word}s`}`;

/** " (Python, pytest)", or only the language when the runner is not known. */
function idiom(result: FileResult | undefined): string {
  if (!result) return '';
  const language = languageName(result.languageHint ?? result.language);
  return result.runner === 'unknown' ? ` (${language})` : ` (${language}, ${result.runner})`;
}

/** `- QCR-W001 (line 14): message. Fix: fix. Reviewer comment: comment` */
function findingLine(finding: Finding, comment: string): string {
  const fix = finding.fix === '' ? '' : ` Fix: ${sentence(clip(lowerFirst(oneLine(finding.fix))))}`;
  const said = comment.trim() === '' ? '' : ` Reviewer comment: ${oneLine(comment)}`;
  const patch = finding.patch ? `\n  Patch:\n${finding.patch.split('\n').map((row) => `  ${row}`).join('\n')}` : '';
  return `- ${finding.ruleId} (line ${finding.location.startLine}): ${sentence(clip(oneLine(finding.message)))}${fix}${said}${patch}`;
}

/**
 * What the static rules alone decide, as a session: a test or file with an error finding is
 * rejected, the rest stays pending, nothing is dismissed and there are no comments.
 */
export function rulesSession(report: Report): ReviewSession {
  const session = newSession(report);
  for (const item of reviewItems(report)) {
    if (item.findings.some((finding) => finding.severity === 'error')) session.tests[item.id]!.decision = 'rejected';
  }
  return session;
}

interface Listed { heading: string; comment: string; lines: string[]; commented: boolean }

/** "rejected 5 (2 by the reviewer, 3 not decided with open errors)": a count, with the parts that are not zero. */
const withParts = (label: string, parts: Array<[number, string]>): string => {
  const total = parts.reduce((sum, [n]) => sum + n, 0);
  const shown = parts.filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}`);
  return shown.length === 0 ? `${label} ${total}` : `${label} ${total} (${shown.join(', ')})`;
};

/**
 * The prompt of SPEC.md Section 13.4 for a report and the decisions on it.
 *
 * - "Rejected": tests the reviewer rejected, and tests that are not decided and still have an
 *   error finding that is not dismissed (the outcome rule of Section 13.3 counts those too).
 * - "Comments": the other tests that are not decided and have a reviewer comment or an open
 *   warning.
 * - The counts line says how many of each section the reviewer put there and how many the tool
 *   added, and the counts add up to the tests and file-level items.
 * - Approved tests appear only in the count. Dismissed findings are left out, and so are info
 *   findings that nobody commented on.
 */
export function feedbackPrompt(report: Report, session: ReviewSession, options: FeedbackOptions = {}): string {
  const command = options.command ?? DEFAULT_COMMAND;
  const byRules = options.by === 'rules';
  const outcome = outcomeOf(report, session);
  const results = new Map(report.files.map((result) => [result.file, result]));
  const tests = new Map(report.files.flatMap((result) => result.tests.map((test) => [test.id, test] as const)));
  const items = reviewItems(report);

  const rejected: Listed[] = [];
  const comments: Listed[] = [];
  let approved = 0;
  const list = (item: ReviewItem): Listed => {
    const entry = session.tests[item.id];
    const test = item.kind === 'test' ? tests.get(item.id) : undefined;
    const where = test ? `${test.location.file}:${test.location.startLine} "${clip(oneLine(test.fullTitle), 160)}"` : item.file;
    const shown = item.findings
      .map((finding) => ({ finding, saved: entry?.findings[finding.id] }))
      .filter(({ finding, saved }) => saved?.dismissed !== true && (finding.severity !== 'info' || (saved?.comment ?? '').trim() !== ''));
    const comment = entry?.comment ?? '';
    return {
      heading: `### ${where}${idiom(results.get(item.file))}`,
      comment,
      lines: shown.map(({ finding, saved }) => findingLine(finding, saved?.comment ?? '')),
      commented: comment.trim() !== '' || shown.some(({ saved }) => (saved?.comment ?? '').trim() !== ''),
    };
  };
  // Who put each listed item there: the reviewer (a rejection or a comment), or the tool (an error
  // or a warning that nobody decided on). The counts line says both, so it adds up.
  let rejectedByReviewer = 0;
  let commentedByReviewer = 0;
  for (const item of items) {
    const entry = session.tests[item.id];
    if (entry?.decision === 'approved') {
      approved += 1;
      continue;
    }
    const openError = item.findings.some((finding) => finding.severity === 'error' && entry?.findings[finding.id]?.dismissed !== true);
    const listed = list(item);
    if (entry?.decision === 'rejected') {
      rejectedByReviewer += 1;
      rejected.push(listed);
    } else if (openError) {
      rejected.push(listed);
    } else if (listed.commented || listed.lines.length > 0) {
      if (listed.commented) commentedByReviewer += 1;
      comments.push(listed);
    }
  }

  const files = report.summary.files;
  const out = [`# Test review feedback from ${TOOL}`, '', outcome === 'approved' ? 'Outcome: APPROVED' : 'Outcome: CHANGES REQUESTED'];
  if (byRules) {
    const testCount = report.summary.tests;
    const passed = report.files.flatMap((result) => result.tests).filter((test) => test.verdict === 'pass').length;
    // With no reviewer, Rejected holds the items with errors and Comments the ones with warnings only.
    out.push(`Reviewed: ${count(testCount, 'test')} in ${files} changed ${files === 1 ? 'file' : 'files'}, by the static rules. Rejected ${rejected.length} (with errors), comments ${comments.length} (with warnings only), no findings ${passed}.`);
  } else {
    const wholeFiles = items.filter((item) => item.kind === 'file').length;
    const reviewed = `${count(items.length - wholeFiles, 'test')}${wholeFiles > 0 ? ` and ${count(wholeFiles, 'file-level item')}` : ''}`;
    // Items nobody decided and that the prompt does not list: counted only when there are some, so the numbers add up.
    const undecided = items.length - approved - rejected.length - comments.length;
    const rejectedCount = withParts('rejected', [[rejectedByReviewer, 'by the reviewer'], [rejected.length - rejectedByReviewer, 'not decided with open errors']]);
    const commentCount = withParts('comments', [[commentedByReviewer, 'commented by the reviewer'], [comments.length - commentedByReviewer, 'not decided with open warnings only']]);
    out.push(`Reviewed: ${reviewed} in ${count(files, 'file')}. Approved ${approved}, ${rejectedCount}, ${commentCount}${undecided > 0 ? `, not decided with nothing to fix ${undecided}` : ''}.`);
  }
  out.push('');
  if (outcome === 'changes-requested') {
    const keep = byRules ? 'Keep the other tests unchanged.' : 'Keep approved tests unchanged.';
    out.push(`Please fix the rejected tests below. ${keep} Do not delete a test to make it pass, and do not weaken an assertion. After the fix, every test must still be able to fail when the feature is broken.`, '');
  }

  const max = options.maxItems ?? Number.POSITIVE_INFINITY;
  let shown = 0;
  const section = (title: string, entries: Listed[]): void => {
    if (entries.length === 0 || shown >= max) return;
    out.push(title, '');
    for (const entry of entries) {
      if (shown >= max) break;
      out.push(entry.heading);
      if (entry.comment.trim() !== '') out.push(`Reviewer comment: ${oneLine(entry.comment)}`);
      out.push(...entry.lines, '');
      shown += 1;
    }
  };
  // With approved, nothing is rejected (Section 13.3), so only Comments and General appear.
  section('## Rejected', rejected);
  section('## Comments (change only if you agree)', comments);
  const total = rejected.length + comments.length;
  if (shown < total) out.push(`${total - shown} more tests or files have findings. Run \`${command} --diff HEAD\` to see them all.`, '');
  const general = session.generalComment.replace(/\r\n?/g, '\n').trim();
  if (general !== '') out.push('## General', general, '');
  out.push(`When done, run \`${command} --diff HEAD\` and make sure it reports no errors.`);
  return `${out.join('\n')}\n`;
}

/** Writes the prompt to `feedback.md` in the output folder, in one step. Returns the file. */
export function saveFeedback(outputDir: string, prompt: string): string {
  const file = path.join(outputDir, FEEDBACK_FILE);
  fs.mkdirSync(outputDir, { recursive: true });
  const draft = `${file}.tmp`;
  fs.writeFileSync(draft, prompt);
  fs.renameSync(draft, file);
  return file;
}
