// Gherkin: turns step definition patterns into regular expressions and matches step text
// against them (SPEC.md Section 9.4). Cucumber expressions, regular expressions, the Python
// `parse` format and plain text, each read the way its runner reads it.
import type { StepDefinition } from '../types.js';
import { CUSTOM_PARAMETER, PARAMETER_TYPES, PARSE_ANY, PARSE_TYPES, REGEX_ANCHORS } from './vocab.js';

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Text with `\x` escapes, up to the first unescaped character in `stops`. */
function literal(source: string, from: number, stops: string): { text: string; end: number } {
  let text = '';
  let at = from;
  for (; at < source.length && !stops.includes(source[at]!); at += 1) {
    if (source[at] === '\\' && at + 1 < source.length) at += 1;
    text += source[at];
  }
  return { text, end: at };
}

/**
 * One word of a Cucumber expression: text, `(optional)` parts and `{parameters}`, with
 * `a/b` alternatives that split the word. Throws on an unclosed bracket.
 */
function compileWord(word: string): string {
  const alternatives: string[] = [''];
  for (let at = 0; at < word.length;) {
    const char = word[at]!;
    if (char === '{') {
      const close = word.indexOf('}', at);
      if (close === -1) throw new Error(`unclosed { in "${word}"`);
      const name = word.slice(at + 1, close);
      alternatives[alternatives.length - 1] += `(${PARAMETER_TYPES[name] ?? CUSTOM_PARAMETER})`;
      at = close + 1;
    } else if (char === '(') {
      const part = literal(word, at + 1, ')');
      if (part.end >= word.length) throw new Error(`unclosed ( in "${word}"`);
      alternatives[alternatives.length - 1] += `(?:${escapeRegex(part.text)})?`;
      at = part.end + 1;
    } else if (char === '/') {
      alternatives.push('');
      at += 1;
    } else {
      const part = literal(word, at, '{(/');
      alternatives[alternatives.length - 1] += escapeRegex(part.text);
      at = part.end;
    }
  }
  return alternatives.length === 1 ? alternatives[0]! : `(?:${alternatives.join('|')})`;
}

/** A Cucumber expression as a regular expression source, anchored at both ends. */
export function cucumberExpressionSource(expression: string): string {
  // Words are split on unescaped white space outside brackets, so an alternative never reaches past a space.
  const parts: string[] = [];
  let word = '';
  let depth = 0;
  for (let at = 0; at < expression.length; at += 1) {
    const char = expression[at]!;
    if (char === '\\' && at + 1 < expression.length) {
      word += char + expression[at + 1];
      at += 1;
      continue;
    }
    if (char === '(' || char === '{') depth += 1;
    else if ((char === ')' || char === '}') && depth > 0) depth -= 1;
    if (depth === 0 && /\s/.test(char)) {
      parts.push(compileWord(word), escapeRegex(char));
      word = '';
    } else word += char;
  }
  parts.push(compileWord(word));
  return `^${parts.join('')}$`;
}

/** The Python `parse` format as a regular expression source: `{}`, `{name}`, `{name:d}`, `{{` and `}}`. */
export function parseFormatSource(format: string): string {
  let source = '';
  for (let at = 0; at < format.length;) {
    if (format.startsWith('{{', at) || format.startsWith('}}', at)) {
      source += escapeRegex(format[at]!);
      at += 2;
    } else if (format[at] === '{') {
      const close = format.indexOf('}', at);
      if (close === -1) throw new Error(`unclosed { in "${format}"`);
      const spec = format.slice(at + 1, close);
      const type = spec.includes(':') ? spec.slice(spec.indexOf(':') + 1).replace(/^[<>=^]?\d*/, '') : '';
      source += `(${PARSE_TYPES[type] ?? PARSE_ANY})`;
      at = close + 1;
    } else {
      source += escapeRegex(format[at]!);
      at += 1;
    }
  }
  return `^${source}$`;
}

/** Python regular expressions name groups as `(?P<name>`; JavaScript as `(?<name>`. */
const pythonToJs = (source: string): string => source.replace(/\(\?P<(\w+)>/g, '(?<$1>').replace(/\(\?P=(\w+)\)/g, '\\k<$1>');

/** The regular expression of a step definition. Throws when the pattern cannot be read. */
export function compileStep(definition: Pick<StepDefinition, 'pattern' | 'kind' | 'flags' | 'language'>): RegExp {
  const flags = definition.flags.replace(/[^imsu]/g, '');
  switch (definition.kind) {
    case 'cucumber-expression': return new RegExp(cucumberExpressionSource(definition.pattern), flags);
    case 'parse': return new RegExp(parseFormatSource(definition.pattern), flags);
    case 'exact': return new RegExp(`^${escapeRegex(definition.pattern)}$`, flags);
    case 'unknown': throw new Error('the pattern is not written out');
    default: {
      const source = definition.language === 'python' ? pythonToJs(definition.pattern) : definition.pattern;
      const anchors = REGEX_ANCHORS[definition.language] ?? 'none';
      return new RegExp(anchors === 'none' ? source : anchors === 'start' ? `^(?:${source})` : `^(?:${source})$`, flags);
    }
  }
}

/** Compiled step definitions, and the ones whose pattern could not be read. */
export interface StepMatcher {
  match(text: string, keyword: StepDefinition['keyword']): StepDefinition[];
  unreadable: StepDefinition[];
}

export function createStepMatcher(definitions: readonly StepDefinition[]): StepMatcher {
  const compiled: Array<{ definition: StepDefinition; regex: RegExp }> = [];
  const unreadable: StepDefinition[] = [];
  for (const definition of definitions) {
    try {
      compiled.push({ definition, regex: compileStep(definition) });
    } catch {
      unreadable.push(definition);
    }
  }
  return {
    unreadable,
    // A definition limited to one keyword matches only steps of that type. A step whose type is not known (`*` first) matches any.
    match: (text, keyword) => compiled.filter(({ definition, regex }) => (definition.keyword === null || keyword === null || definition.keyword === keyword) && regex.test(text))
      .map(({ definition }) => definition),
  };
}
