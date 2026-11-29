// The LLM deep review (SPEC.md Section 16). This file decides which files take part and
// builds what would be sent for each. It makes no network call: in `claude-code` mode the
// result becomes a prompt document for the running Claude Code session.
import fs from 'node:fs';
import path from 'node:path';
import type { LlmMode, ResolvedConfig } from '../config/types.js';
import { readSourceFile } from '../discover/files.js';
import type { NFile } from '../model/types.js';
import { toLf } from '../parse/positions.js';
import type { TreeSitterService } from '../parse/treesitter.js';
import type { Report } from '../rules/types.js';
import { refreshReport } from '../engine/summary.js';
import type { PromptFile } from './prompt.js';
import { redactFile } from './redact.js';

export const LLM_MODES: readonly LlmMode[] = ['off', 'anthropic', 'openai', 'claude-code'];
export const PROMPT_FILE = 'llm-prompt.md';

/** A file that takes no part in the LLM review, and why. */
export interface LlmSkip {
  file: string;
  reason: 'too-long' | 'over-limit' | 'unreadable';
  chars?: number;
}

export interface LlmPlan {
  /** The files to review, in the order of Section 16.2: files with static errors, then Tier 3 files, then the rest. */
  entries: PromptFile[];
  skipped: LlmSkip[];
  /** Characters of source in `entries`, subject modules included, after redaction. */
  chars: number;
  /** Places that redaction replaced. */
  redactions: number;
}

export interface LlmPlanOptions {
  root: string;
  config: ResolvedConfig;
  report: Report;
  /** The normalized model of every reviewed file. */
  models: readonly NFile[];
  parser: TreeSitterService;
}

/** Never sent, whatever a test imports: environment files, config files, manifests and lock files. */
const NOT_SOURCE = /(^|\/)(\.env[^/]*|[^/]*\.(json|ya?ml|toml|ini|cfg|conf|properties|lock|xml|gradle|pem|key|crt|p12)|[^/]*\.config\.[cm]?[jt]s|Pipfile|Gemfile|Dockerfile|Makefile)$/i;
const SUBJECT_ENDINGS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '/index.ts', '/index.js'];

/** A root-relative path with '/', or null when the path leaves the root. */
function insideRoot(root: string, absolute: string): string | null {
  const relative = path.relative(root, absolute).split(path.sep).join('/');
  return relative === '' || relative.startsWith('..') || path.isAbsolute(relative) ? null : relative;
}

/**
 * The file of the module under test, when the adapter named one and it can be found from its
 * import path: next to the test for a relative import, or under the root (or `src/`) for a
 * dotted Python module. Null when it cannot be found. A name alone (a Java class) is not searched for.
 */
export function subjectPath(root: string, file: NFile): string | null {
  const module = file.subject?.module;
  if (!module) return null;
  const bases = module.startsWith('.') && module.includes('/')
    ? [path.resolve(root, path.dirname(file.path), module)]
    : /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)+$/.test(module) ? ['', 'src'].map((dir) => path.resolve(root, dir, ...module.split('.'))) : [];
  for (const base of bases) {
    for (const ending of SUBJECT_ENDINGS) {
      const relative = insideRoot(root, base + ending);
      if (relative !== null && relative !== file.path && !NOT_SOURCE.test(relative) && fs.statSync(path.join(root, relative), { throwIfNoEntry: false })?.isFile()) return relative;
    }
  }
  return null;
}

/** Reads, redacts and orders the files of a finished static review for the LLM. */
export async function planLlmReview({ root, config, report, models, parser }: LlmPlanOptions): Promise<LlmPlan> {
  const { llm } = config;
  // QCR-X003 only says that the file has no static rules. The prompt says that itself.
  const open = report.findings.filter((finding) => !finding.suppressed && finding.source === 'static' && finding.ruleId !== 'QCR-X003');
  const hasError = new Set(open.filter((finding) => finding.severity === 'error').map((finding) => finding.location.file));
  // Files with static errors first, then the files only the LLM can review, then the rest. By path inside a group.
  const group = (file: NFile): number => (file.tier === 3 ? 1 : hasError.has(file.path) ? 0 : 2);
  const reviewed = new Set(report.files.map((result) => result.file));
  const candidates = models
    .filter((file) => reviewed.has(file.path) && (llm.includeLlmOnlyFiles || file.parseStatus !== 'llm-only'))
    .sort((a, b) => group(a) - group(b) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const plan: LlmPlan = { entries: [], skipped: [], chars: 0, redactions: 0 };
  const redacted = async (text: string, filePath: string, language: string): Promise<string> => {
    if (!llm.redact) return text;
    const result = await redactFile(text, filePath, language, parser);
    plan.redactions += result.count;
    return result.text;
  };
  for (const file of candidates) {
    const read = readSourceFile(root, { path: file.path, adapterId: file.adapter, language: file.language, languageHint: file.languageHint, project: null });
    if (!read) plan.skipped.push({ file: file.path, reason: 'unreadable' });
    else if (read.text.length > llm.maxCharsPerFile) plan.skipped.push({ file: file.path, reason: 'too-long', chars: read.text.length });
    else if (plan.entries.length >= llm.maxFilesPerRun) plan.skipped.push({ file: file.path, reason: 'over-limit' });
    else {
      const entry: PromptFile = { file, source: await redacted(read.text, file.path, file.language), findings: open.filter((finding) => finding.location.file === file.path), subject: null };
      const subject = llm.includeSubject ? subjectPath(root, file) : null;
      if (subject !== null) {
        const text = toLf(fs.readFileSync(path.join(root, subject), 'utf8'));
        // A subject that is too long is left out. The test file is still reviewed.
        if (text.length <= llm.maxCharsPerFile) entry.subject = { path: subject, source: await redacted(text, subject, file.language) };
      }
      plan.chars += entry.source.length + (entry.subject?.source.length ?? 0);
      plan.entries.push(entry);
    }
  }
  return plan;
}

/** What to tell the user about the files that were left out. */
export function skipNotices(plan: LlmPlan, config: ResolvedConfig): string[] {
  const of = (reason: LlmSkip['reason']): LlmSkip[] => plan.skipped.filter((skip) => skip.reason === reason);
  const overLimit = of('over-limit');
  return [
    ...of('too-long').map((skip) => `${skip.file}: left out of the LLM review, because it has ${skip.chars} characters and llm.maxCharsPerFile is ${config.llm.maxCharsPerFile}.`),
    ...of('unreadable').map((skip) => `${skip.file}: left out of the LLM review, because it cannot be read.`),
    ...(overLimit.length > 0 ? [`${overLimit.length} more ${overLimit.length === 1 ? 'file is' : 'files are'} left out of the LLM review, because llm.maxFilesPerRun is ${config.llm.maxFilesPerRun}: ${overLimit.map((skip) => skip.file).join(', ')}`] : []),
  ];
}

/**
 * QCR-X003 tells the user to run with --llm. For a file that takes part in the LLM review
 * that is done, so the finding is taken out of the report.
 */
export function dropNoAdapterFindings(report: Report, plan: LlmPlan): void {
  const included = new Set(plan.entries.map((entry) => entry.file.path));
  report.findings = report.findings.filter((finding) => !(finding.ruleId === 'QCR-X003' && included.has(finding.location.file)));
  refreshReport(report);
}
