// Turns a Robot Framework file into the normalized model (SPEC.md Section 9.4).
// The format is sections and keywords, so this is a line parser. It does not run Robot.
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { HelperDef } from '../types.js';
import type {
  Modifier, NAssertion, NExpr, NFile, NHook, NResource, NSelector, NSuite, NTest, NTryBlock, NWait, Span,
} from '../../model/types.js';
import {
  ASSERTION_KEYWORDS, BROWSER_KEYWORDS, BROWSER_RELEASE_KEYWORDS, CONDITIONAL_SKIP_KEYWORDS, FILE_HOOKS,
  LOCATOR_PREFIXES, SKIP_KEYWORDS, SKIP_TAGS, SLEEP_KEYWORDS,
} from './vocab.js';

const SECTION = /^\s*\*{3}\s*(.*?)\s*\*{3}\s*$/;
const BROKEN_SECTION = /^\s*\*{3}(?!\s*\S.*\*{3}\s*$)/;

export interface RobotModel {
  file: NFile;
  helpers: HelperDef[];
  resources: string[];
}

interface Line {
  line: number;
  indent: number;
  cells: string[];
  comment: string | null;
  raw: string;
}

interface Call {
  line: Line;
  name: string;
  args: string[];
}

const keyOf = (name: string): string => name.replace(/\s+/g, ' ').trim().toLowerCase();
const ASSERTIONS = new Set(ASSERTION_KEYWORDS.map(keyOf));
const SLEEPS = new Set(SLEEP_KEYWORDS.map(keyOf));
const OPENS = new Set(BROWSER_KEYWORDS.map(keyOf));
const CLOSES = new Set(BROWSER_RELEASE_KEYWORDS.map(keyOf));
const SKIPS = new Set(SKIP_KEYWORDS.map(keyOf));
const SKIP_IF = new Set(CONDITIONAL_SKIP_KEYWORDS.map(keyOf));
const HOOK_SETTINGS = new Map(FILE_HOOKS.map((name) => [keyOf(name), name]));

function spanAt(line: number, column: number, text: string): Span {
  return { startLine: line, startColumn: column, endLine: line, endColumn: column + Math.max(text.length, 1) };
}

function lineSpan(line: Line): Span {
  const start = line.raw.length - line.raw.trimStart().length + 1;
  return { startLine: line.line, startColumn: start, endLine: line.line, endColumn: line.raw.length + 1 };
}

/** Space-separated cells (two spaces or a tab) or pipe-separated cells. */
function cellsOf(raw: string): { indent: number; cells: string[] } {
  const pipe = raw.trimStart().startsWith('|');
  if (pipe) {
    const parts = raw.trim().split('|').map((part) => part.trim());
    const inner = parts.slice(1, parts.at(-1) === '' ? -1 : undefined);
    const indented = inner[0] === '';
    return { indent: indented ? 4 : 0, cells: inner.filter((cell, index) => !(index === 0 && cell === '')) };
  }
  const indent = raw.match(/^[ \t]*/)?.[0].length ?? 0;
  const body = raw.trim();
  if (body === '') return { indent, cells: [] };
  return { indent, cells: body.split(/\t+| {2,}/).map((cell) => cell.trim()).filter((cell) => cell !== '') };
}

function linesOf(text: string): { lines: Line[]; broken: boolean } {
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines: Line[] = [];
  let broken = false;
  source.split('\n').forEach((raw, index) => {
    const trimmed = raw.trim();
    const hashAt = raw.search(/(?:^|\s{2,})#(?:\s|$)/);
    const codeOnly = hashAt === -1 ? raw : raw.slice(0, hashAt);
    if (BROKEN_SECTION.test(codeOnly) && !SECTION.test(codeOnly)) broken = true;
    if (trimmed === '' || trimmed.startsWith('#')) {
      lines.push({ line: index + 1, indent: 0, cells: [], comment: trimmed.startsWith('#') ? trimmed.replace(/^#\s?/, '') : null, raw });
      return;
    }
    const hash = raw.search(/(?:^|\s{2,})#(?:\s|$)/);
    const code = hash === -1 ? raw : raw.slice(0, hash);
    const comment = hash === -1 ? null : raw.slice(hash).replace(/^[\s|]*#\s?/, '').trim();
    const parsed = cellsOf(code);
    lines.push({ line: index + 1, indent: parsed.indent, cells: parsed.cells, comment, raw });
  });
  return { lines, broken };
}

function callOf(line: Line): Call | null {
  if (line.cells.length === 0 || line.cells[0]!.startsWith('[')) return null;
  const assigned = line.cells[0]!.endsWith('=');
  const name = assigned ? line.cells[1] : line.cells[0];
  if (!name) return null;
  return { line, name, args: line.cells.slice(assigned ? 2 : 1) };
}

function isLiteral(text: string): { type: 'bool' | 'number' | 'string' | 'null'; value: string } | null {
  const bare = text.replace(/^\$\{(.*)\}$/, '$1');
  if (/^(true|false)$/i.test(bare) && (bare === text || /^\$\{(true|false)\}$/i.test(text))) return { type: 'bool', value: bare.toLowerCase() };
  if (/^(none|null)$/i.test(bare) && (bare === text || /^\$\{(none|null)\}$/i.test(text))) return { type: 'null', value: 'null' };
  if (/^[+-]?\d+(\.\d+)?$/.test(text)) return { type: 'number', value: text };
  const quoted = /^(['"])(.*)\1$/.exec(text);
  if (quoted) return { type: 'string', value: quoted[2]! };
  return null;
}

function expr(text: string): NExpr {
  const literal = isLiteral(text);
  const variable = /^\$\{.+\}$/.test(text);
  return {
    text: clipText(text), normalized: clipText(literal ? literal.value : text), kind: literal ? 'literal' : variable ? 'identifier' : 'other',
    ...(literal ? { literal: { type: literal.type, value: literal.value } } : {}),
    isLocator: isLocator(text), isCount: false, isMock: false,
  };
}

function isLocator(text: string): boolean {
  const lower = text.toLowerCase();
  return LOCATOR_PREFIXES.some((prefix) => lower.startsWith(prefix)) || lower.startsWith('//') || lower.startsWith('(');
}

function assertionKind(name: string): NAssertion['kind'] {
  const key = keyOf(name);
  if (key === 'status should be') return 'status';
  if (key === 'fail') return 'fail-call';
  if (key.startsWith('element should') || key.startsWith('page should')) return 'ui-state';
  if (key.includes('contain')) return 'contains';
  if (key === 'should be true' || key === 'should not be true') return 'truthiness';
  if (key.includes('empty')) return 'nullness';
  if (key.startsWith('should be') || key.startsWith('should not be') || key.startsWith('title should') || key.startsWith('location should')) return 'equality';
  return 'other';
}

/** How many arguments the keyword needs before the check is finished. */
function minArgs(name: string): number {
  const key = keyOf(name);
  if (key === 'fail') return 0;
  if (key === 'should be equal' || key === 'should not be equal' || key === 'should be equal as strings' || key === 'should be equal as numbers' || key === 'should contain' || key === 'should not contain' || key === 'should start with' || key === 'should end with' || key === 'should match' || key === 'should be' || key === 'should not be') return 2;
  return 1;
}

function isAssertion(name: string): boolean {
  const key = keyOf(name);
  if (ASSERTIONS.has(key)) return true;
  if (key.startsWith('should ')) return true;
  if (key.startsWith('element should ') || key.startsWith('page should ') || key.startsWith('title should ')) return true;
  return key.startsWith('wait until ') && (key.includes('contain') || key.includes('should'));
}

function sleepMs(arg: string | undefined): number | null {
  if (arg === undefined) return null;
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|min|h)?$/i.exec(arg.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  if (unit === 'ms') return amount;
  if (unit === 'm' || unit === 'min') return amount * 60_000;
  if (unit === 'h') return amount * 3_600_000;
  return amount * 1000;
}

function locatorOf(call: Call): NSelector | null {
  const value = call.args.find(isLocator);
  if (!value) return null;
  const lower = value.toLowerCase();
  const prefix = LOCATOR_PREFIXES.find((item) => lower.startsWith(item));
  const body = prefix ? value.slice(prefix.length) : value;
  const strategy = prefix === 'xpath=' || lower.startsWith('//') || lower.startsWith('(') ? 'xpath'
    : prefix === 'id=' ? 'id' : prefix === 'name=' ? 'name' : prefix === 'class=' ? 'class' : prefix === 'link=' ? 'link-text' : 'css';
  return { span: lineSpan(call.line), text: clipText(value), api: call.name, strategy, value: clipText(body) };
}

function makeAssertion(call: Call, guarded: boolean, reachable: boolean, viaHelper: string | null): NAssertion {
  const kind = assertionKind(call.name);
  const key = keyOf(call.name);
  const titleCheck = key.startsWith('title should') || key.startsWith('location should');
  const actualText = titleCheck ? null : call.args[0];
  const expectedText = titleCheck ? call.args[0] : call.args[1];
  const page: NExpr = { text: key.startsWith('location') ? 'location' : 'title', normalized: key.startsWith('location') ? 'location' : 'title', kind: 'other', isLocator: false, isCount: false, isMock: false };
  return {
    span: lineSpan(call.line), text: clipText(call.line.cells.join('  ')), kind, library: 'robot',
    actual: titleCheck || actualText == null ? (titleCheck ? page : null) : expr(actualText),
    expected: expectedText == null || kind === 'truthiness' || kind === 'fail-call' || kind === 'ui-state' ? null : expr(expectedText),
    matcher: call.name, negated: key.includes(' not '), soft: false,
    complete: call.args.length >= minArgs(call.name),
    awaited: 'not-needed', guarded, reachable, viaHelper,
    ...(kind === 'status' && typeof actualText === 'string' && /^[+-]?\d+$/.test(actualText) ? { statusCodes: [Number(actualText)] } : {}),
  };
}

/** Splits a body into plain calls, IF/FOR blocks (guarded) and TRY/EXCEPT blocks. */
function blocksOf(body: Line[]): { calls: Array<{ call: Call; guarded: boolean; reachable: boolean }>; tries: NTryBlock[]; releases: boolean } {
  const calls: Array<{ call: Call; guarded: boolean; reachable: boolean }> = [];
  const tries: NTryBlock[] = [];
  let releases = false;
  let depth = 0;
  let guarded = false;
  let dead = false;
  let tryStart: Line | null = null;
  let exceptStart: Line | null = null;
  let tryAssertions = 0;
  let handlerRethrows = false;
  let handlerFails = false;
  let handlerAsserts = false;
  const finishTry = (end: Line): void => {
    if (tryStart === null) return;
    tries.push({
      span: { ...lineSpan(tryStart), endLine: end.line, endColumn: end.raw.length + 1 },
      kind: 'try-catch', assertionsInside: tryAssertions, catches: ['*'], catchesAssertionFailures: true,
      handlerRethrows, handlerFails, handlerAsserts,
    });
    tryStart = null;
    exceptStart = null;
    tryAssertions = 0;
    handlerRethrows = false;
    handlerFails = false;
    handlerAsserts = false;
  };
  for (const line of body) {
    const call = callOf(line);
    const word = keyOf(line.cells[0] ?? '');
    if (word === 'try') { tryStart = line; exceptStart = null; continue; }
    if (word === 'except' || word.startsWith('except ')) { exceptStart = line; continue; }
    if (word === 'if' || word === 'for' || word === 'while') { depth += 1; guarded = true; continue; }
    if (word === 'else' || word === 'else if') { dead = false; continue; }
    if (word === 'end') {
      if (tryStart) finishTry(line);
      if (depth > 0) depth -= 1;
      if (depth === 0) guarded = false;
      continue;
    }
    if (!call) continue;
    const key = keyOf(call.name);
    if (CLOSES.has(key)) releases = true;
    const inHandler = exceptStart !== null;
    const reachable = !dead || inHandler;
    if (isAssertion(call.name)) {
      calls.push({ call, guarded: guarded || inHandler, reachable, });
      if (tryStart && !inHandler) tryAssertions += 1;
      if (inHandler) {
        if (key === 'fail') handlerFails = true;
        else handlerAsserts = true;
      }
    } else {
      calls.push({ call, guarded, reachable: !dead });
    }
    if (inHandler && (key === 'reraise' || key.startsWith('raise'))) handlerRethrows = true;
    if (!guarded && !inHandler && (key === 'fail' || key === 'return' || key === 'return from keyword')) dead = true;
  }
  return { calls, tries, releases };
}

function skipOf(header: Line[], bodyCalls: Call[]): { modifiers: Modifier[]; skip: NTest['skip'] } {
  const tags = header.flatMap((line) => (keyOf(line.cells[0] ?? '') === '[tags]' ? line.cells.slice(1) : []));
  const hit = tags.find((tag) => {
    const key = keyOf(tag);
    return SKIP_TAGS.some((known) => key === known || key.startsWith(`${known}:`));
  });
  const keyword = bodyCalls.find((call) => SKIPS.has(keyOf(call.name)) || SKIP_IF.has(keyOf(call.name)));
  if (keyword && SKIP_IF.has(keyOf(keyword.name))) return { modifiers: [], skip: { unconditional: false, conditional: true, reason: keyword.args[0] ?? null } };
  if (hit || (keyword && SKIPS.has(keyOf(keyword.name)))) {
    const key = hit ? keyOf(hit) : '';
    const prefix = key.startsWith('robot:skip:') ? 'robot:skip:' : key.startsWith('skip:') ? 'skip:' : '';
    const reason = prefix === '' ? keyword?.args[0] ?? null : hit!.slice(hit!.toLowerCase().indexOf(prefix) + prefix.length).trim() || null;
    return { modifiers: ['skip'], skip: { unconditional: true, conditional: false, reason: reason === '' ? null : reason } };
  }
  return { modifiers: [], skip: null };
}

function hookKind(name: string): NHook['kind'] {
  if (name === 'Test Setup') return 'beforeEach';
  if (name === 'Test Teardown') return 'afterEach';
  if (name === 'Suite Setup') return 'beforeAll';
  return 'afterAll';
}

/** Parses one Robot file. `isKnownHelper` is true for a user keyword from another file, such as a `.resource`. */
export function parseRobot(filePath: string, text: string, isKnownHelper: (name: string) => boolean = () => false): RobotModel {
  const { lines, broken } = linesOf(text);
  const suppressions = lines.flatMap((line) => (line.comment ? parseSuppression(line.comment, spanAt(line.line, Math.max(line.raw.indexOf('#'), 0) + 1, line.comment)) ?? [] : []));
  let section = '';
  const tests: Array<{ title: string; header: Line; body: Line[] }> = [];
  const keywords: Array<{ title: string; body: Line[] }> = [];
  const settings: Line[] = [];
  let current: { title: string; header: Line; body: Line[] } | null = null;
  const push = (): void => {
    if (!current) return;
    if (section === 'test cases' || section === 'tasks') tests.push(current);
    else if (section === 'keywords') keywords.push(current);
    current = null;
  };
  for (const line of lines) {
    const sourceLine = line.comment === null ? line.raw : line.raw.slice(0, Math.max(line.raw.search(/(?:^|\s{2,})#(?:\s|$)/), 0));
    const header = SECTION.exec(sourceLine);
    if (header) { push(); section = keyOf(header[1] ?? ''); continue; }
    if (line.cells.length === 0 && line.comment === null) continue;
    if (section === 'settings' && line.indent === 0) { settings.push(line); continue; }
    if ((section === 'test cases' || section === 'tasks' || section === 'keywords') && line.indent === 0 && line.cells.length > 0) {
      push();
      current = { title: line.cells.join(' '), header: line, body: [] };
      continue;
    }
    if (current) current.body.push(line);
  }
  push();

  const helperNames = new Set(keywords.filter((keyword) => blocksOf(keyword.body).calls.some((entry) => isAssertion(entry.call.name))).map((keyword) => keyOf(keyword.title)));
  const resources = settings.filter((line) => keyOf(line.cells[0] ?? '') === 'resource').map((line) => line.cells[1] ?? '').filter((name) => name !== '');
  const fileHooks: NHook[] = settings.flatMap((line) => {
    const kind = HOOK_SETTINGS.get(keyOf(line.cells[0] ?? ''));
    if (!kind) return [];
    const releases = line.cells.slice(1).some((cell) => CLOSES.has(keyOf(cell)));
    const hook: NHook = {
      span: lineSpan(line), kind: hookKind(kind), scope: 'file', releases: releases ? ['driver'] : [],
      assertions: [], waits: [], selectors: [], data: [],
    };
    return [hook];
  });
  const fileReleases = fileHooks.some((hook) => hook.kind === 'afterEach' || hook.kind === 'afterAll') && fileHooks.some((hook) => hook.releases.includes('driver'));

  const counts = new Map<string, number>();
  const models: NTest[] = tests.map((test) => {
    const fullTitle = test.title;
    const occurrence = counts.get(fullTitle) ?? 0;
    counts.set(fullTitle, occurrence + 1);
    const parsed = blocksOf(test.body);
    const { modifiers, skip } = skipOf([test.header, ...test.body.filter((line) => line.cells[0]?.startsWith('['))], parsed.calls.map((entry) => entry.call));
    const template = test.body.some((line) => keyOf(line.cells[0] ?? '') === '[template]');
    const assertions: NAssertion[] = [];
    const waits: NWait[] = [];
    const selectors: NSelector[] = [];
    const resourcesOfTest: NResource[] = [];
    let statements = 0;
    const tokens: string[] = [];
    for (const entry of parsed.calls) {
      statements += 1;
      tokens.push(entry.call.name, ...entry.call.args);
      const key = keyOf(entry.call.name);
      if (helperNames.has(key) || isKnownHelper(entry.call.name)) {
        assertions.push(makeAssertion({ ...entry.call, name: 'Should Be True', args: [] }, entry.guarded, entry.reachable, entry.call.name));
        // The helper call is the check. Drop the invented empty actual by marking it complete through the helper.
        const added = assertions.at(-1)!;
        added.complete = true;
        added.kind = 'other';
        added.actual = null;
        added.text = clipText(entry.call.line.cells.join('  '));
      } else if (isAssertion(entry.call.name)) assertions.push(makeAssertion(entry.call, entry.guarded, entry.reachable, null));
      if (SLEEPS.has(key)) waits.push({ span: lineSpan(entry.call.line), text: clipText(entry.call.line.cells.join('  ')), kind: 'fixed-sleep', ms: sleepMs(entry.call.args[0]) });
      if (key.startsWith('wait until ') && !SLEEPS.has(key)) waits.push({ span: lineSpan(entry.call.line), text: clipText(entry.call.line.cells.join('  ')), kind: 'condition', ms: null });
      const locator = locatorOf(entry.call);
      if (locator) selectors.push(locator);
      if (OPENS.has(key)) {
        resourcesOfTest.push({
          span: lineSpan(entry.call.line), text: clipText(entry.call.line.cells.join('  ')), kind: 'driver', acquiredIn: 'test',
          released: parsed.releases || fileReleases || test.body.some((line) => keyOf(line.cells[0] ?? '') === '[teardown]' && line.cells.slice(1).some((cell) => CLOSES.has(keyOf(cell)))),
          autoManaged: false,
        });
      }
    }
    const end = test.body.at(-1) ?? test.header;
    const model = emptyTest({
      id: testId(filePath, fullTitle, occurrence), title: test.title, fullTitle, suitePath: [], span: { ...lineSpan(test.header), endLine: end.line, endColumn: end.raw.length + 1 },
      bodySpan: test.body.length === 0 ? lineSpan(test.header) : { ...lineSpan(test.body[0]!), endLine: end.line, endColumn: end.raw.length + 1 },
    });
    model.kind = 'keyword-test';
    model.modifiers = modifiers;
    model.skip = skip;
    model.parameterized = template ? { source: 'table', cases: null } : null;
    const templateName = test.body.find((line) => keyOf(line.cells[0] ?? '') === '[template]')?.cells[1];
    if (templateName && (helperNames.has(keyOf(templateName)) || isKnownHelper(templateName) || isAssertion(templateName))) {
      const templateLine = test.body.find((line) => keyOf(line.cells[0] ?? '') === '[template]')!;
      assertions.push({
        span: lineSpan(templateLine), text: clipText(templateLine.cells.join('  ')), kind: 'other', library: 'robot',
        actual: null, expected: null, matcher: templateName, negated: false, soft: false, complete: true,
        awaited: 'not-needed', guarded: false, reachable: true, viaHelper: templateName,
      });
    }
    model.assertions = assertions;
    model.waits = waits;
    model.selectors = selectors;
    model.tryBlocks = parsed.tries;
    model.resources = resourcesOfTest;
    model.statementCount = statements;
    model.bodyHash = tokens.length === 0 ? null : bodyHash(tokens);
    return model;
  });

  const suite: NSuite | null = models.length === 0 ? null : {
    title: sectionName(lines) ?? 'Test Cases', span: sectionSpan(lines), modifiers: [], hooks: [], testIds: models.map((test) => test.id), suites: [],
  };
  const helpers: HelperDef[] = keywords.filter((keyword) => helperNames.has(keyOf(keyword.title))).map((keyword) => ({
    name: keyword.title, owner: null, file: filePath,
    span: keyword.body[0] ? lineSpan(keyword.body[0]) : { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 },
  }));

  const model: NFile = {
    path: filePath, language: 'robot', languageHint: null, adapter: 'robot', tier: 2, runner: 'robot', libraries: [],
    role: models.length > 0 || textIncludesCase(text) ? 'test' : 'support',
    parseStatus: broken ? 'failed' : 'ok',
    capabilities: broken ? [] : ['tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'resources', 'body-hash', 'helpers', 'reachability'],
    suites: suite ? [suite] : [], tests: models, fileHooks, fileMocks: [], fileResources: [], imports: resources.map((source) => ({ span: { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 }, source, names: [], typeOnly: false, framework: false })),
    subject: null, suppressions,
  };
  if (broken) {
    model.tests = [];
    model.suites = [];
  }
  return { file: model, helpers, resources };
}

function textIncludesCase(text: string): boolean {
  return /\*{3}\s*(test cases|tasks)\s*\*{3}/i.test(text);
}

function sectionName(lines: Line[]): string | null {
  const header = lines.find((line) => SECTION.test(line.raw) && /test cases|tasks/i.test(line.raw));
  return header ? (SECTION.exec(header.raw)?.[1] ?? null) : null;
}

function sectionSpan(lines: Line[]): Span {
  const header = lines.find((line) => SECTION.test(line.raw) && /test cases|tasks/i.test(line.raw));
  return header ? lineSpan(header) : { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 };
}

export function robotHelpers(filePath: string, text: string): HelperDef[] {
  return parseRobot(filePath, text).helpers;
}
