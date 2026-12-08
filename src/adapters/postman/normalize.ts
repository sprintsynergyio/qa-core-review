// Postman: from a collection file to the normalized model (SPEC.md Section 9.4).
//
// A collection is JSON. Folders are suites, requests are tests (kind `request`). The scripts in
// `event[].script.exec` are parsed with the JS grammar, and every position in them is mapped
// back to the line and column of the JSON file. Collection and folder scripts are hooks: their
// test scripts run after every request below them, so a check there counts for those requests.
import type { ResolvedConfig } from '../../config/types.js';
import { clipText, emptyTest } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, NAssertion, NFile, NHook, NSuite, NTest, NWait, Span } from '../../model/types.js';
import { LineIndex } from '../../parse/positions.js';
import type { SyntaxNode, SyntaxTree, TreeSitterService } from '../../parse/treesitter.js';
import { decodeString, entryOf, member, parseJson, stringAt, type JsonValue } from './json.js';
import { definedFunctions, readScript, type ScriptFacts } from './script.js';
import * as V from './vocab.js';

export const POSTMAN_CAPABILITIES: Capability[] = [
  'tests', 'suites', 'hooks', 'modifiers', 'assertions', 'assertion-operands', 'waits', 'try-blocks', 'body-hash', 'helpers', 'reachability',
];

/** A script as the sandbox sees it: the lines of `exec` joined, with the JSON offset of every character. */
interface Script { listen: 'test' | 'prerequest'; source: string; offsets: number[]; event: JsonValue; exec: JsonValue | undefined; tree: SyntaxTree | null }

/** A line in a script with something that looks like a check, for a script the grammar could not read. */
const LEXICAL_CHECK = /\bpm\.(?:test|expect)\s*\(|\bpm\.response\.(?:to|not)\b|\btests\s*\[/;

/** The text of `exec`, an array of lines or one string, and the JSON offset of each character. */
function assemble(text: string, exec: JsonValue | undefined): { source: string; offsets: number[] } {
  const parts = exec?.type === 'array' ? exec.items : exec ? [exec] : [];
  let source = '';
  const offsets: number[] = [];
  parts.forEach((part, index) => {
    const decoded = part.type === 'string' ? decodeString(text, part.start) : null;
    if (index > 0) {
      source += '\n';
      offsets.push(parts[index - 1]!.end - 1);
    }
    if (!decoded) return;
    source += decoded.value;
    offsets.push(...decoded.offsets.slice(0, -1));
  });
  offsets.push(parts.length > 0 ? parts.at(-1)!.end - 1 : exec?.start ?? 0);
  return { source, offsets };
}

/** The script events of an item or a collection that are not disabled. */
function eventsOf(text: string, owner: JsonValue): Script[] {
  const events = member(owner, 'event');
  if (events?.type !== 'array') return [];
  return events.items.flatMap((event): Script[] => {
    const listen = stringAt(event, 'listen');
    const disabled = member(event, 'disabled');
    if ((listen !== V.LISTEN.test && listen !== V.LISTEN.prerequest) || (disabled?.type === 'boolean' && disabled.value)) return [];
    const exec = member(member(event, 'script'), 'exec');
    return [{ listen, ...assemble(text, exec), event, exec, tree: null }];
  });
}

const nameOf = (item: JsonValue): string => stringAt(item, 'name') ?? '(no name)';

/** The URL of a request as written: the `raw` of a URL object, or the string. */
function urlOf(request: JsonValue | undefined): string {
  const url = member(request, 'url');
  return request?.type === 'string' ? request.value : url?.type === 'string' ? url.value : stringAt(url, 'raw') ?? '';
}

export interface PostmanResult { model: NFile; trees: SyntaxTree[] }

const looksLikeCollection = (root: JsonValue): boolean => (stringAt(member(root, 'info'), 'schema') ?? '').includes(V.COLLECTION_SCHEMA) && member(root, 'item')?.type === 'array';

/** The collection in a parsed file: the root, or the object the Postman API wraps it in. Null when the file holds none. */
export function collectionOf(root: JsonValue): JsonValue | null {
  if (looksLikeCollection(root)) return root;
  const wrapped = member(root, V.API_WRAPPER);
  return wrapped && looksLikeCollection(wrapped) ? wrapped : null;
}

/** Reads a collection into the model. Async because the scripts are parsed with the JS grammar. */
export async function readCollection(filePath: string, text: string, parser: TreeSitterService, config: ResolvedConfig): Promise<NFile> {
  const model: NFile = {
    path: filePath, language: 'postman', languageHint: null, adapter: 'postman', tier: 2, runner: 'postman', libraries: [],
    role: 'support', parseStatus: 'ok', capabilities: [...POSTMAN_CAPABILITIES], suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [],
    imports: [], subject: null, suppressions: [],
  };
  if (text.trim() === '') return model;
  let root: JsonValue;
  try {
    root = parseJson(text);
  } catch {
    return { ...model, role: 'test', parseStatus: 'failed', capabilities: [] };
  }
  const collection = collectionOf(root);
  // A file named like a collection that holds none (a v1 collection, an environment) has no tests to read.
  if (!collection) return { ...model, role: /\.postman_collection\.json$/i.test(filePath) ? 'test' : 'support' };
  model.role = 'test';

  const lines = new LineIndex(text);
  const at = (start: number, end: number): Span => lines.spanOf(start, end);

  // Every script of the file, parsed first, so the functions they define are known to all of them.
  const scripts = new Map<JsonValue, Script[]>();
  const all: Script[] = [];
  const visit = (owner: JsonValue): void => {
    const own = eventsOf(text, owner);
    scripts.set(owner, own);
    all.push(...own);
    const items = member(owner, 'item');
    if (items?.type === 'array') for (const item of items.items) visit(item);
  };
  visit(collection);
  for (const script of all) {
    if (script.source.trim() === '') continue;
    const result = await parser.parseForReview('javascript', script.source);
    script.tree = result.tree;
    if (!result.tree || result.tree.rootNode.hasError) model.parseStatus = 'partial';
  }

  try {
    return build(model, collection, scripts, all, at, config);
  } finally {
    for (const script of all) script.tree?.delete();
  }
}

function build(model: NFile, collection: JsonValue, scripts: Map<JsonValue, Script[]>, all: Script[], at: (start: number, end: number) => Span, config: ResolvedConfig): NFile {
  // Functions written in any script, and which of them check something. A function may check
  // through another one, so this is repeated until nothing changes.
  const defined = new Map<string, SyntaxNode>();
  for (const script of all) if (script.tree) for (const [name, fn] of definedFunctions(script.tree.rootNode)) if (!defined.has(name)) defined.set(name, fn);
  const helpers = new Set(config.assertionHelpers);
  const noMap = (span: Span): Span => span;
  for (let changed = true; changed;) {
    changed = false;
    for (const [name, fn] of defined) {
      if (helpers.has(name)) continue;
      const body = fn.childForFieldName('body');
      if (!body) continue;
      const found = readScript(body, { map: noMap, isHelper: (other) => helpers.has(other), isDefined: (other) => defined.has(other) || helpers.has(other) });
      if (found.assertions.some((assertion) => assertion.complete)) {
        helpers.add(name);
        changed = true;
      }
    }
  }

  const read = (script: Script): ScriptFacts => {
    const starts = [0];
    for (let index = script.source.indexOf('\n'); index !== -1; index = script.source.indexOf('\n', index + 1)) starts.push(index + 1);
    const offset = (line: number, column: number): number => script.offsets[Math.min((starts[line - 1] ?? script.source.length) + column - 1, script.offsets.length - 1)]!;
    const map = (span: Span): Span => {
      const start = offset(span.startLine, span.startColumn);
      const end = offset(span.endLine, span.endColumn);
      return at(start, Math.max(start, end));
    };
    if (script.tree) return readScript(script.tree.rootNode, { map, isHelper: (name) => helpers.has(name), isDefined: (name) => defined.has(name) || helpers.has(name) });
    const facts: ScriptFacts = { assertions: [], tryBlocks: [], waits: [], skips: [], checks: 0, skippedChecks: 0, statements: 0, tokens: [] };
    // The grammar could not read this script. A line that looks like a check is counted as one, so the request is not called empty.
    script.source.split('\n').forEach((line, index) => {
      if (line.trim() !== '') facts.statements += 1;
      facts.tokens.push(line.trim());
      if (!LEXICAL_CHECK.test(line)) return;
      facts.assertions.push({
        span: map({ startLine: index + 1, startColumn: 1, endLine: index + 1, endColumn: line.length + 1 }), text: clipText(line), kind: 'other', library: 'postman',
        actual: null, expected: null, matcher: null, negated: false, soft: false, complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: null,
      });
    });
    return facts;
  };
  const facts = new Map<Script, ScriptFacts>(all.map((script) => [script, read(script)]));

  // Collection and folder scripts are hooks of the requests below them.
  const hooksFor = (owner: JsonValue, scope: NHook['scope']): NHook[] => (scripts.get(owner) ?? []).map((script) => {
    const found = facts.get(script)!;
    return {
      span: at(script.event.start, script.event.end), kind: script.listen === 'test' ? 'afterEach' : 'beforeEach', scope, releases: [],
      assertions: found.assertions, waits: found.waits, selectors: [], data: [],
    };
  });
  interface Inherited { checks: NAssertion | null; skip: 'unconditional' | 'conditional' | null }
  /**
   * What the scripts of a collection or folder give the requests below it: a check from its test
   * script, a skip from its pre-request script. A condition there (`if (pm.info.requestName ...)`)
   * picks requests; for one request it always runs or never does, so the check is not counted as guarded.
   */
  const inheritedFrom = (owner: JsonValue, label: string): Inherited => {
    const own = scripts.get(owner) ?? [];
    const complete = own.filter((script) => script.listen === 'test').flatMap((script) => facts.get(script)!.assertions.filter((assertion) => assertion.complete));
    const skips = own.filter((script) => script.listen === 'prerequest').flatMap((script) => facts.get(script)!.skips);
    const first = complete[0];
    return {
      checks: first ? {
        span: first.span, text: clipText(`${label}: ${first.text}`), kind: 'other', library: 'postman', actual: null, expected: null, matcher: null, negated: false, soft: false,
        complete: true, awaited: 'not-needed', guarded: false, reachable: true, viaHelper: label,
      } : null,
      skip: skips.some((skip) => !skip.guarded) ? 'unconditional' : skips.length > 0 ? 'conditional' : null,
    };
  };

  const counts = new Map<string, number>();
  const startOf = (item: JsonValue): number => entryOf(item, 'name')?.keyStart ?? item.start;
  const walkItems = (owner: JsonValue, path: string[], suite: NSuite | null, inherited: Inherited[]): void => {
    const items = member(owner, 'item');
    if (items?.type !== 'array') return;
    for (const item of items.items) {
      if (item.type !== 'object') continue;
      const name = nameOf(item);
      if (member(item, 'item')?.type === 'array') {
        const own = inheritedFrom(item, `test script of folder "${clipText(name)}"`);
        const folder: NSuite = { title: name, span: at(startOf(item), item.end), modifiers: own.skip === 'unconditional' ? ['skip'] : [], hooks: hooksFor(item, 'suite'), testIds: [], suites: [] };
        (suite ? suite.suites : model.suites).push(folder);
        walkItems(item, [...path, name], folder, [...inherited, own]);
        continue;
      }
      const request = member(item, 'request');
      if (!request) continue;
      const fullTitle = [...path, name].join(' > ');
      const occurrence = counts.get(fullTitle) ?? 0;
      counts.set(fullTitle, occurrence + 1);
      const own = (scripts.get(item) ?? []).map((script) => ({ script, found: facts.get(script)! }));
      const testScript = own.find(({ script }) => script.listen === 'test');
      const span = at(startOf(item), item.end);
      const test: NTest = emptyTest({
        id: testId(model.path, fullTitle, occurrence), title: name, fullTitle, suitePath: [...path], span,
        bodySpan: testScript?.script.exec ? at(testScript.script.exec.start, testScript.script.exec.end) : at(request.start, request.end),
      });
      test.kind = 'request';
      const method = (stringAt(request, 'method') ?? 'GET').toUpperCase();
      const url = urlOf(request);
      test.steps = [{ span: at(request.start, request.end), text: clipText(`${method} ${url}`), kind: 'request' }];
      test.assertions = [...own.flatMap(({ found }) => found.assertions), ...inherited.flatMap((entry) => entry.checks ?? [])];
      test.tryBlocks = own.flatMap(({ found }) => found.tryBlocks);
      test.waits = own.flatMap(({ found }) => found.waits) as NWait[];
      test.statementCount = 1 + own.reduce((sum, { found }) => sum + found.statements, 0);
      const tokens = own.flatMap(({ script, found }) => [`\0${script.listen}`, ...found.tokens]);
      const raw = member(member(request, 'body'), 'raw');
      test.bodyHash = own.some(({ found }) => found.statements > 0) ? bodyHash([method, url, raw?.type === 'string' ? raw.value : '', ...tokens]) : null;

      // Skips: the request's own pre-request script, a collection pre-request script, or every check written as pm.test.skip.
      const skips = own.filter(({ script }) => script.listen === 'prerequest').flatMap(({ found }) => found.skips);
      const checks = own.reduce((sum, { found }) => sum + found.checks, 0);
      const skippedChecks = own.reduce((sum, { found }) => sum + found.skippedChecks, 0);
      const ownChecks = own.flatMap(({ found }) => found.assertions).length;
      const fromAbove = inherited[0]?.skip ?? null;
      if (skips.some((skip) => !skip.guarded) || fromAbove === 'unconditional') test.skip = { unconditional: true, conditional: false, reason: null };
      else if (skippedChecks > 0 && checks === 0 && ownChecks === 0) test.skip = { unconditional: true, conditional: false, reason: null };
      else if (skips.length > 0 || inherited.some((entry) => entry.skip !== null)) test.skip = { unconditional: false, conditional: true, reason: null };
      test.modifiers = test.skip?.unconditional ? ['skip'] : [];
      model.tests.push(test);
      suite?.testIds.push(test.id);
    }
  };
  model.fileHooks = hooksFor(collection, 'file');
  walkItems(collection, [], null, [inheritedFrom(collection, 'collection test script')]);
  return model;
}
