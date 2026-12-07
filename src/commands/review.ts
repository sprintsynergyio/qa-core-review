// The `review` command (SPEC.md Sections 11.1 to 11.3): run the static rules over the test
// files, write report.json, print the result, and exit 1 when a finding is at or above the
// --fail-on level.
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { loadConfig } from '../config/load.js';
import type { FailOn, LlmMode, ResolvedConfig } from '../config/types.js';
import type { PathSelection } from '../discover/files.js';
import { changedLines, DiffError, type ChangedLines } from '../discover/diff.js';
import { runReview } from '../engine/run.js';
import { failsAt } from '../engine/verdict.js';
import { addTooLongFindings, DEFAULT_MODELS, dropNoAdapterFindings, LLM_MODES, planLlmReview, PROMPT_FILE, runLlmReview, skipNotices } from '../llm/index.js';
import { promptDocument } from '../llm/prompt.js';
import { endpointOf, PROVIDERS } from '../llm/providers.js';
import { llmRules } from '../llm/rules.js';
import { createTreeSitterService } from '../parse/treesitter.js';
import { readAssetText } from '../assets.js';
import { FRAMEWORK_IDS, LANGUAGE_IDS } from '../model/types.js';
import { formatJunit } from '../report/junit.js';
import { formatMarkdown } from '../report/markdown.js';
import { emptyDiffNote, formatPretty, formatSummary, useColor } from '../report/pretty.js';
import { formatSarif } from '../report/sarif.js';
import { builtinRules } from '../rules/index.js';
import type { Report } from '../rules/types.js';
import { applyBaseline, BaselineError, DEFAULT_BASELINE, findBaseline, type LoadedBaseline } from '../baseline.js';
import { isOutside, posix, shownPath } from '../util/paths.js';
import { choiceFlag, listFlag, parse, UsageError, type OptionName } from './args.js';

export const REVIEW_USAGE = `Usage: qa-core-review review [paths...] [flags]
       qa-core-review [paths...] [flags]

Reviews test files with the static rules and writes report.json. With no paths it reviews
every test file under the root. Paths can be files, folders or globs.

Flags:
  --diff <base>         Review only the tests whose lines changed since the branch left <base>, plus changes
                        that are not committed and untracked test files. --diff HEAD: only uncommitted changes.
  --staged              Like --diff, for what git add has staged. Made for pre-commit hooks.
  --fail-on <level>     error, warn, info or never. Exit 1 when a finding is at or above the level. Default: error.
  --rules <list>        Only run these rule ids (comma separated).
  --disable <list>      Skip these rule ids.
  --language <list>     Only review these languages, for example typescript,python.
  --framework <name>    Use this runner for every reviewed file.
  --format <list>       Comma list of pretty, json, sarif, markdown, junit. Default: pretty. pretty is the text view,
                        the others are files: report.json (always written), report.sarif, report.md, report.junit.xml.
  --stdout <format>     Print json, sarif, markdown or junit to stdout instead of the text view, for piping.
  --output <dir>        Folder for the report files. Default: .qa-core/review
  --llm <mode>          off, anthropic, openai or claude-code. Default: off, which makes no network call.
                        anthropic and openai send the reviewed test files to that provider, with your own key from
                        ANTHROPIC_API_KEY or OPENAI_API_KEY, and only after you agree. claude-code sends nothing: it
                        writes llm-prompt.md for the Claude Code session that is running. See docs/privacy.md.
  --llm-model <id>      The model to ask. Default: llm.model in the config, then the default of the provider.
  --yes-send-code       Agree to send code in anthropic or openai mode without being asked. A run with no terminal
                        needs this, or QA_CORE_REVIEW_SEND_CODE=1.
  --dump-model          Also write model.json, the normalized model of every file.
  --max-findings <n>    Stop printing findings after n. The report file keeps all of them. Default: 200.
  --quiet               Print only the summary line, and the line of the baseline when one was used.
  --no-color            No colors. Colors are also off with NO_COLOR set and when the output is not a terminal.
  --baseline <file>     Accept the findings recorded in this file, so the run fails only on a new finding.
                        Default: ${DEFAULT_BASELINE} in the root, when it exists. Write it with
                        "qa-core-review baseline update". See: qa-core-review baseline --help
  --no-baseline         Do not use a baseline file, also when ${DEFAULT_BASELINE} exists.
  --root <dir>          Project root. Report paths are relative to it. Default: the current folder.
  --config <file>       Config file. Default: found from the root upward.
  --help, -h            Print this help.

Exit codes: 0 no finding at or above --fail-on, 1 findings, 2 usage or config error, 3 internal error.
`;

export const REVIEW_FLAGS = ['help', 'diff', 'staged', 'format', 'root', 'config', 'output', 'stdout', 'fail-on', 'rules', 'disable', 'language', 'framework', 'dump-model', 'max-findings', 'no-color', 'quiet', 'llm', 'llm-model', 'yes-send-code', 'baseline', 'no-baseline'] as const;
const FILE_FORMATS = ['json', 'sarif', 'markdown', 'junit'] as const;

/** Sorts the paths of the command line into files, folders and globs, relative to the root. */
function selectPaths(paths: readonly string[], root: string): PathSelection | undefined {
  if (paths.length === 0) return undefined;
  const selection: PathSelection = { files: [], folders: [], globs: [] };
  for (const given of paths) {
    const absolute = path.resolve(given);
    const relative = posix(path.relative(root, absolute));
    if (isOutside(relative)) throw new UsageError(`path is outside the root: ${given}`);
    const stat = fs.statSync(absolute, { throwIfNoEntry: false });
    if (stat?.isDirectory()) selection.folders.push(relative === '' ? '.' : relative);
    else if (stat) selection.files.push(relative);
    else if (/[*?{]/.test(given)) selection.globs.push(relative);
    else throw new UsageError(`path not found: ${given}`);
  }
  return selection;
}

/**
 * The baseline of a run: --baseline, or the default file when it exists, or none with
 * --no-baseline. A file that cannot be used is a usage error (exit 2).
 */
export function baselineFor(root: string, values: Partial<Record<OptionName, string | boolean>>): LoadedBaseline | null {
  const given = typeof values.baseline === 'string' ? values.baseline : undefined;
  if (given !== undefined && values['no-baseline']) throw new UsageError('use --baseline or --no-baseline, not both');
  try {
    return findBaseline(root, given, values['no-baseline'] === true);
  } catch (error) {
    if (!(error instanceof BaselineError)) throw error;
    const hint = error.message.startsWith('no baseline file') ? ` Record the current findings with: qa-core-review baseline update --baseline ${(given ?? '').replaceAll('\\', '/')}` : '';
    throw new UsageError(`${error.message}.${hint}`);
  }
}

/** What the command takes from the outside world for LLM mode. Tests give their own. */
export interface ReviewIo {
  /** True when a person can be asked a question. Default: stdin and stderr are both a terminal. */
  interactive?: boolean;
  /** Asks a question and gives the answer. Default: on stderr, reading stdin. */
  ask?: (question: string) => Promise<string>;
  env?: NodeJS.ProcessEnv;
  fetch?: typeof fetch;
}

/** Asks on stderr and reads one line from stdin. Stdout stays free for the report. */
export async function askOnTerminal(question: string): Promise<string> {
  const terminal = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return await terminal.question(question);
  } finally {
    terminal.close();
  }
}

/** A finished review: the report, the files written for it, and what the flags asked for. */
export interface ReviewRun {
  root: string;
  config: ResolvedConfig;
  report: Report;
  outputDir: string;
  /** The report files that were written, as they are shown: relative to the root when inside it. */
  written: string[];
  formats: readonly string[];
  maxFindings: number;
  /** The report in one of the file formats, for --stdout. */
  texts: Record<(typeof FILE_FORMATS)[number], () => string>;
  /** A path as it is shown to the user. */
  shown(file: string): string;
}

/** Runs the review that the flags and paths ask for and writes report.json and the other report files. Used by `review` and `ui`. */
export async function runFromFlags(values: Partial<Record<OptionName, string | boolean>>, positionals: readonly string[], io: ReviewIo = {}): Promise<ReviewRun> {
  const root = path.resolve(typeof values.root === 'string' ? values.root : '.');
  if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) throw new UsageError(`--root is not a folder: ${String(values.root)}`);

  const ruleIds = [...builtinRules, ...llmRules].map((rule) => rule.id);
  const onlyRules = listFlag('rules', values.rules, ruleIds, 'rule id');
  const disabledRules = listFlag('disable', values.disable, ruleIds, 'rule id');
  const languages = listFlag('language', values.language, LANGUAGE_IDS, 'language');
  const framework = choiceFlag('framework', values.framework, FRAMEWORK_IDS);
  const failOn = choiceFlag<FailOn>('fail-on', values['fail-on'], ['error', 'warn', 'info', 'never']);
  const formatFlag = listFlag('format', values.format, ['pretty', ...FILE_FORMATS], 'format');
  choiceFlag('stdout', values.stdout, FILE_FORMATS);
  const llmFlag = choiceFlag<LlmMode>('llm', values.llm, LLM_MODES);
  const maxFindings = typeof values['max-findings'] === 'string' ? Number(values['max-findings']) : 200;
  if (!Number.isInteger(maxFindings) || maxFindings < 0) throw new UsageError(`--max-findings must be a whole number, 0 or more, not "${String(values['max-findings'])}"`);

  // Diff mode. A folder that is not a git repo, or a base git does not know, is a usage error.
  if (typeof values.diff === 'string' && values.staged) throw new UsageError('use --diff or --staged, not both');
  let diff: { base: string; lines: ChangedLines } | undefined;
  try {
    if (typeof values.diff === 'string') diff = { base: values.diff, lines: changedLines(root, { base: values.diff }) };
    else if (values.staged) diff = { base: 'staged', lines: changedLines(root, { staged: true }) };
  } catch (error) {
    if (error instanceof DiffError) throw new UsageError(error.message);
    throw error;
  }

  // SPEC.md Section 12.2: an unknown rule id under "rules" is a warning, not an error.
  const loaded = loadConfig({ root, knownRuleIds: ruleIds, ...(typeof values.config === 'string' ? { configPath: values.config } : {}) });
  for (const warning of loaded.warnings) process.stderr.write(`qa-core-review: warning: ${warning}\n`);
  const config = { ...loaded.config, ...(languages ? { languages } : {}), ...(framework ? { framework } : {}), ...(failOn ? { failOn } : {}) };
  const llmMode = llmFlag ?? config.llm.mode;
  // A provider mode: everything that can be wrong with the call is said now, before a file is read.
  const env = io.env ?? process.env;
  const provider = llmMode === 'anthropic' || llmMode === 'openai' ? PROVIDERS[llmMode] : null;
  let sending: { key: string; model: string; endpoint: URL; agreed: boolean } | null = null;
  if (provider) {
    const key = env[provider.keyEnv]?.trim();
    if (!key) throw new UsageError(`LLM mode "${provider.id}" needs your key in the ${provider.keyEnv} environment variable`);
    const model = (typeof values['llm-model'] === 'string' ? values['llm-model'] : null) ?? config.llm.model ?? DEFAULT_MODELS[provider.id];
    if (!model) throw new UsageError(`LLM mode "${provider.id}" needs a model: this build has no default one. Use --llm-model <id> or "llm": { "model": "<id>" } in the config`);
    let endpoint: URL;
    try {
      endpoint = endpointOf(provider, env);
    } catch (error) {
      throw new UsageError((error as Error).message);
    }
    const agreed = values['yes-send-code'] === true || env.QA_CORE_REVIEW_SEND_CODE === '1';
    const interactive = io.interactive ?? (process.stdin.isTTY === true && process.stderr.isTTY === true);
    if (!agreed && !interactive) {
      throw new UsageError(`LLM mode "${provider.id}" sends test code to ${endpoint.host}. This run has no terminal to ask you on, so confirm it with --yes-send-code or QA_CORE_REVIEW_SEND_CODE=1`);
    }
    sending = { key, model, endpoint, agreed };
  }
  const baseline = baselineFor(root, values);
  const paths = selectPaths(positionals, root);
  const parser = createTreeSitterService();
  const { report, models, notices } = await runReview({
    root, config, parser, ...(paths ? { paths } : {}), ...(onlyRules ? { onlyRules } : {}), ...(disabledRules ? { disabledRules } : {}), ...(diff ? { diff } : {}),
  });

  // claude-code mode: no network call. The prompt for the running Claude Code session is written next to the report.
  let promptText: string | null = null;
  if (llmMode === 'claude-code') {
    const plan = await planLlmReview({ root, config, report, models, parser });
    report.mode.llm = llmMode;
    addTooLongFindings(report, plan, config);
    dropNoAdapterFindings(report, plan);
    notices.push(...skipNotices(plan, config, ['unreadable', 'over-limit']));
    promptText = promptDocument(plan.entries, readAssetText('schemas/llm-output.schema.json'), skipNotices(plan, config));
  }
  for (const notice of notices) process.stderr.write(`qa-core-review: ${notice}\n`);

  // A provider mode: say what would be sent and where (Section 16.2, rule 2), ask unless the user agreed already, then send.
  if (provider && sending) {
    const say = (line: string): void => void process.stderr.write(`qa-core-review: ${line}\n`);
    const plan = await planLlmReview({ root, config, report, models, parser });
    const { host } = sending.endpoint;
    const files = `${plan.entries.length} ${plan.entries.length === 1 ? 'file' : 'files'}`;
    for (const notice of skipNotices(plan, config, ['unreadable', 'over-limit'])) say(notice);
    const send = (): Promise<string[]> => runLlmReview({
      provider, endpoint: sending.endpoint, model: sending.model, key: sending.key, plan, report, config, diff: diff?.lines, onlyRules, disabledRules, ...(io.fetch ? { fetch: io.fetch } : {}),
    });
    if (plan.entries.length === 0) {
      // With no file in the plan this sends nothing. It still writes the mode and the files that were too long into the report.
      say(`LLM review (${provider.id}): no test file to send.`);
      await send();
    } else {
      say(`LLM review (${provider.id}, model ${sending.model}): ${files}, ${plan.chars} characters, to ${host}${config.llm.redact ? `, with ${plan.redactions} ${plan.redactions === 1 ? 'value' : 'values'} redacted` : ', not redacted'}:`);
      for (const entry of plan.entries) process.stderr.write(`  ${entry.file.path} (${entry.source.length} characters)${entry.subject ? ` with ${entry.subject.path} (${entry.subject.source.length} characters)` : ''}\n`);
      const answer = sending.agreed ? 'y' : await (io.ask ?? askOnTerminal)(`Send ${files} to ${host}? (y/N) `);
      if (!/^\s*y(es)?\s*$/i.test(answer)) say('Nothing was sent. The report has the static findings only.');
      else for (const notice of await send()) say(notice);
    }
  }

  // Last, so that findings of the LLM review are matched too.
  if (baseline) applyBaseline(report, baseline.file, baseline.shown);

  // report.json is always written. Paths are shown relative to the root when they are inside it.
  const outputDir = path.resolve(root, typeof values.output === 'string' ? values.output : config.output.dir);
  const shown = (file: string): string => shownPath(root, file);
  const write = (name: string, text: string): string => {
    const file = path.join(outputDir, name);
    try {
      fs.mkdirSync(outputDir, { recursive: true });
      fs.writeFileSync(file, text);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOTDIR' || code === 'EEXIST' || code === 'EACCES' || code === 'EPERM' || code === 'EROFS') throw new UsageError(`cannot write to --output ${shown(outputDir)} (${code})`);
      throw error;
    }
    return shown(file);
  };
  const json = (data: unknown): string => `${JSON.stringify(data, null, 2)}\n`;
  const formats = formatFlag ?? config.output.formats;
  const reportJson = shown(path.join(outputDir, 'report.json'));
  const texts = {
    json: (): string => json(report),
    sarif: (): string => json(formatSarif(report, builtinRules)),
    markdown: (): string => formatMarkdown(report, { reportPath: reportJson }),
    junit: (): string => formatJunit(report, config.failOn),
  };
  const names = { sarif: 'report.sarif', markdown: 'report.md', junit: 'report.junit.xml' } as const;
  const written = [write('report.json', texts.json())];
  for (const format of ['sarif', 'markdown', 'junit'] as const) {
    if (formats.includes(format)) written.push(write(names[format], texts[format]()));
  }
  if (values['dump-model']) written.push(write('model.json', json(models)));
  if (promptText !== null) {
    written.push(write(PROMPT_FILE, promptText));
    process.stderr.write(`qa-core-review: the prompt for the deep review is in ${written.at(-1)}. Nothing was sent. Ask Claude Code to read it and do the review it describes.\n`);
  }
  return { root, config, report, outputDir, written, formats, maxFindings, texts, shown };
}

export async function review(argv: string[], io: ReviewIo = {}): Promise<number> {
  const { values, positionals } = parse(argv, REVIEW_FLAGS);
  if (values.help) {
    process.stdout.write(REVIEW_USAGE);
    return 0;
  }
  const stdout = choiceFlag('stdout', values.stdout, FILE_FORMATS);
  const { config, report, written, formats, maxFindings, texts } = await runFromFlags(values, positionals, io);
  if (stdout) process.stdout.write(texts[stdout]());
  // Only files were asked for: the text view is left out, and two lines say what happened and where the files are.
  else if (!formats.includes('pretty')) {
    const empty = emptyDiffNote(report);
    process.stdout.write(`${empty === null ? '' : `${empty}\n`}${formatSummary(report)}\nReports: ${written.join(', ')}\n`);
  }
  else {
    process.stdout.write(formatPretty(report, {
      color: useColor({ noColorFlag: values['no-color'] === true, env: process.env, isTTY: process.stdout.isTTY === true }), quiet: values.quiet === true, maxFindings,
      reportPaths: written,
      // The classic Windows console cannot show the middle dot. Windows Terminal can.
      unicode: process.platform !== 'win32' || process.env.WT_SESSION !== undefined,
    }));
  }
  return failsAt(report.findings, config.failOn) ? 1 : 0;
}
