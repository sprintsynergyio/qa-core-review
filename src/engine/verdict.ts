// Verdicts and the exit code (SPEC.md Sections 8.2 and 11.3). Suppressed findings count for
// neither.
import type { FailOn } from '../config/types.js';
import type { Finding, Severity, Verdict } from '../rules/types.js';

const RANK: Readonly<Record<Severity, number>> = { info: 1, warn: 2, error: 3 };

/** A finding that still counts: not suppressed, and not accepted in the baseline. */
export function countsTowardVerdict(finding: Finding): boolean {
  return !finding.suppressed && finding.baselined !== true;
}

/** 'fail' with any error, 'review' with any warning, else 'pass'. Info does not lower a verdict. */
export function verdictOf(findings: readonly Finding[]): Verdict {
  const open = findings.filter(countsTowardVerdict);
  if (open.some((finding) => finding.severity === 'error')) return 'fail';
  return open.some((finding) => finding.severity === 'warn') ? 'review' : 'pass';
}

/** True when a finding that still counts is at or above the level. 'never' never fails. */
export function failsAt(findings: readonly Finding[], failOn: FailOn): boolean {
  return failOn !== 'never' && findings.some((finding) => countsTowardVerdict(finding) && RANK[finding.severity] >= RANK[failOn]);
}
