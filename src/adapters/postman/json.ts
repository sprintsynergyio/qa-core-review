// A small JSON reader that keeps where every value is (SPEC.md Section 7.6: Postman JSON is read
// by a hand-written parser). `JSON.parse` gives values only; the adapter needs the line of each
// request and of each script line, so every node here has its start and end offsets.

export interface JsonBase { start: number; end: number }
export interface JsonEntry { key: string; keyStart: number; value: JsonValue }
export type JsonValue =
  | (JsonBase & { type: 'object'; entries: JsonEntry[] })
  | (JsonBase & { type: 'array'; items: JsonValue[] })
  | (JsonBase & { type: 'string'; value: string })
  | (JsonBase & { type: 'number'; value: number })
  | (JsonBase & { type: 'boolean'; value: boolean })
  | (JsonBase & { type: 'null' });

export class JsonError extends Error {
  constructor(message: string, readonly offset: number) {
    super(`${message} at offset ${offset}`);
  }
}

const ESCAPES: Readonly<Record<string, string>> = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
const MAX_DEPTH = 512;

/** Parses a whole JSON text. Throws a JsonError on a syntax error. */
export function parseJson(text: string): JsonValue {
  let at = 0;
  const space = (): void => {
    while (at < text.length && ' \t\n\r\uFEFF'.includes(text[at]!)) at += 1;
  };
  const fail = (message: string): never => {
    throw new JsonError(message, at);
  };
  const value = (depth: number): JsonValue => {
    if (depth > MAX_DEPTH) fail('nested too deep');
    space();
    const start = at;
    const char = text[at];
    if (char === '{') {
      at += 1;
      const entries: JsonEntry[] = [];
      space();
      if (text[at] === '}') {
        at += 1;
        return { type: 'object', start, end: at, entries };
      }
      for (;;) {
        space();
        if (text[at] !== '"') fail('expected a key');
        const keyStart = at;
        const key = string().value;
        space();
        if (text[at] !== ':') fail('expected ":"');
        at += 1;
        entries.push({ key, keyStart, value: value(depth + 1) });
        space();
        if (text[at] === ',') at += 1;
        else if (text[at] === '}') {
          at += 1;
          return { type: 'object', start, end: at, entries };
        } else fail('expected "," or "}"');
      }
    }
    if (char === '[') {
      at += 1;
      const items: JsonValue[] = [];
      space();
      if (text[at] === ']') {
        at += 1;
        return { type: 'array', start, end: at, items };
      }
      for (;;) {
        items.push(value(depth + 1));
        space();
        if (text[at] === ',') at += 1;
        else if (text[at] === ']') {
          at += 1;
          return { type: 'array', start, end: at, items };
        } else fail('expected "," or "]"');
      }
    }
    if (char === '"') return string();
    const literal = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(at, at + 400));
    if (!literal) return fail('unexpected character');
    at += literal[0].length;
    const word = literal[0];
    if (word === 'true' || word === 'false') return { type: 'boolean', start, end: at, value: word === 'true' };
    if (word === 'null') return { type: 'null', start, end: at };
    return { type: 'number', start, end: at, value: Number(word) };
  };
  const string = (): JsonBase & { type: 'string'; value: string } => {
    const start = at;
    const decoded = decodeString(text, start);
    if (!decoded) return fail('unterminated string');
    at = decoded.end;
    return { type: 'string', start, end: at, value: decoded.value };
  };
  const root = value(0);
  space();
  if (at < text.length) fail('unexpected text after the value');
  return root;
}

/**
 * Decodes the string token that starts at `start` (on its opening quote). `offsets[i]` is the
 * offset in `text` of the character that gave `value[i]`: for an escape, its backslash. The last
 * entry, `offsets[value.length]`, is the closing quote. Null when the string is not closed or
 * holds a line break or a bad escape.
 */
export function decodeString(text: string, start: number): { value: string; offsets: number[]; end: number } | null {
  let value = '';
  const offsets: number[] = [];
  let at = start + 1;
  while (at < text.length) {
    const char = text[at]!;
    if (char === '"') {
      offsets.push(at);
      return { value, offsets, end: at + 1 };
    }
    if (char === '\n' || char === '\r') return null;
    if (char !== '\\') {
      value += char;
      offsets.push(at);
      at += 1;
      continue;
    }
    const next = text[at + 1];
    if (next === 'u') {
      const hex = text.slice(at + 2, at + 6);
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
      value += String.fromCharCode(parseInt(hex, 16));
      offsets.push(at);
      at += 6;
    } else if (next !== undefined && ESCAPES[next] !== undefined) {
      value += ESCAPES[next];
      offsets.push(at);
      at += 2;
    } else return null;
  }
  return null;
}

/** The value under a key of an object, or undefined. */
export function member(node: JsonValue | undefined, key: string): JsonValue | undefined {
  return node?.type === 'object' ? node.entries.find((entry) => entry.key === key)?.value : undefined;
}

/** The entry of a key, with the offset of the key itself. */
export function entryOf(node: JsonValue | undefined, key: string): JsonEntry | undefined {
  return node?.type === 'object' ? node.entries.find((entry) => entry.key === key) : undefined;
}

/** The string under a key, or null. */
export function stringAt(node: JsonValue | undefined, key: string): string | null {
  const found = member(node, key);
  return found?.type === 'string' ? found.value : null;
}
