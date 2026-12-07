// The parts of a report that are counted from its findings: their order, the verdict of each
// test and the summary. The engine builds them once. A later stage that adds or removes
// findings (the LLM review) calls `refreshReport` to bring them up to date.
import type { FileResult, Finding, Report } from '../rules/types.js';
import { countsTowardVerdict, verdictOf } from './verdict.js';

const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** By file, then start line, then rule id, then column. */
export function sortFindings(findings: Finding[]): void {
  findings.sort((a, b) => order(a.location.file, b.location.file) || a.location.startLine - b.location.startLine || order(a.ruleId, b.ruleId) || a.location.startColumn - b.location.startColumn);
}

export function summarize(results: readonly FileResult[], findings: readonly Finding[]): Report['summary'] {
  const tests = results.flatMap((result) => result.tests);
  const open = findings.filter(countsTowardVerdict);
  const count = (severity: Finding['severity'], list = open): number => list.filter((finding) => finding.severity === severity).length;
  const byLanguage: Report['summary']['byLanguage'] = {};
  for (const result of results) {
    const name = result.languageHint ?? result.language;
    const own = open.filter((finding) => finding.location.file === result.file);
    const entry = byLanguage[name] ?? { files: 0, tests: 0, errors: 0, warnings: 0 };
    byLanguage[name] = { files: entry.files + 1, tests: entry.tests + result.tests.length, errors: entry.errors + count('error', own), warnings: entry.warnings + count('warn', own) };
  }
  return {
    files: results.length, tests: tests.length,
    pass: tests.filter((test) => test.verdict === 'pass').length, review: tests.filter((test) => test.verdict === 'review').length,
    fail: tests.filter((test) => test.verdict === 'fail').length,
    errors: count('error'), warnings: count('warn'), infos: count('info'), suppressed: findings.filter((finding) => finding.suppressed).length,
    // Counted whenever a baseline marked the findings, so a later refresh (the LLM review) keeps the count.
    ...(findings.some((finding) => finding.baselined !== undefined) ? { baselined: findings.filter((finding) => finding.baselined === true).length } : {}),
    byLanguage, llmOnlyFiles: results.filter((result) => result.parseStatus === 'llm-only').length,
  };
}

/** After findings were added to or taken out of a report: their order, the tests they belong to, and the counts. */
export function refreshReport(report: Report): void {
  sortFindings(report.findings);
  for (const file of report.files) {
    for (const test of file.tests) {
      const own = report.findings.filter((finding) => finding.testId === test.id);
      test.verdict = verdictOf(own);
      test.findingIds = own.map((finding) => finding.id);
    }
  }
  report.summary = summarize(report.files, report.findings);
}
