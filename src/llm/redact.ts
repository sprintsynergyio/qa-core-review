// Redaction (SPEC.md Section 16.2, rule 4): what is taken out of a file before its text goes
// into an LLM prompt. Three passes, and none of them adds or removes a line, so the line
// numbers in the prompt are the line numbers of the file:
//   1. with a syntax tree (languages that have an adapter): every string literal in a value
//      that is assigned to a name that sounds like a secret;
//   2. for every file: the same for `name = "value"`, `name: "value"`, `name => "value"`,
//      `name -> "value"` and `"name": "value"` written on one line;
//   3. for every file: text that has the shape of a secret, wherever it stands.
import { jsGrammarFor } from '../adapters/js/adapter.js';
import type { SyntaxNode, SyntaxTree, TreeSitterService } from '../parse/treesitter.js';

export const REDACTED = '<redacted>';
/** A name that matches this holds something that must not leave the machine. */
export const SECRET_NAME = /(pass(word)?|secret|token|api[_-]?key|auth|bearer|cookie|session)/i;

/** Nodes that give a name a value. The name is the field `name`, `left`, `key` or `property`, the value is `value` or `right`. */
const ASSIGNMENT_TYPES = new Set([
  'variable_declarator', 'assignment_expression', 'augmented_assignment_expression', 'pair', 'field_definition', 'public_field_definition', 'assignment_pattern',
  'assignment', 'keyword_argument', 'default_parameter', 'typed_default_parameter', 'element_value_pair',
]);
const STRING_TYPES = new Set(['string', 'template_string', 'string_literal', 'text_block', 'concatenated_string']);
/** A value that is code of its own is not searched: `const session = async () => { ... }` holds a whole test. */
const CODE_TYPES = new Set([
  'function', 'function_expression', 'function_declaration', 'function_definition', 'arrow_function', 'generator_function', 'method_definition', 'method_declaration',
  'lambda', 'lambda_expression', 'class', 'class_declaration', 'class_definition', 'class_body', 'statement_block', 'block',
]);
const NAME_FIELDS = ['name', 'left', 'key', 'property'];
const MAX_NAME_LENGTH = 200;

/**
 * Text that has the shape of a secret: a private key block, a JSON Web Token, an AWS access
 * key id, tokens that start with sk-, ghp_, github_pat_, xoxb- or xoxp-, and an email address.
 */
const SECRET_SHAPES: readonly RegExp[] = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
  /\beyJ[A-Za-z0-9_-]{4,}\.eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bsk-[A-Za-z0-9_-]{8,}/g,
  /\bghp_[A-Za-z0-9]{8,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{8,}/g,
  /\bxox[bp]-[A-Za-z0-9-]{8,}/g,
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
];
/** The token of an Authorization header value. The scheme stays, so the model still sees what kind of header it is. */
const HEADER_TOKEN = /\b(Bearer|Basic)(\s+)[A-Za-z0-9._~+/=-]{8,}/g;
/**
 * A name, an operator (`=`, `:`, `:=`, `=>` or `->`) and a string on one line. The name may be quoted
 * (`"token": "..."`) and may have a type between it and the `=` (`val password: String = "..."`).
 * `==` is not an operator here.
 */
const NAME_AND_OPERATOR = /(?<![\w$])(["'`]?)([A-Za-z_$][\w$.-]*)\1(?:(?:[ \t]*:[ \t]*[\w.<>[\]?|, ]{1,40}?)?[ \t]*(?:=>|->|:=|=(?!=))|[ \t]*:)[ \t]*[A-Za-z]{0,2}/.source;
// The third group is the quote that opens the string. A quote that opens a triple quote is left to ASSIGNED_BLOCK.
const ASSIGNED = new RegExp(NAME_AND_OPERATOR + String.raw`(["'\`])(?!\3\3)((?:\\.|(?!\3)[^\\\n])*)\3(?!\3)`, 'g');
/** The same with a string in triple quotes, which can run over several lines. */
const ASSIGNED_BLOCK = new RegExp(NAME_AND_OPERATOR + String.raw`("""|''')([\s\S]*?)\3`, 'g');

interface Edit { start: number; end: number; text: string }

/** `replacement`, followed by as many line breaks as `original` has, so the lines below keep their numbers. */
const keepLines = (original: string, replacement: string): string => replacement + '\n'.repeat(original.split('\n').length - 1);

/** The string literals to replace in a tree: those inside a value that is given to a name that sounds like a secret. */
function treeEdits(root: SyntaxNode): Edit[] {
  const edits: Edit[] = [];
  const strings = (node: SyntaxNode): void => {
    if (STRING_TYPES.has(node.type)) edits.push({ start: node.startIndex, end: node.endIndex, text: keepLines(node.text, `"${REDACTED}"`) });
    else if (!CODE_TYPES.has(node.type)) for (const child of node.namedChildren) if (child) strings(child);
  };
  const visit = (node: SyntaxNode): void => {
    let redactedValue: SyntaxNode | null = null;
    if (ASSIGNMENT_TYPES.has(node.type)) {
      const name = NAME_FIELDS.map((field) => node.childForFieldName(field)).find((found) => found !== null && found !== undefined) ?? null;
      const value = node.childForFieldName('value') ?? node.childForFieldName('right');
      if (name && value && name.id !== value.id && name.text.length <= MAX_NAME_LENGTH && SECRET_NAME.test(name.text)) {
        strings(value);
        redactedValue = value;
      }
    }
    for (const child of node.namedChildren) if (child && child.id !== redactedValue?.id) visit(child);
  };
  visit(root);
  return edits;
}

export interface Redaction {
  text: string;
  /** How many places were replaced. */
  count: number;
}

/** Takes the secrets out of `text`. `tree` is the syntax tree of the same text, when the language has a grammar. */
export function redactText(text: string, tree: SyntaxTree | null = null): Redaction {
  let count = 0;
  let out = text;
  if (tree) {
    // From the end of the file to the start, so the positions of the edits still to come stay right.
    for (const edit of treeEdits(tree.rootNode).sort((a, b) => b.start - a.start)) {
      out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
      count += 1;
    }
  }
  out = out.replace(ASSIGNED_BLOCK, (match: string, _quote: string, name: string, open: string, value: string) => {
    if (!SECRET_NAME.test(name) || value.trim() === REDACTED) return match;
    count += 1;
    return match.slice(0, match.length - value.length - open.length) + keepLines(value, REDACTED) + open;
  });
  out = out.replace(ASSIGNED, (match: string, _quote: string, name: string, _open: string, value: string) => {
    if (!SECRET_NAME.test(name) || value === REDACTED) return match;
    count += 1;
    return match.slice(0, match.length - value.length - 1) + REDACTED + match.slice(-1);
  });
  for (const shape of SECRET_SHAPES) {
    out = out.replace(shape, (match: string) => {
      count += 1;
      return keepLines(match, REDACTED);
    });
  }
  out = out.replace(HEADER_TOKEN, (_match: string, scheme: string, space: string) => {
    count += 1;
    return `${scheme}${space}${REDACTED}`;
  });
  return { text: out, count };
}

/** The grammar that reads a file, or null for a language with no adapter. */
export function grammarFor(filePath: string, language: string): string | null {
  if (language === 'typescript' || language === 'javascript') return jsGrammarFor(filePath);
  return language === 'python' || language === 'java' ? language : null;
}

/** Redacts one file. A file that has no grammar, or that the grammar cannot load, gets the two text passes only. */
export async function redactFile(text: string, filePath: string, language: string, parser: TreeSitterService): Promise<Redaction> {
  const grammar = grammarFor(filePath, language);
  const tree = grammar === null ? null : await parser.parse(grammar, text);
  try {
    return redactText(text, tree);
  } finally {
    tree?.delete();
  }
}
