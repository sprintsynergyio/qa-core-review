// A rules-based patch for a finding, when the edit is local and obvious. The review page shows
// it. The tool does not change the file.
import type { Finding } from '../rules/types.js';

/** One line of a patch, for the review page. */
export interface PatchRow {
  kind: 'add' | 'del' | 'context';
  text: string;
}

/** A line whose only statement is a fixed sleep. `cy.wait('@alias')` is not one. */
const SLEEP_ONLY = /^\s*(?:await\s+)?(?:page\.waitForTimeout\s*\([^)]*\)|cy\.wait\s*\(\s*\d[^)]*\)|browser\.pause\s*\([^)]*\)|Thread\.sleep\s*\([^)]*\)|time\.sleep\s*\([^)]*\)|asyncio\.sleep\s*\([^)]*\)|sleep\s*\([^)]*\))\s*;?\s*$/;

/** The lines of a unified diff that are the change, without the file headers. */
export function patchRows(patch: string): PatchRow[] {
  const rows: PatchRow[] = [];
  for (const line of patch.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++')) rows.push({ kind: 'add', text: line.slice(1) });
    else if (line.startsWith('-') && !line.startsWith('---')) rows.push({ kind: 'del', text: line.slice(1) });
    else if (line.startsWith(' ')) rows.push({ kind: 'context', text: line.slice(1) });
  }
  return rows;
}

function unified(file: string, line: number, before: string, after: string | null): string {
  const header = `--- a/${file}\n+++ b/${file}\n`;
  if (after === null) return `${header}@@ -${line} +${line - 1},0 @@\n-${before}`;
  return `${header}@@ -${line} +${line} @@\n-${before}\n+${after}`;
}

function lineAt(source: string, line: number): string | undefined {
  return source.split('\n')[line - 1];
}

/** Removes a focus marker from one line, or returns the line unchanged. */
function unfocus(line: string): string {
  return line
    .replace(/\.only\b/g, '')
    .replace(/\bfit\s*\(/g, 'it(')
    .replace(/\bfdescribe\s*\(/g, 'describe(')
    .replace(/\bfcontext\s*\(/g, 'context(')
    .replace(/\{\s*only\s*:\s*true\s*,?\s*/g, '{ ')
    .replace(/\{\s*\}/g, '')
    .replace(/[ \t]+\n/g, '\n');
}

/**
 * A unified diff for the finding, or undefined when the rule cannot name a safe edit.
 * QCR-F001 drops `.only`, `fit` and `fdescribe`. QCR-W001 drops a line that is only a fixed sleep.
 * QCR-A003 adds `await` when the line is an unawaited `expect(`.
 */
export function patchFor(finding: Finding, source: string): string | undefined {
  const line = lineAt(source, finding.location.startLine);
  if (line === undefined) return undefined;
  if (finding.ruleId === 'QCR-F001') {
    const next = unfocus(line);
    if (next !== line && next.trim() !== '') return unified(finding.location.file, finding.location.startLine, line, next);
  }
  if (finding.ruleId === 'QCR-W001' && finding.severity !== 'info' && SLEEP_ONLY.test(line)) {
    return unified(finding.location.file, finding.location.startLine, line, null);
  }
  if (finding.ruleId === 'QCR-A003' && /await/i.test(finding.message) && /^\s*expect\(/.test(line)) {
    const next = line.replace(/^(\s*)expect\(/, '$1await expect(');
    if (next !== line) return unified(finding.location.file, finding.location.startLine, line, next);
  }
  return undefined;
}

/** Sets `patch` on findings that have a mechanical edit. Sources are the LF text of each file. */
export function attachPatches(findings: Finding[], sources: ReadonlyMap<string, string>): void {
  for (const finding of findings) {
    if (finding.suppressed) continue;
    const source = sources.get(finding.location.file);
    if (source === undefined) continue;
    const patch = patchFor(finding, source);
    if (patch !== undefined) finding.patch = patch;
  }
}
