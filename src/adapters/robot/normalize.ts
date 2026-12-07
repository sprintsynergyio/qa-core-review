// Turns a Robot Framework file into the normalized model (SPEC.md Section 9.4).
// The format is sections and rows of cells, so this is a line parser. It does not run Robot.
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { FrameworkId, Modifier, NAssertion, NExpr, NFile, NHook, NResource, NSelector, NSuite, NTest, NTryBlock, NWait, Span } from '../../model/types.js';
import type { HelperDef } from '../types.js';
import * as V from './vocab.js';

/** One logical row: `...` continuation rows are merged into it, and it keeps its first line number. */
export interface Row { line: number; endLine: number; indent: number; cells: string[]; comment: string | null; raw: string }
interface Item { title: string; header: Row; body: Row[] }
export interface RobotDoc { tests: Item[]; keywords: Item[]; settings: Row[]; rows: Row[]; testsHeader: Row | null; broken: boolean }

/** A keyword call after `Run Keyword` and friends are unwrapped. */
interface Atom {
  row: Row; name: string; args: string[]; guarded: boolean; reachable: boolean;
  /** Inside `Run Keyword And Ignore Error` and the like. */
  swallowed: boolean;
  /** Swallowed, but the result is read later, so the call is a question and not a check. */
  probe: boolean;
  /** `Run Keyword And Expect Error`: the failure is the check. */
  expects: boolean;
  /** The try blocks whose protected part holds this call, and the one whose handler does. */
  tries: NTryBlock[]; handler: NTryBlock | null;
}
export interface RobotKeyword { name: string; key: string; pattern: RegExp | null; file: string; header: Row; atoms: Atom[] }

const BDD = new RegExp(`^(?:${V.BDD_PREFIXES.join('|')})\\s+`, 'i');
/** The name Robot looks up: no BDD prefix and no `Library.` prefix. */
const bare = (name: string): string => name.trim().replace(BDD, '').replace(/^(?:\w+\.)+(?=\S)/, '');
/** Robot matches names with case, spaces and underscores ignored. */
export const keyOf = (name: string): string => bare(name).toLowerCase().replace(/[\s_]+/g, '');
const hasWord = (name: string, word: string): boolean => new RegExp(`(?:^|[\\s_])${word}(?:[\\s_]|$)`, 'i').test(bare(name));
const keysOf = (names: readonly string[]): Set<string> => new Set(names.map(keyOf));
const mapOf = <T>(record: Readonly<Record<string, T>>): Map<string, T> => new Map(Object.entries(record).map(([name, value]) => [keyOf(name), value]));

const SECTIONS = new Map(Object.entries(V.SECTIONS).map(([name, kind]) => [name.toLowerCase(), kind]));
const ARITY = mapOf(V.ASSERTION_KEYWORDS);
const WRAPPERS = mapOf(V.WRAPPERS);
const OPERATORS = new Map(Object.entries(V.ASSERTION_OPERATORS));
const NO_STATUS = new Set<string>(V.NO_STATUS_CHECK);
const SLEEPS = keysOf(V.SLEEP_KEYWORDS);
const OPENS = keysOf(V.BROWSER_KEYWORDS);
const CLOSES = keysOf(V.BROWSER_RELEASE_KEYWORDS);
const SKIPS = keysOf(V.SKIP_KEYWORDS);
const SKIP_IF = keysOf(V.CONDITIONAL_SKIP_KEYWORDS);
const STOPS = keysOf(V.STOP_KEYWORDS);
const SKIP_TAGS = keysOf(V.SKIP_TAGS);
const FILE_TAGS = keysOf(V.FILE_TAG_SETTINGS);
const DEFAULT_TAGS = keysOf(V.DEFAULT_TAG_SETTINGS);
const HOOKS = new Map(V.FILE_HOOKS.map((name) => [keyOf(name), name]));
const LIBRARIES = mapOf(V.LIBRARIES);
const GETTER = keyOf(V.GETTER_PREFIX);
const VARIABLE = /^[$@&]\{[^}]+\}(?:\[[^\]]*\])*\s*=?$/;
const BLOCKS = new Set(['FOR', 'WHILE', 'GROUP', 'TRY']);
const GUARDS = new Set(['IF', 'FOR', 'WHILE']);

function rowSpan(row: Row): Span {
  const start = row.raw.length - row.raw.trimStart().length + 1;
  return { startLine: row.line, startColumn: start, endLine: row.line, endColumn: row.raw.length + 1 };
}

/** Space-separated cells (two spaces or a tab) or pipe-separated cells. */
function cellsOf(code: string): { indent: number; cells: string[] } {
  if (code.trimStart().startsWith('|')) {
    const parts = code.trim().split('|').map((part) => part.trim());
    const inner = parts.slice(1, parts.at(-1) === '' ? -1 : undefined);
    return { indent: inner[0] === '' ? 4 : 0, cells: inner.filter((cell, index) => !(index === 0 && cell === '')) };
  }
  const indent = code.match(/^[ \t]*/)![0].length;
  return { indent, cells: code.split(/\t| {2,}/).map((cell) => cell.trim()).filter((cell) => cell !== '') };
}

/** Sections, tests, keywords and settings. A section name Robot does not know makes the file broken. */
export function readDoc(text: string): RobotDoc {
  const doc: RobotDoc = { tests: [], keywords: [], settings: [], rows: [], testsHeader: null, broken: false };
  let section: 'tests' | 'keywords' | 'settings' | 'other' | 'none' = 'none';
  let current: Item | null = null;
  let last: Row | null = null;
  const end = (): void => {
    if (current) (section === 'tests' ? doc.tests : doc.keywords).push(current);
    current = null;
  };
  text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').forEach((raw, index) => {
    // A cell that starts with # starts a comment. `\#` is a literal.
    const hash = raw.search(/(?:^[ \t|]*|\t| {2,})#/);
    const { indent, cells } = cellsOf(hash === -1 ? raw : raw.slice(0, hash));
    const row: Row = { line: index + 1, endLine: index + 1, indent, cells, comment: hash === -1 ? null : raw.slice(hash).replace(/^[\s|]*#\s?/, '').trim(), raw };
    doc.rows.push(row);
    if (cells.length === 0) return;
    if (indent === 0 && cells[0]!.startsWith('*')) {
      end();
      const kind = SECTIONS.get(cells[0]!.replace(/\*/g, ' ').trim().replace(/\s+/g, ' ').toLowerCase());
      if (!kind) doc.broken = true;
      section = kind ?? 'other';
      if (section === 'tests') doc.testsHeader ??= row;
      last = null;
      return;
    }
    if (cells[0] === '...') {
      if (last) {
        last.cells.push(...cells.slice(1));
        last.endLine = row.line;
      }
      return;
    }
    last = row;
    if (section === 'settings') doc.settings.push(row);
    if (section !== 'tests' && section !== 'keywords') return;
    if (indent > 0) {
      current?.body.push(row);
      return;
    }
    end();
    current = { title: cells[0]!, header: row, body: [] };
    // `Name    Keyword    arg` puts the first step on the name row. In a data-driven test it is the first data row.
    last = cells.length > 1 ? { ...row, indent: 1, cells: cells.slice(1) } : null;
    if (last) current.body.push(last);
  });
  end();
  return doc;
}

/** Splits `IF` and `Run Keyword If` arguments into the keyword calls of their branches. */
function branchesOf(args: string[]): string[][] {
  const branches: string[][] = [[]];
  for (let index = 1; index < args.length; index += 1) {
    if (args[index] === 'ELSE IF') { branches.push([]); index += 1; } else if (args[index] === 'ELSE') branches.push([]);
    else branches.at(-1)!.push(args[index]!);
  }
  return branches.filter((branch) => branch.length > 0);
}

type Part = { name: string; args: string[]; guarded: boolean; swallowed: boolean; expects: boolean };
/** The keywords a step runs: `Run Keyword If`, `Run Keywords` and the wrappers in the vocabulary are opened. */
function expand(name: string, args: string[], depth = 0): Part[] {
  const key = keyOf(name);
  const plain: Part = { name, args, guarded: false, swallowed: false, expects: false };
  if (depth > 5) return [plain];
  if (key === keyOf(V.CONDITIONAL_RUN)) return branchesOf(args).flatMap((branch) => expand(branch[0]!, branch.slice(1), depth + 1)).map((part) => ({ ...part, guarded: true }));
  if (key === keyOf(V.RUN_MANY)) {
    const groups = args.includes('AND') ? args.join('\u0000').split('\u0000AND\u0000').map((group) => group.split('\u0000')) : args.map((arg) => [arg]);
    return groups.filter((group) => group[0]).flatMap((group) => expand(group[0]!, group.slice(1), depth + 1));
  }
  const wrapper = WRAPPERS.get(key);
  if (!wrapper || args.length <= wrapper.skip) return [plain];
  if (wrapper.expects) return [{ ...plain, expects: true }];
  return expand(args[wrapper.skip]!, args.slice(wrapper.skip + 1), depth + 1)
    .map((part) => ({ ...part, guarded: part.guarded || wrapper.conditional === true, swallowed: part.swallowed || wrapper.swallows === true }));
}

/** Variable names in a cell list, normalized: `${resp.json()}[id]` and `$resp` are both `resp`. */
function variablesIn(cells: string[]): string[] {
  const text = cells.join(' ');
  return [...text.matchAll(/[$@&%]\{([^}]+)\}|\$([A-Za-z_]\w*)/g)].map((match) => keyOf((match[1] ?? match[2]!).split(/[.[]/)[0]!));
}

function newTry(row: Row, swallowing: boolean): NTryBlock {
  return {
    span: rowSpan(row), kind: 'try-catch', assertionsInside: 0, catches: swallowing ? ['*'] : [], catchesAssertionFailures: swallowing,
    handlerRethrows: false, handlerFails: false, handlerAsserts: false,
  };
}

/** Walks a body: block structure (IF, FOR, WHILE, TRY, GROUP and END), wrappers, and steps that stop the body. */
function analyze(body: Row[]): { atoms: Atom[]; tries: NTryBlock[]; calls: Row[] } {
  const atoms: Atom[] = [];
  const tries: NTryBlock[] = [];
  const calls: Row[] = [];
  const stack: Array<{ word: string; block: NTryBlock | null; part: 'body' | 'except' | 'other' }> = [];
  let dead = false;
  body.forEach((row, index) => {
    if (row.cells[0]!.startsWith('[')) return;
    let assigned = 0;
    while (assigned < row.cells.length - 1 && VARIABLE.test(row.cells[assigned]!)) assigned += 1;
    const [word, ...args] = row.cells.slice(assigned) as [string, ...string[]];
    const top = stack.at(-1);
    if ((word === 'IF' && args.length <= 1) || BLOCKS.has(word)) {
      const block = word === 'TRY' ? newTry(row, false) : null;
      if (block) tries.push(block);
      stack.push({ word, block, part: 'body' });
      return;
    }
    if (word === 'EXCEPT' && top?.block) {
      top.part = 'except';
      const patterns = args.filter((arg, at) => arg !== 'AS' && args[at - 1] !== 'AS' && !arg.startsWith('type='));
      top.block.catches.push(...(patterns.length === 0 ? ['*'] : patterns));
      // An EXCEPT with a pattern only catches errors whose message matches it, which a failed check rarely does.
      if (patterns.length === 0) top.block.catchesAssertionFailures = true;
      dead = false;
      return;
    }
    if (word === 'ELSE' || word === 'ELSE IF' || word === 'FINALLY') {
      if (top) top.part = 'other';
      dead = false;
      return;
    }
    if (word === 'END') {
      const closed = stack.pop();
      if (closed?.block) closed.block.span = { ...closed.block.span, endLine: row.endLine, endColumn: row.raw.length + 1 };
      return;
    }
    if (word === 'BREAK' || word === 'CONTINUE' || word === 'VAR') return;
    const parts = word === 'IF'
      ? branchesOf(args).flatMap((branch) => expand(branch[0]!, branch.slice(1))).map((part) => ({ ...part, guarded: true }))
      : expand(word, args);
    calls.push(row);
    const guarded = stack.some((entry) => GUARDS.has(entry.word));
    const handler = [...stack].reverse().find((entry) => entry.block && entry.part === 'except')?.block ?? null;
    const open = stack.filter((entry) => entry.block && entry.part === 'body').map((entry) => entry.block!);
    const swallowing = parts.some((part) => part.swallowed);
    const names = row.cells.slice(0, assigned).flatMap((cell) => variablesIn([cell]));
    const probe = swallowing && names.length > 0 && body.slice(index + 1).some((later) => variablesIn(later.cells).some((name) => names.includes(name)));
    const lineTry = swallowing && !probe ? newTry(row, true) : null;
    if (lineTry) tries.push(lineTry);
    for (const part of parts) {
      atoms.push({
        row, name: part.name, args: part.args, guarded: guarded || part.guarded || handler !== null, reachable: !dead || handler !== null,
        swallowed: part.swallowed, probe: part.swallowed && probe, expects: part.expects,
        tries: part.swallowed && lineTry ? [...open, lineTry] : open, handler,
      });
    }
    if (stack.every((entry) => entry.word === 'GROUP') && parts.some((part) => !part.guarded && STOPS.has(keyOf(part.name)))) dead = true;
  });
  return { atoms, tries, calls };
}

/** A keyword name with `${...}` parts matches calls with any text there. */
function embeddedPattern(name: string): RegExp | null {
  if (!/\$\{[^}]+\}/.test(name)) return null;
  const parts = bare(name).split(/\$\{[^}]+\}/).map((part) => part.toLowerCase().replace(/[\s_]+/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${parts.join('(.+?)')}$`);
}

export function keywordsOf(filePath: string, doc: RobotDoc): RobotKeyword[] {
  return doc.keywords.map((item) => ({ name: item.title, key: keyOf(item.title), pattern: embeddedPattern(item.title), file: filePath, header: item.header, atoms: analyze(item.body).atoms }));
}

function isLiteral(text: string): NExpr['literal'] | null {
  const bareValue = text.replace(/^\$\{(.*)\}$/, '$1');
  if (/^(true|false)$/i.test(bareValue)) return { type: 'bool', value: bareValue.toLowerCase() };
  if (/^(none|null)$/i.test(bareValue) && bareValue !== text) return { type: 'null', value: 'null' };
  if (/^[+-]?\d+(\.\d+)?$/.test(bareValue)) return { type: 'number', value: bareValue };
  const quoted = /^(['"])(.*)\1$/.exec(text);
  return quoted ? { type: 'string', value: quoted[2]! } : null;
}

/**
 * The locator prefix of a cell, as written in LOCATOR_PREFIXES. SeleniumLibrary also takes
 * `strategy:value` (`xpath://div`, `css:.item`), read here as `strategy=`. A space after the
 * colon is not a locator, so `name: John` stays plain text.
 */
function locatorPrefix(text: string): { prefix: string; length: number } | null {
  const lower = text.toLowerCase();
  for (const prefix of V.LOCATOR_PREFIXES) {
    if (lower.startsWith(prefix)) return { prefix, length: prefix.length };
    const colon = `${prefix.slice(0, -1)}:`;
    if (lower.startsWith(colon) && lower.length > colon.length && !/\s/.test(lower[colon.length]!)) return { prefix, length: colon.length };
  }
  return null;
}

function isLocator(text: string): boolean {
  return locatorPrefix(text) !== null || /^\(*\/\//.test(text);
}

function expr(text: string, isCount = false, kind?: NExpr['kind']): NExpr {
  const literal = isLiteral(text);
  return {
    text: clipText(text), normalized: clipText(literal ? literal.value : text.replace(/\s+/g, ' ')),
    kind: kind ?? (literal ? 'literal' : /^\$\{[^}]+\}$/.test(text) ? 'identifier' : 'other'), ...(literal ? { literal } : {}),
    isLocator: isLocator(text), isCount, isMock: false,
  };
}

function assertionKind(key: string): NAssertion['kind'] {
  if (key === 'statusshouldbe' || key === 'requestshouldbesuccessful') return 'status';
  if (key === 'fail') return 'fail-call';
  if (/^(element|page)should/.test(key)) return 'ui-state';
  if (key.includes('contain')) return 'contains';
  if (/^should(not)?betrue$/.test(key)) return 'truthiness';
  if (key.includes('empty')) return 'nullness';
  if (/^(should(not)?be|titleshould|locationshould|lengthshould|listsshould|elementtextshould|textfieldvalueshould)/.test(key)) return 'equality';
  return 'other';
}

type Base = Pick<NAssertion, 'span' | 'text' | 'library' | 'soft' | 'awaited' | 'guarded' | 'reachable' | 'matcher' | 'negated' | 'viaHelper'>;

/** A check by a library keyword: a `Should` keyword, a Browser getter with an operator, or a request with `expected_status`. */
function libraryCheck(atom: Atom, base: Base): NAssertion | null {
  const key = keyOf(atom.name);
  const status = atom.args.find((arg) => arg.toLowerCase().startsWith(V.EXPECTED_STATUS_ARG));
  const value = status?.slice(V.EXPECTED_STATUS_ARG.length).trim();
  if (value !== undefined && value !== '' && !NO_STATUS.has(value.toLowerCase())) {
    return { ...base, kind: 'status', actual: null, expected: expr(value), complete: true, ...(/^\d+$/.test(value) ? { statusCodes: [Number(value)] } : {}) };
  }
  const at = key.startsWith(GETTER) ? atom.args.findIndex((arg) => OPERATORS.has(arg.trim().toLowerCase().replace(/\s+/g, ' '))) : -1;
  if (at !== -1) {
    const operator = OPERATORS.get(atom.args[at]!.trim().toLowerCase().replace(/\s+/g, ' '))!;
    const actual = [atom.name, ...atom.args.slice(0, at)].join(' ');
    return {
      ...base, kind: operator.kind, matcher: `${atom.name} ${atom.args[at]}`, negated: operator.negated === true,
      actual: expr(actual, key.includes('count'), 'call'), expected: atom.args[at + 1] === undefined ? null : expr(atom.args[at + 1]!),
      complete: atom.args.length > at + 1, ...(operator.operator ? { operator: operator.operator } : {}),
    };
  }
  const waitContains = key.startsWith('waituntil') && key.includes('contain');
  if (!ARITY.has(key) && !hasWord(atom.name, 'should') && !waitContains) return null;
  const kind = assertionKind(key);
  const page = key.startsWith('titleshould') || key.startsWith('locationshould');
  const pageExpr = expr(key.startsWith('location') ? 'location' : 'title', false, 'other');
  const first = page ? undefined : atom.args[0];
  const second = page ? atom.args[0] : atom.args[1];
  const minimum = ARITY.get(key);
  return {
    ...base, kind, negated: hasWord(atom.name, 'not'),
    actual: page ? pageExpr : first === undefined ? null : expr(first, key.includes('length') || key.includes('count')),
    expected: second === undefined || ['truthiness', 'fail-call', 'ui-state', 'status'].includes(kind) ? null : expr(second),
    complete: minimum === undefined || atom.args.length >= minimum,
    ...(kind === 'status' && /^\d+$/.test(atom.args[0] ?? '') ? { statusCodes: [Number(atom.args[0])] } : {}),
  };
}

/** Which user keywords check something and which close the browser, over this file and the resources it imports. */
export interface Resolver { find(name: string): RobotKeyword | null; checks: Set<RobotKeyword>; closes: Set<RobotKeyword>; helper(name: string): boolean }

export function resolverOf(local: RobotKeyword[], external: RobotKeyword[], helper: (name: string) => boolean): Resolver {
  const all = [...local, ...external];
  const exact = new Map<string, RobotKeyword>();
  for (const keyword of all) if (!keyword.pattern && !exact.has(keyword.key)) exact.set(keyword.key, keyword);
  const patterns = all.filter((keyword) => keyword.pattern);
  const found = new Map<string, RobotKeyword | null>();
  const find = (name: string): RobotKeyword | null => {
    const key = keyOf(name);
    if (!found.has(key)) found.set(key, exact.get(key) ?? patterns.find((keyword) => keyword.pattern!.test(key)) ?? null);
    return found.get(key)!;
  };
  // A keyword named like a check ("... Should Be Open") is one: that is how Robot projects name them.
  const resolver: Resolver = { find, checks: new Set(all.filter((keyword) => hasWord(keyword.name, 'should'))), closes: new Set(), helper };
  for (let changed = true; changed;) {
    changed = false;
    for (const keyword of all) {
      if (!resolver.checks.has(keyword) && keyword.atoms.some((atom) => !atom.swallowed && assertionOf(atom, resolver) !== null)) {
        resolver.checks.add(keyword);
        changed = true;
      }
      if (!resolver.closes.has(keyword) && keyword.atoms.some((atom) => closesBrowser(atom.name, resolver))) {
        resolver.closes.add(keyword);
        changed = true;
      }
    }
  }
  return resolver;
}

function closesBrowser(name: string, resolver: Resolver): boolean {
  const keyword = resolver.find(name);
  return keyword ? resolver.closes.has(keyword) : CLOSES.has(keyOf(name));
}

function assertionOf(atom: Atom, resolver: Resolver): NAssertion | null {
  if (atom.probe) return null;
  const base: Base = {
    span: rowSpan(atom.row), text: clipText(atom.row.cells.join('    ')), library: 'robot', soft: false, awaited: 'not-needed',
    guarded: atom.guarded, reachable: atom.reachable, matcher: atom.name, negated: false, viaHelper: null,
  };
  if (atom.expects) return { ...base, kind: 'throws', actual: null, expected: atom.args[0] === undefined ? null : expr(atom.args[0]), complete: atom.args.length >= 2 };
  const keyword = resolver.find(atom.name);
  if (keyword ? resolver.checks.has(keyword) : resolver.helper(atom.name)) return { ...base, kind: 'other', actual: null, expected: null, complete: true, viaHelper: atom.name };
  return keyword ? null : libraryCheck(atom, base);
}

/** Robot time strings: `2`, `1.5s`, `3 seconds`, `1 min 30 s`, `500 ms`. Null for a variable. */
function sleepMs(arg: string | undefined): number | null {
  const text = (arg ?? '').trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text) * 1000;
  let total = 0;
  const rest = text.replace(/(\d+(?:\.\d+)?)\s*([a-z]+)/g, (_, amount: string, unit: string) => {
    const factor = V.TIME_UNITS[unit];
    total = factor === undefined ? Number.NaN : total + Number(amount) * factor;
    return '';
  });
  return text !== '' && rest.trim() === '' && !Number.isNaN(total) ? total : null;
}

function selectorOf(atom: Atom): NSelector | null {
  const value = atom.args[0];
  if (value === undefined || !isLocator(value)) return null;
  const found = locatorPrefix(value);
  const strategies: Record<string, NSelector['strategy']> = { 'xpath=': 'xpath', 'id=': 'id', 'name=': 'name', 'class=': 'class', 'link=': 'link-text', 'text=': 'text' };
  const strategy = found ? strategies[found.prefix] ?? 'css' : 'xpath';
  return { span: rowSpan(atom.row), text: clipText(value), api: atom.name, strategy, value: clipText(found ? value.slice(found.length) : value) };
}

function waitsOf(atoms: Atom[]): NWait[] {
  return atoms.flatMap((atom): NWait[] => {
    const key = keyOf(atom.name);
    const text = clipText(atom.row.cells.join('    '));
    if (SLEEPS.has(key)) return [{ span: rowSpan(atom.row), text, kind: 'fixed-sleep', ms: sleepMs(atom.args[0]) }];
    return key.startsWith('waituntil') || key.startsWith('waitfor') ? [{ span: rowSpan(atom.row), text, kind: 'condition', ms: null }] : [];
  });
}

/** The suite name Robot gives a file: `01__login_tests.robot` is "Login Tests". */
export function suiteName(filePath: string): string {
  const name = filePath.split('/').at(-1)!.replace(/\.[^.]+$/, '').replace(/^\d+__/, '').replace(/_/g, ' ').trim();
  return name === name.toLowerCase() ? name.replace(/(^|\s)\S/g, (letter) => letter.toUpperCase()) : name;
}

const settingOf = (rows: Row[], names: Set<string>): Row[] => rows.filter((row) => names.has(keyOf(row.cells[0]!)));
const tagsOf = (rows: Row[]): string[] => rows.flatMap((row) => row.cells.slice(1).map(keyOf));

export interface RobotModel { file: NFile; helpers: HelperDef[]; resources: Array<{ source: string; row: Row }> }

/**
 * Parses one Robot file. `external` holds the keywords of the resources it imports, at any depth.
 * `helper` answers for a keyword defined nowhere that Robot can see from here, such as one named in the config.
 */
export function parseRobot(filePath: string, text: string, external: RobotKeyword[] = [], helper: (name: string) => boolean = () => false, doc = readDoc(text)): RobotModel {
  const resolver = resolverOf(keywordsOf(filePath, doc), external, helper);
  const settings = (name: string): Row[] => settingOf(doc.settings, new Set([keyOf(name)]));
  const resources = settings('Resource').filter((row) => row.cells[1]).map((row) => ({ source: row.cells[1]!, row }));
  const libraries = [...new Set(settings('Library').flatMap((row) => LIBRARIES.get(keyOf(row.cells[1] ?? '')) ?? []))] as FrameworkId[];
  const fileTemplate = settings('Test Template')[0]?.cells[1] ?? null;
  const fileSkip = tagsOf(settingOf(doc.settings, FILE_TAGS)).some((tag) => SKIP_TAGS.has(tag));
  const defaultSkip = tagsOf(settingOf(doc.settings, DEFAULT_TAGS)).some((tag) => SKIP_TAGS.has(tag));
  const hookAtoms = (row: Row): Atom[] => (row.cells[1] && row.cells[1].toUpperCase() !== 'NONE' ? analyze([{ ...row, cells: row.cells.slice(1) }]).atoms : []);
  const fileHooks: NHook[] = doc.settings.flatMap((row) => {
    const name = HOOKS.get(keyOf(row.cells[0]!));
    if (!name) return [];
    const atoms = hookAtoms(row);
    const kind = ({ 'Test Setup': 'beforeEach', 'Test Teardown': 'afterEach', 'Suite Setup': 'beforeAll', 'Suite Teardown': 'afterAll' } as const)[name];
    const releases = atoms.some((atom) => closesBrowser(atom.name, resolver)) ? ['driver'] : [];
    return [{ span: rowSpan(row), kind, scope: 'file', releases, assertions: [], waits: waitsOf(atoms), selectors: atoms.flatMap((atom) => selectorOf(atom) ?? []), data: [] }];
  });
  const fileReleases = fileHooks.some((hook) => (hook.kind === 'afterEach' || hook.kind === 'afterAll') && hook.releases.length > 0);

  const counts = new Map<string, number>();
  const tests: NTest[] = doc.tests.map((item) => {
    const occurrence = counts.get(item.title) ?? 0;
    counts.set(item.title, occurrence + 1);
    const own = (name: string): Row | undefined => item.body.find((row) => keyOf(row.cells[0]!) === keyOf(`[${name}]`));
    const templateRow = own('Template');
    const template = templateRow ? (templateRow.cells[1] && templateRow.cells[1].toUpperCase() !== 'NONE' ? templateRow.cells[1] : null) : fileTemplate;
    const steps = item.body.filter((row) => !row.cells[0]!.startsWith('['));
    const end = item.body.reduce((last, row) => (row.endLine > last.endLine ? row : last), item.header);
    const model = emptyTest({
      id: testId(filePath, item.title, occurrence), title: item.title, fullTitle: item.title, suitePath: [],
      span: { ...rowSpan(item.header), endLine: end.endLine, endColumn: end.raw.length + 1 },
      bodySpan: item.body[0] ? { ...rowSpan(item.body[0]), endLine: end.endLine, endColumn: end.raw.length + 1 } : rowSpan(item.header),
    });
    model.kind = 'keyword-test';
    const teardown = own('Teardown');
    const teardownCloses = teardown ? hookAtoms(teardown).some((atom) => closesBrowser(atom.name, resolver)) : false;
    if (template) {
      // Each row is the arguments of the template keyword. The test checks what the template checks.
      const atom: Atom = { row: steps[0] ?? templateRow ?? item.header, name: template, args: steps[0]?.cells ?? [], guarded: false, reachable: true, swallowed: false, probe: false, expects: false, tries: [], handler: null };
      const assertion = steps.length > 0 ? assertionOf(atom, resolver) : null;
      model.assertions = assertion ? [assertion] : [];
      model.parameterized = { source: 'table', cases: steps.length };
      model.statementCount = steps.length;
      model.bodyHash = steps.length === 0 ? null : bodyHash([template, ...steps.flatMap((row) => row.cells)]);
    } else {
      const { atoms, tries, calls } = analyze(item.body);
      for (const atom of atoms) {
        const assertion = assertionOf(atom, resolver);
        if (!assertion) continue;
        model.assertions.push(assertion);
        for (const block of atom.tries) block.assertionsInside += 1;
        if (atom.handler) {
          if (assertion.kind === 'fail-call') atom.handler.handlerFails = true;
          else atom.handler.handlerAsserts = true;
        }
      }
      model.waits = waitsOf(atoms);
      model.selectors = atoms.flatMap((atom) => selectorOf(atom) ?? []);
      model.tryBlocks = tries;
      const released = fileReleases || teardownCloses || atoms.some((atom) => closesBrowser(atom.name, resolver));
      model.resources = atoms.filter((atom) => OPENS.has(keyOf(atom.name))).map((atom): NResource => ({
        span: rowSpan(atom.row), text: clipText(atom.row.cells.join('    ')), kind: 'driver', acquiredIn: 'test', released, autoManaged: false,
      }));
      model.statementCount = calls.length;
      model.bodyHash = calls.length === 0 ? null : bodyHash(calls.flatMap((row) => row.cells.filter((cell) => !VARIABLE.test(cell))));
      const skip = atoms.find((atom) => SKIPS.has(keyOf(atom.name)) || SKIP_IF.has(keyOf(atom.name)));
      if (skip) model.skip = { unconditional: !skip.guarded && SKIPS.has(keyOf(skip.name)), conditional: skip.guarded || SKIP_IF.has(keyOf(skip.name)), reason: (SKIP_IF.has(keyOf(skip.name)) ? skip.args[1] : skip.args[0]) ?? null };
    }
    const tags = own('Tags');
    if (tags ? tagsOf([tags]).some((tag) => SKIP_TAGS.has(tag)) : defaultSkip) model.skip = { unconditional: true, conditional: false, reason: null };
    model.modifiers = model.skip?.unconditional ? ['skip'] : [];
    return model;
  });

  const suite: NSuite | null = tests.length === 0 || !doc.testsHeader ? null : {
    title: suiteName(filePath), span: rowSpan(doc.testsHeader), modifiers: fileSkip ? ['skip'] as Modifier[] : [], hooks: [], testIds: tests.map((test) => test.id), suites: [],
  };
  const capabilities: NFile['capabilities'] = ['tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'resources', 'body-hash', 'helpers', 'reachability'];
  const file: NFile = {
    path: filePath, language: 'robot', languageHint: null, adapter: 'robot', tier: 2, runner: 'robot', libraries,
    role: doc.testsHeader ? 'test' : 'support', parseStatus: doc.broken ? 'failed' : 'ok', capabilities: doc.broken ? [] : capabilities,
    suites: suite && !doc.broken ? [suite] : [], tests: doc.broken ? [] : tests, fileHooks, fileMocks: [], fileResources: [],
    imports: resources.map(({ source, row }) => ({ span: rowSpan(row), source, names: [], typeOnly: false, framework: false })),
    subject: null,
    suppressions: doc.rows.flatMap((row) => (row.comment === null ? [] : parseSuppression(row.comment, {
      startLine: row.line, startColumn: row.raw.indexOf('#') + 1, endLine: row.line, endColumn: row.raw.indexOf('#') + 1 + row.comment.length,
    }) ?? [])),
  };
  const helpers = [...resolver.checks].filter((keyword) => keyword.file === filePath).map((keyword) => ({ name: keyword.name, owner: null, file: filePath, span: rowSpan(keyword.header) }));
  return { file, helpers, resources };
}

/** True when the text has a test or task section, so the file holds tests. */
export const hasTests = (text: string): boolean => /^\|?\s*\*+\s*(test\s*cases?|tasks?)\b/im.test(text.replace(/^\uFEFF/, ''));
