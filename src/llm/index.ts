// The LLM deep review (SPEC.md Section 16). `planLlmReview` decides which files take part and
// builds what would be sent for each, and makes no network call: in `claude-code` mode the plan
// becomes a prompt document for the running Claude Code session. `runLlmReview` is the only
// place that sends anything, and the command calls it only after the user agreed.
import fs from 'node:fs';
import path from 'node:path';
import type { LlmMode, ResolvedConfig } from '../config/types.js';
import { readSourceFile } from '../discover/files.js';
import type { NFile } from '../model/types.js';
import { toLf } from '../parse/positions.js';
import type { TreeSitterService } from '../parse/treesitter.js';
import type { Report } from '../rules/types.js';
import { refreshReport } from '../engine/summary.js';
import type { ChangedLines } from '../discover/diff.js';
import { readAssetText } from '../assets.js';
import { applyReply, parseReply, unavailable, type Disagreement, type LlmReply } from './parse.js';
import { RETRY_PROMPT, SYSTEM_PROMPT, userMessage, type PromptFile } from './prompt.js';
import type { ChatTurn, Provider } from './providers.js';
import { redactFile } from './redact.js';
import { llmRules } from './rules.js';

export const LLM_MODES: readonly LlmMode[] = ['off', 'anthropic', 'openai', 'claude-code'];
export const PROMPT_FILE = 'llm-prompt.md';
/**
 * The model of each provider when the user names none (--llm-model, llm.model). One place to
 * update. Null: this build has no default for the provider, and the user must name a model.
 * Checked on 2026-11-30 against platform.claude.com/docs/en/models/overview and
 * developers.openai.com/api/docs/models: the mid tier of each, for speed and cost.
 */
export const DEFAULT_MODELS: Readonly<Record<Provider['id'], string | null>> = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol' };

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

/** What to tell the user about the files that were left out. `reasons` limits it to some of the reasons. */
export function skipNotices(plan: LlmPlan, config: ResolvedConfig, reasons: ReadonlyArray<LlmSkip['reason']> = ['too-long', 'unreadable', 'over-limit']): string[] {
  const of = (reason: LlmSkip['reason']): LlmSkip[] => (reasons.includes(reason) ? plan.skipped.filter((skip) => skip.reason === reason) : []);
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

/** QCR-L000 for every file that is too long to take part (Section 16.2, rule 6). */
export function addTooLongFindings(report: Report, plan: LlmPlan, config: ResolvedConfig): void {
  if (config.rules['QCR-L000']?.enabled === false) return;
  for (const skip of plan.skipped.filter((entry) => entry.reason === 'too-long')) {
    report.findings.push(unavailable(skip.file, `the file has ${skip.chars} characters and llm.maxCharsPerFile is ${config.llm.maxCharsPerFile}`));
  }
}

export interface LlmRunOptions {
  provider: Provider;
  /** Where the requests go, from `endpointOf`. */
  endpoint: URL;
  model: string;
  key: string;
  plan: LlmPlan;
  report: Report;
  config: ResolvedConfig;
  /** Diff mode: the changed lines per file. */
  diff?: ChangedLines | undefined;
  onlyRules?: readonly string[] | undefined;
  disabledRules?: readonly string[] | undefined;
  /** For tests. Default: the global fetch. */
  fetch?: typeof fetch;
}

/** Files that are asked about at the same time. */
const CONCURRENCY = 4;
/** With these the next file would fail the same way: a wrong key, no access, a wrong model or endpoint. */
const FATAL_STATUS = [401, 403, 404];
const MAX_DETAIL = 160;

type Answer = { text: string } | { reason: string; fatal: boolean };

/** One request. Every way it can go wrong becomes a reason, never an exception. The key is never part of a reason. */
async function ask(options: LlmRunOptions, turns: readonly ChatTurn[]): Promise<Answer> {
  const { provider, endpoint, model, key, config } = options;
  const masked = (text: string): string => text.split(key).join('***').replace(/\s+/g, ' ').trim().slice(0, MAX_DETAIL);
  const call = { model, key, system: SYSTEM_PROMPT, turns };
  try {
    const response = await (options.fetch ?? fetch)(endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json', ...provider.headers(call) }, body: JSON.stringify(provider.body(call)),
      signal: AbortSignal.timeout(config.llm.timeoutMs),
    });
    const body = await response.text();
    if (!response.ok) {
      let detail = '';
      try {
        const message = (JSON.parse(body) as { error?: { message?: unknown } }).error?.message;
        if (typeof message === 'string') detail = ` (${masked(message)})`;
      } catch {
        // An error page that is not JSON adds nothing a user can act on.
      }
      return { reason: `${endpoint.host} answered with HTTP ${response.status}${detail}`, fatal: FATAL_STATUS.includes(response.status) };
    }
    let text: string | null = null;
    try {
      text = provider.text(JSON.parse(body));
    } catch {
      // Not JSON at all: handled as a reply with no text.
    }
    return text === null ? { reason: `the reply of ${endpoint.host} had no text`, fatal: false } : { text };
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'TimeoutError' || name === 'AbortError') return { reason: `no reply from ${endpoint.host} within ${config.llm.timeoutMs} ms`, fatal: false };
    // fetch says "fetch failed" and keeps the real reason, such as a refused connection, in `cause`.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : null;
    const detail = cause?.message || (cause as NodeJS.ErrnoException | null)?.code || (error instanceof Error ? error.message : String(error));
    return { reason: `the request to ${endpoint.host} failed (${masked(detail)})`, fatal: true };
  }
}

/** Asks about one file. A reply that is not valid JSON for the schema is asked for once more. */
async function reviewFile(options: LlmRunOptions, entry: PromptFile, schemaText: string): Promise<{ reply: LlmReply } | { reason: string; fatal: boolean }> {
  const turns: ChatTurn[] = [{ role: 'user', content: userMessage(entry, schemaText) }];
  const first = await ask(options, turns);
  if ('reason' in first) return first;
  const parsed = parseReply(first.text);
  if ('reply' in parsed) return parsed;
  const second = await ask(options, [...turns, { role: 'assistant', content: first.text }, { role: 'user', content: RETRY_PROMPT }]);
  if ('reason' in second) return second;
  const again = parseReply(second.text);
  return 'reply' in again ? again : { reason: `the reply was not valid JSON for the schema, also after one retry (${again.problem})`, fatal: false };
}

/**
 * Sends the files of the plan to the provider and adds what comes back to the report: findings
 * (QCR-L001), missing cases (QCR-L002), the tests of files with no static rules, and one
 * QCR-L000 for each file that got no usable reply. It never throws because of the provider.
 * Returns notices for the user.
 */
export async function runLlmReview(options: LlmRunOptions): Promise<string[]> {
  const { plan, report, config, provider } = options;
  const schemaText = readAssetText('schemas/llm-output.schema.json');
  const enabled = (ruleId: string): boolean => config.rules[ruleId]?.enabled !== false && (!options.onlyRules || options.onlyRules.includes(ruleId)) && !options.disabledRules?.includes(ruleId);
  const results: Array<Awaited<ReturnType<typeof reviewFile>> | null> = plan.entries.map(() => null);
  let next = 0;
  let stopped = false;
  const worker = async (): Promise<void> => {
    while (!stopped && next < plan.entries.length) {
      const index = next;
      next += 1;
      const result = await reviewFile(options, plan.entries[index]!, schemaText);
      results[index] = result;
      if ('reason' in result && result.fatal) stopped = true;
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, plan.entries.length) }, worker));

  const disagreements: Disagreement[] = [];
  const sent: string[] = [];
  const notSent: string[] = [];
  plan.entries.forEach((entry, index) => {
    const result = results[index];
    const { path: file } = entry.file;
    if (!result) return void notSent.push(file);
    sent.push(file);
    if ('reason' in result) return void (enabled('QCR-L000') && report.findings.push(unavailable(file, result.reason)));
    const applied = applyReply(entry.file, entry.source, result.reply, entry.findings, { config, enabled, changed: options.diff?.get(file) });
    report.findings.push(...applied.findings);
    disagreements.push(...applied.disagreements);
    report.files.find((candidate) => candidate.file === file)?.tests.push(...applied.tests);
  });
  if (enabled('QCR-L000')) addTooLongFindings(report, plan, config);
  report.mode.llm = provider.id;
  report.rulesRun.push(...llmRules.map((rule) => rule.id).filter(enabled));
  report.llm = { model: options.model, files: sent, disagreements };
  dropNoAdapterFindings(report, { ...plan, entries: plan.entries.filter((entry) => sent.includes(entry.file.path)) });
  return notSent.length > 0 ? [`${notSent.length} ${notSent.length === 1 ? 'file was' : 'files were'} not sent after that error: ${notSent.join(', ')}`] : [];
}
