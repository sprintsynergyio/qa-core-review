// Cursor and Codex setup (SPEC.md Section 14.2): the test file globs of the detected adapters,
// the Cursor rule, the merge of the Cursor stop hook into `.cursor/hooks.json`, and the marked
// qa-core-review section of `AGENTS.md`. Nothing here writes a file or runs a review.
import { builtinProfiles } from '../adapters/index.js';
import type { ResolvedConfig } from '../config/types.js';
import { discover } from '../discover/files.js';
import { languageName } from '../model/languages.js';
import { withCommand } from './claude.js';

const TOOL = 'qa-core-review';

/** The first line of the AGENTS.md section. `init --codex` adds nothing when it is in the file. */
export const CODEX_BEGIN = `<!-- ${TOOL} -->`;
/** The last line of the section, so that `--force` can replace the section and nothing else. */
export const CODEX_END = `<!-- /${TOOL} -->`;

/** The index of the `}` that closes the `{` at `open`, or -1. A `\` escapes the next character. */
function closingBrace(glob: string, open: number): number {
  let depth = 0;
  for (let i = open; i < glob.length; i += 1) {
    if (glob[i] === '\\') i += 1;
    else if (glob[i] === '{') depth += 1;
    else if (glob[i] === '}' && (depth -= 1) === 0) return i;
  }
  return -1;
}

/** Splits the body of `{a,b{c,d}}` on its top-level commas. */
function alternatives(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === '\\') i += 1;
    else if (body[i] === '{') depth += 1;
    else if (body[i] === '}') depth -= 1;
    else if (body[i] === ',' && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

/**
 * `**\/*.{spec,test}.ts` becomes `**\/*.spec.ts` and `**\/*.test.ts`. Cursor separates the globs
 * of a rule with commas, so a glob for Cursor may not hold `{a,b}`.
 */
export function expandBraces(glob: string): string[] {
  for (let i = 0; i < glob.length; i += 1) {
    if (glob[i] === '\\') {
      i += 1;
    } else if (glob[i] === '{') {
      const close = closingBrace(glob, i);
      if (close === -1) return [glob];
      const head = glob.slice(0, i);
      const tails = expandBraces(glob.slice(close + 1));
      return alternatives(glob.slice(i + 1, close)).flatMap((part) => expandBraces(head + part).flatMap((start) => tails.map((tail) => start + tail)));
    }
  }
  return [glob];
}

/** The test files a project has, as include globs, and what they were taken from. */
export interface AgentGlobs {
  /** Include globs as written in the adapters or the config, which may hold `{a,b}`. */
  globs: string[];
  /** One line per source, for the output of `init`: "python (Python)". */
  covered: string[];
  /** Tier 3 languages with test files but no static rules and no `generic` config entry. */
  skipped: string[];
}

/**
 * The include globs of the adapters this project has: an adapter counts when detection found one
 * of its projects or discovery found one of its test files. `include` in the config replaces them,
 * as it does for a review. Tier 3 files count only through a `generic` config entry with patterns,
 * because only those get static rules.
 */
export function agentGlobs(root: string, config: ResolvedConfig): AgentGlobs {
  const discovery = discover(root, config);
  const found = new Set([...discovery.projects.map((project) => project.adapterId), ...discovery.files.map((file) => file.adapterId)]);
  const profiles = builtinProfiles.filter((profile) => profile.id !== 'generic' && found.has(profile.id));
  const generic = config.generic.filter((entry) => entry.patterns !== undefined);
  const covered = [
    ...profiles.map((profile) => `${profile.id} (${profile.languages.map(languageName).join(', ')})`),
    ...generic.map((entry) => `generic (${languageName(entry.language)}, from the config)`),
  ];
  const withEntry = new Set(generic.map((entry) => entry.language.toLowerCase()));
  const skipped = [...new Set(discovery.files.filter((file) => file.adapterId === 'generic' && file.languageHint !== null).map((file) => file.languageHint!))]
    .filter((hint) => !withEntry.has(hint.toLowerCase())).map(languageName);
  const globs = config.include ?? [...profiles.flatMap((profile) => profile.defaultInclude), ...generic.map((entry) => entry.glob)];
  return { globs: [...new Set(globs)], covered: config.include ? ['the include globs of the config'] : covered, skipped };
}

/** The globs for the `globs:` line of a Cursor rule: no braces, comma-separated, as Cursor reads them. */
export function cursorGlobs(globs: readonly string[]): string {
  return [...new Set(globs.flatMap(expandBraces))].filter((glob) => !glob.includes(',')).join(', ');
}

/** The Cursor rule from its template, with the globs and the command filled in. */
export function cursorRule(template: string, globs: readonly string[], prefix: string): string {
  const line = cursorGlobs(globs);
  return withCommand(template.replace('globs: {{globs}}', line === '' ? 'globs:' : `globs: ${line}`), prefix);
}

/** The sentence of the AGENTS.md section that names the test files. */
function testFilesSentence(globs: readonly string[]): string {
  if (globs.length === 0) return `No test files were found when this section was written. It applies to test files in any language that ${TOOL} reviews.`;
  return `Test files in this project match ${globs.map((glob) => `\`${glob}\``).join(', ')}.`;
}

/** The AGENTS.md section from its template: begin marker, text, end marker, with a final newline. */
export function codexSection(template: string, globs: readonly string[], prefix: string): string {
  return `${withCommand(template.replace('{{testFiles}}', testFilesSentence(globs)), prefix).replace(/\r\n/g, '\n').trimEnd()}\n`;
}

/** What to do with AGENTS.md: the new text, or null to leave it as it is, and one line for the output. */
export interface AgentsMdChange {
  text: string | null;
  line: string;
}

/**
 * Adds the section at the end of AGENTS.md, or creates the file. When the begin marker is there,
 * nothing changes, except with `force`: then the text between the two markers is replaced and the
 * rest of the file stays byte for byte the same. A section that is one of `others` (this tool's own
 * section with another command) is replaced without `force`, so it runs the tool the way the
 * project has it: nobody edited it.
 */
export function withCodexSection(current: string | null, section: string, force: boolean, others: readonly string[] = []): AgentsMdChange {
  const file = 'AGENTS.md';
  if (current === null || current.trim() === '') return { text: section, line: `Wrote ${file}` };
  const eol = current.includes('\r\n') ? '\r\n' : '\n';
  const ours = section.replace(/\n/g, eol);
  const begin = current.indexOf(CODEX_BEGIN);
  if (begin === -1) {
    const gap = current.endsWith(`${eol}${eol}`) ? '' : current.endsWith(eol) ? eol : `${eol}${eol}`;
    return { text: `${current}${gap}${ours}`, line: `Added the ${TOOL} section to the end of ${file}` };
  }
  const end = current.indexOf(CODEX_END, begin);
  const there = end === -1 ? null : current.slice(begin, end + CODEX_END.length);
  if (there !== null && there === ours.trimEnd()) return { text: null, line: `${file} already has the ${TOOL} section and it is up to date. Nothing to do.` };
  const own = there !== null && others.some((other) => there === other.replace(/\n/g, eol).trimEnd());
  if (own) return { text: `${current.slice(0, begin)}${ours.trimEnd()}${current.slice(end + CODEX_END.length)}`, line: `Replaced the ${TOOL} section of ${file}, so it runs the tool the way this project has it` };
  if (!force) return { text: null, line: `${file} already has the ${TOOL} section (${CODEX_BEGIN}), so it was not changed. Use --force to replace the section.` };
  if (there === null) return { text: null, line: `${file} has ${CODEX_BEGIN} but not ${CODEX_END}, so the section cannot be replaced safely. Delete the old section and run init --codex again.` };
  return { text: `${current.slice(0, begin)}${ours.trimEnd()}${current.slice(end + CODEX_END.length)}`, line: `Replaced the ${TOOL} section of ${file}` };
}

/** A hooks file that cannot be merged safely. `init` stops and changes nothing. */
export class HooksFileError extends Error {}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The stop hook entry of `.cursor/hooks.json`. */
export const cursorStopHook = (prefix: string): { command: string; timeout: number } => ({ command: `${prefix} hook cursor-stop`, timeout: 120 });

/**
 * Adds the stop hook to the object of `.cursor/hooks.json`, in place. Keeps every other key and
 * hook, and adds nothing when a stop hook already runs `hook cursor-stop`, with npx or without.
 */
export function mergeCursorHooks(file: Record<string, unknown>, prefix: string): { changed: boolean; line: string } {
  if (file.hooks !== undefined && !isObject(file.hooks)) throw new HooksFileError('"hooks" is not an object');
  const hooks = (file.hooks ?? {}) as Record<string, unknown>;
  const stop = hooks.stop ?? [];
  if (!Array.isArray(stop)) throw new HooksFileError('"hooks.stop" is not a list');
  const pattern = new RegExp(`(^|[\\s/\\\\])${TOOL}(\\.js|\\.cmd|\\.exe)?\\s+hook\\s+cursor-stop(\\s|$)`);
  if (stop.some((entry) => isObject(entry) && typeof entry.command === 'string' && pattern.test(entry.command))) {
    return { changed: false, line: '.cursor/hooks.json already runs the stop hook (cursor-stop). Nothing to do.' };
  }
  const entry = cursorStopHook(prefix);
  stop.push(entry);
  // Cursor needs the version. A file without one gets 1, the only version there is.
  if (file.version === undefined) file.version = 1;
  file.hooks = { ...hooks, stop };
  return { changed: true, line: `Added the stop hook to .cursor/hooks.json: ${entry.command}` };
}
