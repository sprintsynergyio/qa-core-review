// `init` (SPEC.md Sections 11.1, 14.1, 15.4 and 15.5) sets the tool up in a project: a config
// file with every key at its default, the CI file of one provider, the hook entry for the
// pre-commit framework, the Claude Code hooks, command and skill, the Cursor rule and stop hook,
// and the Codex section of AGENTS.md (Section 14.2).
//
// A file the user already has is never replaced, with one exception under --force: a file
// that only this tool writes (its config file, its own GitHub workflow, the Claude Code
// command and skill, and the Cursor rule), and the marked qa-core-review section of AGENTS.md.
// Settings of the user are merged, never rewritten.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml, stringify } from 'yaml';
import { readAssetText } from '../assets.js';
import { defaultConfigFile } from '../config/defaults.js';
import { CONFIG_FILE_NAMES, loadConfig } from '../config/load.js';
import { agentGlobs, codexSection, cursorRule, HooksFileError, mergeCursorHooks, withCodexSection } from '../integrations/agents.js';
import { mergeClaudeSettings, SettingsError, TOOL_PREFIXES, toolCommand, withCommand } from '../integrations/claude.js';
import { choiceFlag, parse, UsageError } from './args.js';

export const INIT_USAGE = `Usage: qa-core-review init [--config [json|yaml]] [--ci <provider>] [--pre-commit] [--claude] [--cursor] [--codex] [--force] [--root <dir>]

Sets the tool up in a project. With no flag it writes qa-core-review.config.json with every
key at its default value.

Flags:
  --config [json|yaml]   Write the config file, in this format. Default: json.
  --ci <provider>        Write the CI file for github, gitlab, azure, jenkins or bitbucket. A file that is
                         already there is not changed: the template is printed, for you to copy from.
  --pre-commit           Add the hook to .pre-commit-config.yaml, for the pre-commit framework.
  --claude               Add the Claude Code hooks to .claude/settings.json (other settings and hooks are
                         kept), and write the /qa-review command and the qa-core-review skill in .claude/.
  --cursor               Write the Cursor rule .cursor/rules/qa-core-review.mdc, with the test file globs
                         of the detected languages, and add the stop hook to .cursor/hooks.json.
  --codex                Add the qa-core-review section to AGENTS.md (the rest of the file is kept), or
                         create the file.
  --force                Replace a config file that is already there, also one in the other format,
                         a .github/workflows/qa-core-review.yml that is already there, the Claude Code
                         command and skill, the Cursor rule, and the qa-core-review section of AGENTS.md.
                         It never changes hooks in .claude/settings.json or .cursor/hooks.json.
  --root <dir>           The project folder. Default: the current folder.
  --help, -h             Print this help.
`;

const SCHEMA_URL = 'https://raw.githubusercontent.com/sprintsynergyio/qa-core-review/main/schemas/config.schema.json';
const TOOL = 'qa-core-review';

interface CiTarget {
  /** The template, as an asset name. */
  template: string;
  /** Where it goes in the project, with '/' separators. */
  target: string;
  /** The part of the template to copy into a pipeline file that is already there. */
  part: string;
  /** True for a file that only this tool writes, which --force may replace. */
  own: boolean;
}

/** The CI providers of SPEC.md Section 15.5. */
export const CI_TARGETS: Readonly<Record<string, CiTarget>> = {
  github: { template: 'templates/ci/github.yml', target: '.github/workflows/qa-core-review.yml', part: 'job', own: true },
  gitlab: { template: 'templates/ci/gitlab.yml', target: '.gitlab-ci.yml', part: 'job', own: false },
  azure: { template: 'templates/ci/azure.yml', target: 'azure-pipelines.yml', part: 'steps', own: false },
  jenkins: { template: 'templates/ci/Jenkinsfile', target: 'Jenkinsfile', part: 'stage', own: false },
  bitbucket: { template: 'templates/ci/bitbucket.yml', target: 'bitbucket-pipelines.yml', part: 'step', own: false },
};

export const PRE_COMMIT_CONFIG = '.pre-commit-config.yaml';
const PRE_COMMIT_SNIPPET = 'templates/precommit/pre-commit-config.snippet.yaml';
const HOOK_REPO = 'https://github.com/sprintsynergyio/qa-core-review';

const say = (line: string): void => void process.stdout.write(`${line}\n`);
const readIfThere = (file: string): string | null => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
const sameText = (a: string, b: string): boolean => a.replace(/\r\n/g, '\n').trimEnd() === b.replace(/\r\n/g, '\n').trimEnd();

function writeConfig(root: string, format: 'json' | 'yaml', force: boolean): void {
  const existing = CONFIG_FILE_NAMES.filter((name) => fs.existsSync(path.join(root, name)));
  if (existing.length > 0 && !force) throw new UsageError(`${existing[0]} is already there. Use --force to replace it`);
  const config = defaultConfigFile();
  const name = `qa-core-review.config.${format}`;
  // With --force an older config under another name goes too: left in place it could be the one that is found first.
  for (const old of existing.filter((candidate) => candidate !== name)) {
    fs.rmSync(path.join(root, old));
    say(`Removed ${old}`);
  }
  const text = format === 'json'
    ? `${JSON.stringify({ $schema: SCHEMA_URL, ...config }, null, 2)}\n`
    : `# qa-core-review config. Every key is at its default value. Schema: ${SCHEMA_URL}\n${stringify(config)}`;
  fs.writeFileSync(path.join(root, name), text);
  say(`Wrote ${name}`);
}

/** Writes the CI file of one provider. A pipeline file that is already there stays as it is, and the template is printed. */
function writeCi(root: string, provider: string, force: boolean): void {
  const { template, target, part, own } = CI_TARGETS[provider]!;
  const text = readAssetText(template);
  const file = path.join(root, ...target.split('/'));
  const current = readIfThere(file);
  if (current === null || (own && force && !sameText(current, text))) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    say(`Wrote ${target}`);
  } else if (sameText(current, text)) {
    say(`${target} is already there and up to date. Nothing to do.`);
  } else if (current.includes(TOOL)) {
    say(`${target} already runs ${TOOL}. Nothing to do.${own ? ' Use --force to replace it with the template.' : ''}`);
  } else {
    say(`${target} is already there, so it was not changed. Copy the ${TOOL} ${part} from this template into it:\n\n${text.trimEnd()}`);
  }
}

/**
 * The config of the pre-commit framework with the hook added at the end of its `repos` list,
 * or null when that cannot be done by adding lines at the end of the file. The result is
 * parsed again and compared with the old list, so nothing the user wrote can change.
 */
export function withPreCommitHook(current: string, snippet: string): string | null {
  const reposOf = (text: string): unknown[] | null => {
    try {
      const parsed: unknown = parseYaml(text);
      if (parsed === null || typeof parsed !== 'object' || !('repos' in parsed)) return null;
      // `repos:` with nothing under it yet is an empty list.
      return Array.isArray(parsed.repos) ? parsed.repos : parsed.repos === null ? [] : null;
    } catch {
      return null;
    }
  };
  const before = reposOf(current);
  if (before === null) return null;
  const eol = current.includes('\r\n') ? '\r\n' : '\n';
  const lines = current.split(/\r?\n/);
  // New lines at the end of the file join the list only when `repos:` is the last top-level key and is written as a block.
  const topLevel = lines.filter((line) => /^[^\s#-][^#]*:/.test(line));
  if (!/^repos:\s*(#.*)?$/.test(topLevel.at(-1) ?? '')) return null;
  const start = lines.lastIndexOf(topLevel.at(-1)!);
  const firstItem = lines.slice(start + 1).find((line) => /^\s*- /.test(line));
  const indent = firstItem === undefined ? '  ' : /^\s*/.exec(firstItem)![0];
  const added = snippet.replace(/\r\n/g, '\n').trimEnd().split('\n').map((line) => indent + line.replace(/^ {2}/, ''));
  const merged = `${current.replace(/\s*$/, '')}${eol}${added.join(eol)}${eol}`;
  const after = reposOf(merged);
  const kept = after !== null && after.length === before.length + 1 && JSON.stringify(after.slice(0, -1)) === JSON.stringify(before);
  const last = after?.at(-1) as { repo?: unknown; hooks?: Array<{ id?: unknown }> } | undefined;
  return kept && last?.repo === HOOK_REPO && last.hooks?.[0]?.id === TOOL ? merged : null;
}

/** Adds the hook to `.pre-commit-config.yaml`, or prints the lines to add when the file cannot be changed safely. */
function addPreCommit(root: string): void {
  const snippet = readAssetText(PRE_COMMIT_SNIPPET);
  const file = path.join(root, PRE_COMMIT_CONFIG);
  const current = readIfThere(file);
  if (current === null) {
    fs.writeFileSync(file, `repos:\n${snippet}`);
    say(`Wrote ${PRE_COMMIT_CONFIG}`);
  } else if (current.includes(HOOK_REPO)) {
    say(`${PRE_COMMIT_CONFIG} already has the ${TOOL} hook. Nothing to do.`);
  } else {
    const merged = withPreCommitHook(current, snippet);
    if (merged === null) {
      say(`${PRE_COMMIT_CONFIG} was not changed, because the hook cannot be added to it safely. Add these lines under "repos:" yourself:\n\n${snippet.trimEnd()}`);
    } else {
      fs.writeFileSync(file, merged);
      say(`Added the ${TOOL} hook to ${PRE_COMMIT_CONFIG}`);
    }
  }
}

/** The files of `init --claude` that only this tool writes, so --force may replace them: asset, place in the project. */
export const CLAUDE_FILES: ReadonlyArray<readonly [string, string]> = [
  ['templates/claude/commands/qa-review.md', '.claude/commands/qa-review.md'],
  ['skill/SKILL.md', '.claude/skills/qa-core-review/SKILL.md'],
];
const CLAUDE_SETTINGS = '.claude/settings.json';

/** Section 14.1 c): merges the two hooks into `.claude/settings.json` and writes the command and the skill. */
function addClaude(root: string, force: boolean): void {
  const file = path.join(root, ...CLAUDE_SETTINGS.split('/'));
  const { current, value: settings } = readJsonObject(file, CLAUDE_SETTINGS, '--claude');
  const command = toolCommand(root);
  say(`The hooks and the /qa-review command run \`${command.prefix}\`: ${command.why}.`);
  let merged: ReturnType<typeof mergeClaudeSettings>;
  try {
    merged = mergeClaudeSettings(settings, command.prefix, loadConfig({ root }).config.claude.stopGate);
  } catch (error) {
    if (error instanceof SettingsError) throw new UsageError(`${CLAUDE_SETTINGS} was not changed, because ${error.message}. Add the hooks by hand, see docs/integrations.md`);
    throw error;
  }
  if (merged.changed) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
    if (current === null) say(`Wrote ${CLAUDE_SETTINGS}`);
  }
  for (const line of merged.lines) say(line);
  for (const [asset, target] of CLAUDE_FILES) {
    const template = readAssetText(asset);
    writeOwnFile(root, target, withCommand(template, command.prefix), force, otherPrefixes(command.prefix).map((prefix) => withCommand(template, prefix)));
  }
}

/** The commands the project does not use, for files this tool wrote earlier with one of them. */
const otherPrefixes = (prefix: string): string[] => TOOL_PREFIXES.filter((other) => other !== prefix);

/**
 * Writes a file that only this tool writes: kept when it was changed, unless --force. A file that
 * is word for word one of `others` (this tool's own text with the other command) was not edited,
 * so it is replaced without --force and then runs the tool the same way as the hooks.
 */
function writeOwnFile(root: string, target: string, text: string, force: boolean, others: readonly string[] = []): void {
  const out = path.join(root, ...target.split('/'));
  const there = readIfThere(out);
  if (there !== null && sameText(there, text)) {
    say(`${target} is already there and up to date. Nothing to do.`);
  } else if (there !== null && !force && others.some((other) => sameText(there, other))) {
    fs.writeFileSync(out, text);
    say(`Replaced ${target}, so it runs the tool the way this project has it.`);
  } else if (there !== null && !force) {
    say(`${target} is already there and was changed, so it was kept. Use --force to replace it.`);
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text);
    say(`${there === null ? 'Wrote' : 'Replaced'} ${target}`);
  }
}

/** Reads a JSON settings file of an agent as an object. Missing or empty: an empty object. */
function readJsonObject(file: string, shown: string, flag: string): { current: string | null; value: Record<string, unknown> } {
  const current = readIfThere(file);
  if (current === null || current.trim() === '') return { current, value: {} };
  let parsed: unknown;
  try {
    parsed = JSON.parse(current);
  } catch (error) {
    throw new UsageError(`${shown} is not valid JSON (${(error as Error).message}), so it was not changed. Fix it and run init ${flag} again`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new UsageError(`${shown} does not hold a JSON object, so it was not changed`);
  return { current, value: parsed as Record<string, unknown> };
}

/** The test file globs of the project, with one line that says where they come from. */
function projectGlobs(root: string): string[] {
  const found = agentGlobs(root, loadConfig({ root }).config);
  if (found.covered.length > 0) say(`Test files of: ${found.covered.join(', ')}.`);
  else say('No test files or projects of a language with static rules were found, so the globs are empty. Run init again with --force after you add tests.');
  if (found.skipped.length > 0) say(`Not covered, because ${TOOL} has no static rules for them yet: ${found.skipped.join(', ')} (a "generic" config entry with patterns adds them).`);
  return found.globs;
}

export const CURSOR_RULE = '.cursor/rules/qa-core-review.mdc';
const CURSOR_HOOKS = '.cursor/hooks.json';

/** Section 14.2: the Cursor rule with the globs of the detected adapters, and the stop hook. */
function addCursor(root: string, globs: () => string[], force: boolean): void {
  const hooksFile = path.join(root, ...CURSOR_HOOKS.split('/'));
  // Read the hooks file first: when it cannot be merged, nothing at all is written.
  const { current, value } = readJsonObject(hooksFile, CURSOR_HOOKS, '--cursor');
  const command = toolCommand(root);
  let merged: ReturnType<typeof mergeCursorHooks>;
  try {
    merged = mergeCursorHooks(value, command.prefix);
  } catch (error) {
    if (error instanceof HooksFileError) throw new UsageError(`${CURSOR_HOOKS} was not changed, because ${error.message}. Add the hook by hand, see docs/integrations.md`);
    throw error;
  }
  const template = readAssetText('templates/cursor/qa-core-review.mdc');
  const found = globs();
  writeOwnFile(root, CURSOR_RULE, cursorRule(template, found, command.prefix), force, otherPrefixes(command.prefix).map((prefix) => cursorRule(template, found, prefix)));
  say(`The stop hook and the rule run \`${command.prefix}\`: ${command.why}.`);
  if (merged.changed) {
    fs.mkdirSync(path.dirname(hooksFile), { recursive: true });
    fs.writeFileSync(hooksFile, `${JSON.stringify(value, null, 2)}\n`);
    if (current === null) say(`Wrote ${CURSOR_HOOKS}`);
  }
  say(merged.line);
}

/** Section 14.2: the qa-core-review section at the end of AGENTS.md. */
function addCodex(root: string, globs: () => string[], force: boolean): void {
  const file = path.join(root, 'AGENTS.md');
  const template = readAssetText('templates/codex/AGENTS.snippet.md');
  const found = globs();
  const command = toolCommand(root);
  say(`The AGENTS.md section runs \`${command.prefix}\`: ${command.why}.`);
  const others = otherPrefixes(command.prefix).map((prefix) => codexSection(template, found, prefix));
  const change = withCodexSection(readIfThere(file), codexSection(template, found, command.prefix), force, others);
  if (change.text !== null) fs.writeFileSync(file, change.text);
  say(change.line);
}

export function init(argv: string[]): number {
  // `--config` may come with no value. parseArgs wants one, so give it the default.
  const args = argv.flatMap((argument, index) => (argument === '--config' && (argv[index + 1] ?? '-').startsWith('-') ? [argument, 'json'] : [argument]));
  const { values, positionals } = parse(args, ['help', 'config', 'force', 'root', 'ci', 'pre-commit', 'claude', 'cursor', 'codex']);
  if (values.help) return process.stdout.write(INIT_USAGE), 0;
  if (positionals.length > 0) throw new UsageError(`init takes no arguments (got "${positionals[0]}")`);
  const format = choiceFlag('config', values.config, ['json', 'yaml']);
  const provider = choiceFlag('ci', values.ci, Object.keys(CI_TARGETS));
  const root = path.resolve(typeof values.root === 'string' ? values.root : '.');
  if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) throw new UsageError(`--root is not a folder: ${String(values.root)}`);

  // With no target the config file is the target. The other targets alone leave the config alone.
  const other = provider !== undefined || values['pre-commit'] || values.claude || values.cursor || values.codex;
  if (format !== undefined || !other) writeConfig(root, format ?? 'json', values.force === true);
  if (provider !== undefined) writeCi(root, provider, values.force === true);
  if (values['pre-commit']) addPreCommit(root);
  if (values.claude) addClaude(root, values.force === true);
  // Detection runs once, also when both agents are set up.
  let found: string[] | undefined;
  const globs = (): string[] => (found ??= projectGlobs(root));
  if (values.cursor) addCursor(root, globs, values.force === true);
  if (values.codex) addCodex(root, globs, values.force === true);
  return 0;
}
