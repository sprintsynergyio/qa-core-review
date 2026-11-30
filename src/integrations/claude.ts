// Claude Code integration (SPEC.md Section 14.1): the texts the two hooks print, the command
// that `init --claude` writes into `.claude/settings.json`, and the merge of those hooks into
// a settings file the user already has. Nothing here reads stdin or runs a review.
import fs from 'node:fs';
import path from 'node:path';
import { languageName } from '../model/languages.js';
import type { FileResult, Finding, Report } from '../rules/types.js';

/** The sentence that ends the report of the post-edit hook, word for word from the spec. */
export const POST_EDIT_LAST_LINE = 'Fix these test problems before you continue. Do not delete tests or weaken assertions to silence them.';
/** Claude Code shows at most this many lines of the post-edit report. */
export const POST_EDIT_MAX_LINES = 40;
/** The Stop hook prompt lists at most this many tests or files, so the reason stays readable. */
export const STOP_MAX_ITEMS = 30;

const TOOL = 'qa-core-review';
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
const clip = (text: string, max = 400): string => (text.length > max ? `${text.slice(0, max - 3)}...` : text);
const open = (findings: readonly Finding[]): Finding[] => findings.filter((finding) => !finding.suppressed);

/** How the project runs the tool: from its own node_modules, or the binary on PATH. */
export interface ToolCommand {
  /** `npx --no-install qa-core-review` or `qa-core-review`. */
  prefix: string;
  /** Why this one was picked, for the output of `init`. */
  why: string;
}

/**
 * `npx --no-install qa-core-review` when the project's package.json lists qa-core-review or the
 * package is in its node_modules, otherwise `qa-core-review`, the binary on PATH.
 */
export function toolCommand(root: string): ToolCommand {
  const binary: ToolCommand = { prefix: TOOL, why: `this project has no package.json with ${TOOL} installed, so the hooks call the ${TOOL} binary on PATH` };
  let manifest: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return binary;
    manifest = parsed as Record<string, unknown>;
  } catch {
    return binary;
  }
  const npx = `npx --no-install ${TOOL}`;
  for (const field of ['devDependencies', 'dependencies', 'optionalDependencies']) {
    const deps = manifest[field];
    if (deps !== null && typeof deps === 'object' && Object.hasOwn(deps, TOOL)) return { prefix: npx, why: `package.json lists ${TOOL} in ${field}` };
  }
  if (fs.existsSync(path.join(root, 'node_modules', TOOL, 'package.json'))) return { prefix: npx, why: `${TOOL} is installed in node_modules` };
  return binary;
}

/** The plain-text report of the post-edit hook: at most 40 lines, ending with the fixed sentence. */
export function postEditReport(file: string, report: Report, command: string): string {
  const errors = open(report.findings).filter((finding) => finding.severity === 'error');
  const titles = new Map(report.files.flatMap((result) => result.tests.map((test) => [test.id, test.fullTitle] as const)));
  const header = `${TOOL} found ${errors.length} test ${errors.length === 1 ? 'problem' : 'problems'} in ${file}:`;
  const blocks = errors.map((finding) => {
    const title = finding.testId === null ? '' : ` "${clip(oneLine(titles.get(finding.testId) ?? ''), 120)}"`;
    const lines = [`${finding.ruleId} line ${finding.location.startLine}${title}: ${clip(oneLine(finding.message))}`];
    if (finding.fix !== '') lines.push(`  Fix: ${clip(oneLine(finding.fix))}`);
    return lines;
  });
  // Room for the header and the last sentence, and for one line that says how many were left out.
  const room = POST_EDIT_MAX_LINES - 2;
  const lines: string[] = [];
  let shown = 0;
  for (const block of blocks) {
    const left = blocks.length - shown - 1;
    if (lines.length + block.length + (left > 0 ? 1 : 0) > room) break;
    lines.push(...block);
    shown += 1;
  }
  if (shown < blocks.length) lines.push(`...and ${blocks.length - shown} more. Run \`${command} ${file}\` to see them all.`);
  return `${[header, ...lines, POST_EDIT_LAST_LINE].join('\n')}\n`;
}

/** "Python, pytest", or only the language when the runner is not known. */
function idiom(result: FileResult | undefined): string {
  if (!result) return '';
  const language = languageName(result.languageHint ?? result.language);
  return result.runner === 'unknown' ? ` (${language})` : ` (${language}, ${result.runner})`;
}

/** "fix: wait for a condition" as in the template: the first letter of a sentence is lower case. */
const lowerFirst = (text: string): string => (/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);

function findingLine(finding: Finding): string {
  const fix = finding.fix === '' ? '' : ` Fix: ${clip(lowerFirst(oneLine(finding.fix)))}`;
  return `- ${finding.ruleId} (line ${finding.location.startLine}): ${clip(oneLine(finding.message))}${fix}`;
}

/**
 * The feedback prompt of the Stop hook in "report" mode, in the shape of SPEC.md Section 13.4.
 * No person has decided anything here, so a test with an error finding is "rejected", a test
 * with only warnings gets "comments", and info findings are left out.
 */
export function stopPrompt(report: Report, command: string): string {
  const findings = open(report.findings).filter((finding) => finding.severity !== 'info');
  const results = new Map(report.files.map((result) => [result.file, result]));
  const tests = new Map(report.files.flatMap((result) => result.tests.map((test) => [test.id, test] as const)));
  // One item per test, and one per file for the findings outside any test, in report order.
  const items = new Map<string, { heading: string; findings: Finding[] }>();
  for (const finding of findings) {
    const test = finding.testId === null ? undefined : tests.get(finding.testId);
    const key = test ? `test\0${test.id}` : `file\0${finding.location.file}`;
    let item = items.get(key);
    if (!item) {
      const where = test ? `${test.location.file}:${test.location.startLine} "${clip(oneLine(test.fullTitle), 160)}"` : finding.location.file;
      item = { heading: `### ${where}${idiom(results.get(finding.location.file))}`, findings: [] };
      items.set(key, item);
    }
    item.findings.push(finding);
  }
  const rejected = [...items.values()].filter((item) => item.findings.some((finding) => finding.severity === 'error'));
  const comments = [...items.values()].filter((item) => !rejected.includes(item));
  const testCount = report.summary.tests;
  const fileCount = report.summary.files;
  const passed = report.files.flatMap((result) => result.tests).filter((test) => test.verdict === 'pass').length;

  const out = [
    `# Test review feedback from ${TOOL}`,
    '',
    rejected.length > 0 ? 'Outcome: CHANGES REQUESTED' : 'Outcome: APPROVED',
    `Reviewed: ${testCount} ${testCount === 1 ? 'test' : 'tests'} in ${fileCount} changed ${fileCount === 1 ? 'file' : 'files'}, by the static rules. Rejected ${rejected.length}, comment only ${comments.length}, no findings ${passed}.`,
    '',
  ];
  if (rejected.length > 0) {
    out.push('Please fix the rejected tests below. Keep the other tests unchanged. Do not delete a test to make it pass, and do not weaken an assertion. After the fix, every test must still be able to fail when the feature is broken.', '');
  }
  let listed = 0;
  const section = (title: string, list: typeof rejected): void => {
    if (list.length === 0) return;
    out.push(title, '');
    for (const item of list) {
      if (listed >= STOP_MAX_ITEMS) break;
      out.push(item.heading, ...item.findings.map(findingLine), '');
      listed += 1;
    }
  };
  section('## Rejected', rejected);
  section('## Comments (change only if you agree)', comments);
  const total = rejected.length + comments.length;
  if (listed < total) out.push(`${total - listed} more tests or files have findings. Run \`${command} --diff HEAD\` to see them all.`, '');
  out.push(`When done, run \`${command} --diff HEAD\` and make sure it reports no errors.`);
  return `${out.join('\n')}\n`;
}

/** The two hook entries of SPEC.md Section 14.1 c). */
export function claudeHooks(prefix: string): Record<'PostToolUse' | 'Stop', { matcher?: string; command: string; timeout: number }> {
  return {
    PostToolUse: { matcher: 'Write|Edit|MultiEdit', command: `${prefix} hook claude-post-edit`, timeout: 30 },
    Stop: { command: `${prefix} hook claude-stop`, timeout: 120 },
  };
}

/** A settings file that cannot be merged safely. `init` stops and changes nothing. */
export class SettingsError extends Error {}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** True when a hook entry of the event already runs this hook, with npx or without. */
function hasHook(groups: unknown[], subcommand: string): boolean {
  const pattern = new RegExp(`(^|[\\s/\\\\])${TOOL}(\\.js|\\.cmd|\\.exe)?\\s+hook\\s+${subcommand}(\\s|$)`);
  return groups.some((group) => isObject(group) && Array.isArray(group.hooks)
    && group.hooks.some((hook) => isObject(hook) && typeof hook.command === 'string' && pattern.test(hook.command)));
}

/**
 * Adds the two hooks to the settings object, in place. Never removes or changes an entry that
 * is there, and adds nothing for an event that already runs its hook. Returns one line per event
 * that says what happened.
 */
export function mergeClaudeSettings(settings: Record<string, unknown>, prefix: string): { changed: boolean; lines: string[] } {
  if (settings.hooks !== undefined && !isObject(settings.hooks)) throw new SettingsError('"hooks" is not an object');
  const hooks = (settings.hooks ?? {}) as Record<string, unknown>;
  const lines: string[] = [];
  let changed = false;
  for (const [event, entry] of Object.entries(claudeHooks(prefix))) {
    const groups = hooks[event] ?? [];
    if (!Array.isArray(groups)) throw new SettingsError(`"hooks.${event}" is not a list`);
    const subcommand = entry.command.split(' ').at(-1)!;
    if (hasHook(groups, subcommand)) {
      lines.push(`.claude/settings.json already runs the ${event} hook (${subcommand}). Nothing to do.`);
      continue;
    }
    groups.push({ ...(entry.matcher ? { matcher: entry.matcher } : {}), hooks: [{ type: 'command', command: entry.command, timeout: entry.timeout }] });
    hooks[event] = groups;
    lines.push(`Added the ${event} hook to .claude/settings.json: ${entry.command}`);
    changed = true;
  }
  settings.hooks = hooks;
  return { changed, lines };
}
