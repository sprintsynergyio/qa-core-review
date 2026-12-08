// Gherkin: a line parser for `.feature` files (SPEC.md Section 9.4). It reads the English
// keywords, tags, comments, data tables and doc strings. Like Cucumber, it refuses the whole
// file when a line is out of place: a broken file is reported, not half read.
import { DOC_STRING_FENCES, HEADERS, LANGUAGE_COMMENT, STEP_KEYWORDS, SUPPORTED_DIALECTS } from './vocab.js';

export interface GLine { line: number; column: number; endColumn: number }
export interface GStep extends GLine {
  keyword: string;
  /** Given, When or Then, after And, But and `*` take the type of the step before them. Null for a `*` that comes first. */
  type: 'given' | 'when' | 'then' | null;
  text: string;
  /** The rows of a data table, or the lines of a doc string. */
  argument: string[];
}
export interface GExamples extends GLine { tags: string[]; header: string[] | null; rows: string[][] }
export interface GScenario extends GLine {
  name: string;
  /** The first tag line, or the keyword line. */
  startLine: number;
  endLine: number;
  tags: string[];
  steps: GStep[];
  examples: GExamples[];
}
export interface GContainer extends GLine { name: string; startLine: number; endLine: number; tags: string[]; background: GStep[]; scenarios: GScenario[] }
export interface GFeature extends GContainer { rules: GContainer[] }
export interface GComment extends GLine { text: string }
export interface GherkinDoc {
  feature: GFeature | null;
  comments: GComment[];
  /** Why the file was not read, or null. */
  error: string | null;
}

const HEADER_NAMES = Object.keys(HEADERS).sort((a, b) => b.length - a.length);
const STEP_NAMES = Object.keys(STEP_KEYWORDS);

/** The cells of a table row: `| a | b\|c |`. */
export function cellsOf(row: string): string[] {
  const cells: string[] = [];
  let cell = '';
  const inner = row.trim().replace(/^\|/, '');
  for (let at = 0; at < inner.length; at += 1) {
    const char = inner[at]!;
    if (char === '\\' && at + 1 < inner.length) {
      const next = inner[at + 1]!;
      cell += next === 'n' ? '\n' : next;
      at += 1;
    } else if (char === '|') {
      cells.push(cell.trim());
      cell = '';
    } else cell += char;
  }
  return cells;
}

export function parseGherkin(text: string): GherkinDoc {
  const doc: GherkinDoc = { feature: null, comments: [], error: null };
  const lines = text.split('\n');
  let tags: string[] = [];
  let tagLine = 0;
  let container: GContainer | null = null;
  let scenario: GScenario | null = null;
  let examples: GExamples | null = null;
  /** Where steps go: a background or a scenario. */
  let steps: GStep[] | null = null;
  let step: GStep | null = null;
  let docString: { fence: string } | null = null;
  let lastContent = 0;
  /** True once the block has a step or a table, after which free text is an error. */
  let started = false;

  const fail = (line: number, message: string): GherkinDoc => ({ feature: null, comments: doc.comments, error: `line ${line}: ${message}` });
  const closeScenario = (): void => {
    if (scenario) scenario.endLine = Math.max(lastContent, scenario.line);
    scenario = null;
    examples = null;
  };
  const closeContainer = (): void => {
    closeScenario();
    if (container && container !== doc.feature) container.endLine = Math.max(lastContent, container.line);
  };

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index]!.replace(/\r$/, '');
    const number = index + 1;
    const trimmed = raw.trim();
    const column = raw.length - raw.trimStart().length + 1;
    const at: GLine = { line: number, column, endColumn: raw.trimEnd().length + 1 };

    if (docString) {
      if (trimmed.startsWith(docString.fence)) docString = null;
      else step!.argument.push(trimmed);
      lastContent = number;
      continue;
    }
    if (trimmed === '') continue;
    if (trimmed.startsWith('#')) {
      doc.comments.push({ ...at, text: trimmed });
      const dialect = LANGUAGE_COMMENT.exec(trimmed)?.[1];
      if (dialect && !doc.feature && !(SUPPORTED_DIALECTS as readonly string[]).includes(dialect)) {
        return fail(number, `the dialect "${dialect}" is not supported; only English keywords are read`);
      }
      continue;
    }
    if (trimmed.startsWith('@')) {
      if (tags.length === 0) tagLine = number;
      tags.push(...trimmed.replace(/\s#.*$/, '').split(/\s+/).filter((tag) => tag.startsWith('@')));
      continue;
    }

    const header = HEADER_NAMES.find((name) => trimmed.startsWith(`${name}:`));
    if (header) {
      const kind = HEADERS[header]!;
      const name = trimmed.slice(header.length + 1).trim();
      const startLine = tags.length > 0 ? tagLine : number;
      if (kind === 'feature') {
        if (doc.feature) return fail(number, 'a file can have one Feature only');
        doc.feature = { ...at, name, startLine, endLine: number, tags, background: [], scenarios: [], rules: [] };
        container = doc.feature;
      } else if (!doc.feature || !container) {
        return fail(number, `${header} before Feature`);
      } else if (kind === 'rule') {
        closeContainer();
        container = { ...at, name, startLine, endLine: number, tags, background: [], scenarios: [] };
        doc.feature.rules.push(container);
        steps = null;
      } else if (kind === 'background') {
        if (tags.length > 0) return fail(number, 'a Background cannot have tags');
        if (container.scenarios.length > 0 || container.background.length > 0) return fail(number, 'Background must come before the scenarios');
        closeScenario();
        steps = container.background;
      } else if (kind === 'examples') {
        if (!scenario) return fail(number, 'Examples outside a scenario');
        examples = { ...at, tags, header: null, rows: [] };
        scenario.examples.push(examples);
        steps = null;
      } else {
        closeScenario();
        scenario = { ...at, name, startLine, endLine: number, tags, steps: [], examples: [] };
        container.scenarios.push(scenario);
        steps = scenario.steps;
      }
      tags = [];
      step = null;
      started = false;
      lastContent = number;
      continue;
    }
    if (tags.length > 0) return fail(number, 'tags must be followed by Feature, Rule, Scenario or Examples');

    const keyword = STEP_NAMES.find((name) => trimmed.startsWith(`${name} `) || trimmed === name);
    // Under a Feature, Rule or Examples line, before anything else, any line is description text, as in Cucumber.
    const description = !steps && !examples?.header && !started && doc.feature !== null;
    if (keyword && !description) {
      if (!steps) return fail(number, 'a step outside a scenario or background');
      const own = STEP_KEYWORDS[keyword]!;
      step = { ...at, keyword, type: own ?? steps.at(-1)?.type ?? null, text: trimmed.slice(keyword.length).trim(), argument: [] };
      steps.push(step);
      started = true;
    } else if (trimmed.startsWith('|')) {
      if (examples) {
        if (examples.header) examples.rows.push(cellsOf(trimmed));
        else examples.header = cellsOf(trimmed);
      } else if (step) step.argument.push(cellsOf(trimmed).join('|'));
      else if (!description) return fail(number, 'a table row with no step or Examples above it');
      if (!description) started = true;
    } else if (DOC_STRING_FENCES.some((fence) => trimmed.startsWith(fence)) && !description) {
      if (!step) return fail(number, 'a doc string with no step above it');
      docString = { fence: DOC_STRING_FENCES.find((fence) => trimmed.startsWith(fence))! };
    } else if (!description && (started || !doc.feature)) {
      return fail(number, `unexpected text "${trimmed.slice(0, 40)}"`);
    }
    lastContent = number;
  }
  if (docString) return fail(lines.length, 'a doc string is not closed');
  if (tags.length > 0) return fail(tagLine, 'tags at the end of the file');
  closeContainer();
  if (doc.feature) doc.feature.endLine = Math.max(lastContent, doc.feature.line);
  return doc;
}
