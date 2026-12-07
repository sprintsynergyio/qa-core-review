// `hook claude-post-edit` and `hook claude-stop` (SPEC.md Section 14.1 a and b), and
// `hook cursor-stop` (Section 14.2). The agent runs them and hands them a JSON object on stdin.
// A bug in the tool must never block the agent of the user, so every error that is not a
// finding prints one line and exits 0.
import fs from 'node:fs';
import path from 'node:path';
import { applyBaseline, BaselineError, DEFAULT_BASELINE, findBaseline } from '../baseline.js';
import { loadConfig } from '../config/load.js';
import type { ResolvedConfig } from '../config/types.js';
import { changedLines, type ChangedLines } from '../discover/diff.js';
import { runReview } from '../engine/run.js';
import { postEditReport, stopPrompt, toolCommand } from '../integrations/claude.js';
import type { TreeSitterService } from '../parse/treesitter.js';
import type { Report } from '../rules/types.js';
import { git, gitListFiles } from '../util/git.js';
import { parse, UsageError } from './args.js';
import { serveReview } from './ui.js';

export const HOOK_USAGE = `Usage: qa-core-review hook claude-post-edit
       qa-core-review hook claude-stop
       qa-core-review hook cursor-stop

Hooks for Claude Code and Cursor. They read the hook JSON that the agent writes to stdin. Set
them up with qa-core-review init --claude or init --cursor.

  claude-post-edit   After Claude writes or edits a test file: reviews that file. With error
                     findings it prints them to stderr and exits 2, so Claude fixes them.
  claude-stop        When Claude finishes: reviews the test files changed since the last commit.
                     With error findings it prints {"decision":"block","reason":...} so Claude
                     goes on and fixes them. The config key claude.stopGate turns it off.
                     Codex runs it as its Stop hook too: the input and output are the same.
  cursor-stop        When the Cursor agent finishes: the same review. With error findings it
                     prints {"followup_message":...}, which Cursor sends to the agent.

When ${DEFAULT_BASELINE} is in the project root, the findings in it are accepted and do not
block. Any internal error, and a baseline file that cannot be read, prints one line to stderr and
exits 0, so the hook never blocks the agent.
`;

const say = (line: string): void => void process.stderr.write(`qa-core-review: ${line}\n`);
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
const posix = (value: string): string => value.split(path.sep).join('/');
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Every character of a path, escaped for the glob matcher, so a file name with `*` or `{` matches only itself. */
const exactGlob = (file: string): string => file.replace(/[\\*?{},]/g, '\\$&');

/** The folder `file` sits in, among the candidates, or null. */
function rootFor(file: string, candidates: Array<string | undefined>): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const relative = path.relative(path.resolve(candidate), file);
    if (relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)) return path.resolve(candidate);
  }
  return null;
}

async function readStdin(): Promise<Record<string, unknown>> {
  if (process.stdin.isTTY) throw new Error('expected the hook JSON of the agent on stdin');
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!isObject(parsed)) throw new Error('the hook input on stdin is not a JSON object');
  return parsed;
}

/** Section 14.1 a): review the one file Claude just wrote, static rules only, and exit 2 on an error finding. */
async function postEdit(input: Record<string, unknown>): Promise<number> {
  const toolInput = input.tool_input;
  const given = isObject(toolInput) && typeof toolInput.file_path === 'string' ? toolInput.file_path : null;
  if (given === null || given === '') return 0;
  const cwd = typeof input.cwd === 'string' ? input.cwd : process.cwd();
  const file = path.resolve(cwd, given);
  const root = rootFor(file, [cwd, process.env.CLAUDE_PROJECT_DIR]);
  if (root === null || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return 0;
  const relative = posix(path.relative(root, file));

  const report = await reviewEditedFile(root, relative, loadConfig({ root }).config);
  if (report === null) return 0;
  withBaseline(root, report);
  if (!hasErrors(report)) return 0;
  process.stderr.write(postEditReport(relative, report, toolCommand(root).prefix));
  return 2;
}

/**
 * The review of one root-relative file, static rules only. Null when the file is not a test file
 * of any adapter, is excluded, or is a Tier 3 file with no patterns (no LLM in hooks). The parser
 * loads only the grammar of that file.
 */
export async function reviewEditedFile(root: string, relative: string, config: ResolvedConfig, parser?: TreeSitterService): Promise<Report | null> {
  // The file goes in as a glob, not as a named file: a named file skips the include globs, and
  // here a file that no adapter counts as a test must be left alone.
  const { report } = await runReview({ root, config: { ...config, failOn: 'error' }, paths: { files: [], folders: [], globs: [exactGlob(relative)] }, ...(parser ? { parser } : {}) });
  const result = report.files.find((entry) => entry.file === relative);
  return !result || result.parseStatus === 'llm-only' ? null : report;
}

/** Changed lines since HEAD plus untracked files, or every file git knows in a repo with no commit yet. Null outside git. */
function changedSinceHead(root: string): ChangedLines | null {
  if (git(['rev-parse', '--is-inside-work-tree'], root)?.trim() !== 'true') return null;
  if (git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], root) === null) {
    return new Map((gitListFiles(root) ?? []).map((file) => [file, 'all']));
  }
  return changedLines(root, { base: 'HEAD' });
}

/**
 * The review of the test files changed since the last commit, when it has an error finding.
 * Null when there is nothing to send back: no change, no test file, no error, or no git.
 */
async function changedReport(root: string, config: ResolvedConfig, event: string): Promise<Report | null> {
  const lines = changedSinceHead(root);
  if (lines === null) {
    say(`the ${event} hook reviews the test files changed since the last commit, and this folder is not in a git repository. Nothing was reviewed.`);
    return null;
  }
  if (lines.size === 0) return null;
  const { report } = await runReview({ root, config: { ...config, failOn: 'error' }, diff: { base: 'HEAD', lines } });
  if (report.files.length === 0) return null;
  withBaseline(root, report);
  return report;
}

/** Accepts the findings of the project's baseline file, when it has one, as review does by default. */
function withBaseline(root: string, report: Report): void {
  const found = findBaseline(root, undefined, false);
  if (found) applyBaseline(report, found.file, found.shown);
}

/** True when the report has an error finding that is not suppressed and not in the baseline. */
function hasErrors(report: Report): boolean {
  return report.findings.some((finding) => !finding.suppressed && finding.baselined !== true && finding.severity === 'error');
}

/** Section 14.1 b): when Claude stops, review what changed and send it back with the findings. */
async function stop(input: Record<string, unknown>): Promise<number> {
  if (input.stop_hook_active === true) return 0;
  const root = path.resolve(typeof input.cwd === 'string' ? input.cwd : process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
  const { config } = loadConfig({ root });
  const gate = config.claude.stopGate;
  if (gate === 'off') return 0;

  const report = await changedReport(root, config, 'Stop');
  if (report === null) return 0;
  if (gate === 'ui') return stopWithPage(root, config, report);
  if (!hasErrors(report)) return 0;
  process.stdout.write(`${JSON.stringify({ decision: 'block', reason: stopPrompt(report, toolCommand(root).prefix) })}\n`);
  return 0;
}

/**
 * Section 14.1 b) 5: the review page in gate mode. Changes requested: the feedback prompt goes back
 * to Claude as a block. Approved: no output. Claude Code hides stderr of a hook that is running, so
 * the address there is for the debug log; the browser is opened unless `ui.open` is false, and the
 * address is in `gate-url.txt` in the output folder while the page is open.
 */
async function stopWithPage(root: string, config: ResolvedConfig, report: Report): Promise<number> {
  const outputDir = path.resolve(root, config.output.dir);
  const shown = (file: string): string => posix(path.relative(root, file));
  const result = await serveReview({ root, config, report, outputDir, shown, gate: true, log: (text) => void process.stderr.write(text) });
  if (result === null) {
    // Ctrl+C, the hook timeout of Claude Code, or 2 hours with no request. The decisions are kept for the next run.
    say(`the review page was closed before Finish, so nothing was sent to Claude. Decisions are saved in ${shown(path.join(outputDir, 'session.json'))}.`);
    return 0;
  }
  if (result.outcome === 'changes-requested') process.stdout.write(`${JSON.stringify({ decision: 'block', reason: result.prompt })}\n`);
  return 0;
}

/**
 * Section 14.2: the stop hook of Cursor. Cursor runs project hooks in the project folder and sends
 * the agent a non-empty `followup_message` as the next user message. Its `loop_limit` (5 by
 * default) stops a loop. A run that was aborted or failed is left alone.
 */
async function cursorStop(input: Record<string, unknown>): Promise<number> {
  if (input.status !== undefined && input.status !== 'completed') return 0;
  const roots = input.workspace_roots;
  const root = path.resolve(Array.isArray(roots) && typeof roots[0] === 'string' ? roots[0] : process.cwd());
  const report = await changedReport(root, loadConfig({ root }).config, 'stop');
  if (report === null || !hasErrors(report)) return 0;
  process.stdout.write(`${JSON.stringify({ followup_message: stopPrompt(report, toolCommand(root).prefix) })}\n`);
  return 0;
}

const HOOKS: Readonly<Record<string, (input: Record<string, unknown>) => Promise<number>>> = { 'claude-post-edit': postEdit, 'claude-stop': stop, 'cursor-stop': cursorStop };

export async function hook(argv: string[]): Promise<number> {
  const { values, positionals } = parse(argv, ['help']);
  if (values.help) {
    process.stdout.write(HOOK_USAGE);
    return 0;
  }
  const name = positionals[0];
  if (name === undefined || !Object.hasOwn(HOOKS, name)) throw new UsageError(`hook needs one of ${Object.keys(HOOKS).join(', ')}${name === undefined ? '' : `, not "${name}"`}`);
  if (positionals.length > 1) throw new UsageError(`hook ${name} takes no arguments (got "${positionals[1]}")`);
  try {
    return await HOOKS[name]!(await readStdin());
  } catch (error) {
    // One line, and exit 0: the user's agent goes on as if the hook were not there.
    if (error instanceof BaselineError) {
      say(`hook ${name} skipped: ${oneLine(error.message)}. Fix it, or write it again with qa-core-review baseline update.`);
      return 0;
    }
    const message = error instanceof Error ? error.message : String(error);
    say(`hook ${name} skipped because of an internal error: ${oneLine(message)}`);
    return 0;
  }
}
