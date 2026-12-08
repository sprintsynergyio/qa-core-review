// Small readers for the tree-sitter-ruby syntax tree, shared by the Ruby normalizer and body reader.
import { clipText } from '../../model/build.js';
import type { NExpr } from '../../model/types.js';
import type { SyntaxNode } from '../../parse/treesitter.js';

/** A method call: `receiver.method(args) { block }`. Every part but the method can be missing. */
export interface Call {
  node: SyntaxNode;
  receiver: SyntaxNode | null;
  method: string;
  args: SyntaxNode[];
  block: SyntaxNode | null;
}

const isComment = (node: SyntaxNode): boolean => node.type === 'comment';

/** The call parts of a `call` node, or of a bare `identifier` (a call with no receiver and no arguments). */
export function callOf(node: SyntaxNode | null | undefined): Call | null {
  if (!node) return null;
  if (node.type === 'identifier') return { node, receiver: null, method: node.text, args: [], block: null };
  if (node.type !== 'call') return null;
  const method = node.childForFieldName('method');
  if (!method) return null;
  return {
    node, receiver: node.childForFieldName('receiver'), method: method.text,
    args: node.childForFieldName('arguments')?.namedChildren.filter((child) => !isComment(child)) ?? [], block: node.childForFieldName('block'),
  };
}

/** The statements of a body (`body_statement`, `block_body`, `then`, `begin`), without comments and rescue clauses. */
export function statementsOf(body: SyntaxNode | null | undefined): SyntaxNode[] {
  return body?.namedChildren.filter((child) => !isComment(child) && !['rescue', 'else', 'ensure'].includes(child.type)) ?? [];
}

/** The body of a `block` or `do_block`. */
export const blockBody = (block: SyntaxNode | null | undefined): SyntaxNode | null => block?.childForFieldName('body') ?? null;

/** The text of a string or symbol literal, with `#{...}` kept as written. Null for anything else. */
export function stringValue(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  if (node.type === 'string') return node.text.startsWith('%') ? node.text.replace(/^%[qQ]?./, '').slice(0, -1) : node.text.slice(1, -1);
  if (node.type === 'simple_symbol' || node.type === 'hash_key_symbol') return node.text.replace(/^:/, '');
  return null;
}

/** `key: value` and `:key` arguments, by key name. A bare symbol has the value `true`. */
export function metadataOf(args: readonly SyntaxNode[]): Map<string, SyntaxNode | true> {
  const found = new Map<string, SyntaxNode | true>();
  for (const arg of args) {
    if (arg.type === 'simple_symbol') found.set(stringValue(arg)!, true);
    else if (arg.type === 'pair') {
      const key = stringValue(arg.childForFieldName('key'));
      const value = arg.childForFieldName('value');
      if (key !== null && value) found.set(key, value);
    }
  }
  return found;
}

/** True when the node is inside `top` and one of its ancestors up to `top` passes the test. */
export function hasAncestor(node: SyntaxNode, top: SyntaxNode, test: (ancestor: SyntaxNode, child: SyntaxNode) => boolean): boolean {
  let child = node;
  for (let at = node.parent; at && at.startIndex >= top.startIndex && at.endIndex <= top.endIndex; child = at, at = at.parent) {
    if (test(at, child)) return true;
    if (at.id === top.id) break;
  }
  return false;
}

/** Every named node under `node` (itself included), in source order. */
export function descendants(node: SyntaxNode): SyntaxNode[] {
  const found: SyntaxNode[] = [];
  const visit = (at: SyntaxNode): void => {
    found.push(at);
    for (const child of at.namedChildren) visit(child);
  };
  visit(node);
  return found;
}

/** The tokens of a node without comments, for the body hash. */
export function tokensOf(node: SyntaxNode): string[] {
  const tokens: string[] = [];
  const visit = (at: SyntaxNode): void => {
    if (isComment(at)) return;
    if (at.childCount === 0 || at.type === 'string_content') tokens.push(at.text);
    else for (const child of at.children) if (child) visit(child);
  };
  visit(node);
  return tokens;
}

const LITERALS: Readonly<Record<string, NonNullable<NExpr['literal']>['type']>> = {
  true: 'bool', false: 'bool', integer: 'number', float: 'number', rational: 'number', nil: 'null', string: 'string', simple_symbol: 'string',
};

/**
 * An expression of the model. `normalized` writes every method call with parentheses, so that
 * `cart.total` and `cart.total()` read the same: in Ruby both call the method.
 */
export function exprOf(node: SyntaxNode, flags: { isLocator?: boolean; isMock?: boolean; isCount?: boolean } = {}): NExpr {
  const inserts = descendants(node).filter((at) => at.type === 'call' && at.childForFieldName('receiver') && !at.childForFieldName('arguments'))
    .map((at) => at.childForFieldName('method')!.endIndex - node.startIndex);
  let text = node.text;
  for (const at of inserts.sort((a, b) => b - a)) text = `${text.slice(0, at)}()${text.slice(at)}`;
  for (const comment of descendants(node).filter(isComment)) text = text.replace(comment.text, '');
  const empty = (node.type === 'array' || node.type === 'hash') && node.namedChildren.length === 0;
  const type = empty ? 'empty-collection' : LITERALS[node.type];
  const literal = type && !(node.type === 'string' && node.namedChildren.some((child) => child.type === 'interpolation'))
    ? { type, value: stringValue(node) ?? node.text } : undefined;
  const kind: NExpr['kind'] = literal ? 'literal'
    : ['identifier', 'constant', 'instance_variable', 'scope_resolution', 'self'].includes(node.type) ? 'identifier'
      : node.type === 'call' ? (node.childForFieldName('arguments') || node.childForFieldName('block') ? 'call' : 'member')
        : ['array', 'hash'].includes(node.type) ? 'collection' : 'other';
  return {
    text: clipText(node.text), normalized: clipText(text), kind, ...(literal ? { literal } : {}),
    isLocator: flags.isLocator ?? false, isCount: flags.isCount ?? false, isMock: flags.isMock ?? false,
  };
}
