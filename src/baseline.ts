// A baseline file records findings that are already accepted, so a later review fails only
// when a finding is new. The id is the finding fingerprint, which has no line number in it.
import fs from 'node:fs';
import path from 'node:path';
import { refreshReport } from './engine/summary.js';
import type { Finding, Report } from './rules/types.js';

export const BASELINE_VERSION = 1;
/** The file `baseline update` writes when no path is given. It is meant to be committed. */
export const DEFAULT_BASELINE = 'qa-core-review.baseline.json';

export interface BaselineEntry {
  /** Finding fingerprint. */
  id: string;
  ruleId: string;
  /** Root-relative, with '/' separators. */
  file: string;
  /** Full test title, or null for a finding about the whole file. */
  test: string | null;
  evidence: string;
}

export interface BaselineFile {
  version: 1;
  findings: BaselineEntry[];
}

/** A baseline file that cannot be read. The command prints the message and exits 2. */
export class BaselineError extends Error {}

const ID = /^[0-9a-f]{16}$/;

function isEntry(value: unknown): value is BaselineEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === 'string' && ID.test(entry.id)
    && typeof entry.ruleId === 'string' && entry.ruleId.startsWith('QCR-')
    && typeof entry.file === 'string' && entry.file !== ''
    && (entry.test === null || typeof entry.test === 'string')
    && typeof entry.evidence === 'string';
}

/** Reads a baseline file. Throws BaselineError when it is missing or not a baseline. */
export function readBaseline(file: string): BaselineFile {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') throw new BaselineError(`no baseline file at ${file}`);
    throw new BaselineError(`cannot read the baseline file ${file} (${code ?? 'error'})`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BaselineError(`the baseline file ${file} is not JSON`);
  }
  const version = typeof raw === 'object' && raw !== null ? (raw as { version?: unknown }).version : undefined;
  const findings = typeof raw === 'object' && raw !== null ? (raw as { findings?: unknown }).findings : undefined;
  if (version !== BASELINE_VERSION || !Array.isArray(findings) || !findings.every(isEntry)) {
    throw new BaselineError(`the baseline file ${file} must be { "version": 1, "findings": [...] } with an id, rule, file, test and evidence for each finding`);
  }
  return { version: BASELINE_VERSION, findings };
}

/** Writes the baseline, with findings sorted so a re-run changes the file only when the set changes. */
export function writeBaseline(file: string, baseline: BaselineFile): void {
  const findings = [...baseline.findings].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) || (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ version: BASELINE_VERSION, findings }, null, 2)}\n`);
}

/** One entry per finding that is not suppressed. A suppressed finding is already accepted by its comment. */
export function entriesFrom(report: Report): BaselineEntry[] {
  const title = new Map<string, string>();
  for (const file of report.files) for (const test of file.tests) title.set(test.id, test.fullTitle);
  return report.findings.filter((finding) => !finding.suppressed).map((finding) => ({
    id: finding.id, ruleId: finding.ruleId, file: finding.location.file, test: finding.testId === null ? null : title.get(finding.testId) ?? null, evidence: finding.evidence,
  }));
}

/**
 * Marks findings whose id is in the baseline. They stay in the report and no longer change a
 * verdict or the exit code. `shown` is the baseline path as the user should see it.
 */
export function applyBaseline(report: Report, baseline: BaselineFile, shown: string): void {
  const ids = new Set(baseline.findings.map((entry) => entry.id));
  for (const finding of report.findings) {
    if (!finding.suppressed && ids.has(finding.id)) finding.baselined = true;
  }
  refreshReport(report);
  report.summary.baselined = report.findings.filter((finding) => finding.baselined === true).length;
  report.mode.baseline = shown;
}

/** True when the finding is one `baseline update` would record. */
export function isRecorded(finding: Finding): boolean {
  return !finding.suppressed;
}
