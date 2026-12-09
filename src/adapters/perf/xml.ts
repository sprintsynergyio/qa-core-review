// A small XML reader for JMeter test plans (SPEC.md Section 7.6). A .jmx file is XML that
// JMeter writes itself, so this reads elements, attributes, text, CDATA sections, comments,
// the XML declaration and other processing instructions, a DOCTYPE line, and the five named
// entities plus character references. It keeps the line and column of every element. Anything
// that is not well formed is an error with its place, and the file is then not reviewed.
import type { Span } from '../../model/types.js';

export interface XmlElement {
  name: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  /** The text directly inside the element, CDATA included, with entities read. */
  text: string;
  /** From `<` of the start tag to just after the end tag. */
  span: Span;
}

export class XmlError extends Error {
  constructor(message: string, readonly line: number, readonly column: number) {
    super(`${message} at line ${line}, column ${column}`);
  }
}

const ENTITIES: Readonly<Record<string, string>> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const NAME = /[A-Za-z_:][\w.:-]*/y;
const SPACE = /\s*/y;

/** Reads a whole document and gives its root element. Throws XmlError when the text is not well formed XML. */
export function readXml(text: string): XmlElement {
  const lineStarts = [0];
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) lineStarts.push(i + 1);
  const place = (index: number): { line: number; column: number } => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (lineStarts[middle]! <= index) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, column: index - lineStarts[low]! + 1 };
  };
  const fail = (message: string, index: number): never => {
    const { line, column } = place(index);
    throw new XmlError(message, line, column);
  };
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  const decode = (raw: string, start: number): string => raw.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);|&/g, (whole, entity: string | undefined, offset: number) => {
    if (entity === undefined) return fail('A "&" that starts no entity', start + offset);
    if (entity.startsWith('#')) return String.fromCodePoint(entity[1] === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
    return ENTITIES[entity] ?? fail(`Unknown entity "${whole}"`, start + offset);
  });
  const skipSpace = (): void => {
    SPACE.lastIndex = at;
    SPACE.exec(text);
    at = SPACE.lastIndex;
  };
  const name = (): string => {
    NAME.lastIndex = at;
    const match = NAME.exec(text);
    if (!match) fail('A name was expected', at);
    at = NAME.lastIndex;
    return match![0];
  };
  /** Skips `<?...?>`, `<!--...-->` and `<!DOCTYPE ...>` at the current place. Returns false when none is there. */
  const skipMarkup = (): boolean => {
    const ends: Array<[string, string]> = [['<?', '?>'], ['<!--', '-->'], ['<!DOCTYPE', '>']];
    for (const [open, close] of ends) {
      if (!text.startsWith(open, at)) continue;
      const end = text.indexOf(close, at + open.length);
      if (end === -1) fail(`"${open}" is never closed`, at);
      at = end + close.length;
      return true;
    }
    return false;
  };

  const element = (): XmlElement => {
    const start = at;
    at += 1; // '<'
    const tag = name();
    const attributes: Record<string, string> = {};
    for (;;) {
      skipSpace();
      if (text.startsWith('/>', at) || text[at] === '>') break;
      if (at >= text.length) fail(`The start tag of <${tag}> is never closed`, start);
      const attribute = name();
      skipSpace();
      if (text[at] !== '=') fail(`"=" was expected after the attribute ${attribute}`, at);
      at += 1;
      skipSpace();
      const quote = text[at];
      if (quote !== '"' && quote !== "'") fail(`The value of the attribute ${attribute} has no quotes`, at);
      const end = text.indexOf(quote!, at + 1);
      if (end === -1 || text.slice(at + 1, end).includes('<')) fail(`The value of the attribute ${attribute} is never closed`, at);
      if (attribute in attributes) fail(`The attribute ${attribute} is given twice`, at);
      attributes[attribute] = decode(text.slice(at + 1, end), at + 1);
      at = end + 1;
    }
    const made = (endIndex: number, children: XmlElement[], content: string): XmlElement => {
      const from = place(start);
      const to = place(endIndex);
      return { name: tag, attributes, children, text: content, span: { startLine: from.line, startColumn: from.column, endLine: to.line, endColumn: to.column } };
    };
    if (text.startsWith('/>', at)) {
      at += 2;
      return made(at, [], '');
    }
    at += 1; // '>'
    const children: XmlElement[] = [];
    let content = '';
    for (;;) {
      const next = text.indexOf('<', at);
      if (next === -1) fail(`<${tag}> is never closed`, start);
      content += decode(text.slice(at, next), at);
      at = next;
      if (text.startsWith('</', at)) {
        at += 2;
        const closing = name();
        if (closing !== tag) fail(`</${closing}> closes <${tag}>`, at - closing.length - 2);
        skipSpace();
        if (text[at] !== '>') fail(`The end tag of <${tag}> is never closed`, at);
        at += 1;
        return made(at, children, content);
      }
      if (text.startsWith('<![CDATA[', at)) {
        const end = text.indexOf(']]>', at);
        if (end === -1) fail('A CDATA section is never closed', at);
        content += text.slice(at + 9, end);
        at = end + 3;
      } else if (!skipMarkup()) {
        children.push(element());
      }
    }
  };

  for (;;) {
    skipSpace();
    if (!skipMarkup()) break;
  }
  if (text[at] !== '<') fail('The document has no root element', at);
  const root = element();
  for (;;) {
    skipSpace();
    if (at >= text.length) return root;
    if (!skipMarkup()) fail('Text after the root element', at);
  }
}
