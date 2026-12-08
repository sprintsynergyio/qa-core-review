// Kotlin: small readers for syntax tree nodes, shared by the parts of the kotlin adapter.
import { clipText } from '../../model/build.js';
import type { NExpr } from '../../model/types.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { COUNT_METHODS, LOCATOR_METHODS, LOCATOR_TYPES, MOCK_FACTORIES } from './vocab.js';

export const isComment = (node: SyntaxNode): boolean => node.type === 'line_comment' || node.type === 'block_comment';
export const includes = (list: readonly string[], value: string | null | undefined): boolean => value != null && list.includes(value);
export const own = <T>(table: Readonly<Record<string, T>>, key: string | null | undefined): T | undefined => (key != null && Object.hasOwn(table, key) ? table[key] : undefined);
/** `` `when` `` is the name `when`, and `` `adds an item` `` the name `adds an item`. */
export const bare = (name: string): string => name.replace(/^`(.*)`$/, '$1');
export const named = (node: SyntaxNode): SyntaxNode[] => node.namedChildren.filter((child) => !isComment(child));

/**
 * One step of a chain: `driver`, `.findElement(By.id("x"))`, `[2]`, `mockk<Cart>(relaxed = true)`, `verify { ... }`.
 * `args` is null for a property or a name. `names` holds the named arguments. `lambda` is a trailing lambda.
 */
export interface Link {
  name: string;
  args: SyntaxNode[] | null;
  names: Map<string, SyntaxNode>;
  lambda: SyntaxNode | null;
  typeArg: string | null;
  node: SyntaxNode;
  object: SyntaxNode | null;
}

/** The values of `(a, b = c)`: unnamed ones in order, named ones by name. */
export function argumentsOf(list: SyntaxNode | undefined): { args: SyntaxNode[]; names: Map<string, SyntaxNode> } {
  const args: SyntaxNode[] = [];
  const names = new Map<string, SyntaxNode>();
  for (const arg of (list?.namedChildren ?? []).filter((child) => child.type === 'value_argument')) {
    const value = arg.namedChildren.at(-1);
    if (!value) continue;
    if (arg.children.some((child) => child?.type === '=')) names.set(arg.namedChildren[0]!.text, value);
    else args.push(value);
  }
  return { args, names };
}

/**
 * `assertThrows<X> { ... }` and `assertIs<Cart>(cart)` are read by the grammar as comparisons: `(assertThrows < X) > { ... }`.
 * This is the call they stand for, with its lambda or its one argument.
 */
export function genericCall(node: SyntaxNode): { callee: SyntaxNode; typeArg: string; lambda: SyntaxNode | null; args: SyntaxNode[] } | null {
  if (node.type !== 'binary_expression' || node.childForFieldName('operator')?.type !== '>') return null;
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  if (left?.type !== 'binary_expression' || left.childForFieldName('operator')?.type !== '<' || !right || !/^(lambda_literal|parenthesized_expression)$/.test(right.type)) return null;
  const callee = left.childForFieldName('left');
  const name = callee?.type === 'navigation_expression' ? callee.namedChildren.at(-1) : callee;
  if (!callee || !name || name.type !== 'identifier' || !/^[a-z]/.test(name.text)) return null;
  const lambda = right.type === 'lambda_literal' ? right : null;
  return { callee, typeArg: left.childForFieldName('right')!.text, lambda, args: lambda ? [] : named(right) };
}

const link = (name: string, at: SyntaxNode, object: SyntaxNode | null, extra: Partial<Link> = {}): Link => ({ name: bare(name), args: null, names: new Map(), lambda: null, typeArg: null, node: at, object, ...extra });

/** A chain from its first name to its last call: `driver.findElement(By.id("x")).text` is `driver`, `findElement(...)`, `text`. */
export function chainOf(node: SyntaxNode): Link[] {
  const generic = genericCall(node);
  if (generic) {
    const links = chainOf(generic.callee);
    return [...links.slice(0, -1), { ...links.at(-1)!, args: generic.args, typeArg: generic.typeArg, lambda: generic.lambda, node }];
  }
  if (node.type === 'call_expression') {
    const [callee, ...rest] = named(node);
    const lambda = rest.find((child) => child.type === 'annotated_lambda')?.namedChildren.find((child) => child.type === 'lambda_literal') ?? null;
    const list = rest.find((child) => child.type === 'value_arguments');
    const typeArg = rest.find((child) => child.type === 'type_arguments')?.namedChildren[0]?.text ?? null;
    // `f(a) { }` is a call of `f(a)` with a lambda after it.
    if (callee?.type === 'call_expression' && !list && !typeArg) {
      const links = chainOf(callee);
      return [...links.slice(0, -1), { ...links.at(-1)!, lambda, node }];
    }
    const { args, names } = argumentsOf(list);
    const extra = { args, names, lambda, typeArg };
    if (callee?.type === 'navigation_expression') {
      const [object, name] = [callee.namedChildren[0]!, callee.namedChildren.at(-1)!];
      return [...base(object), link(name.text, node, object, extra)];
    }
    if (callee?.type === 'identifier') return [link(callee.text, node, null, extra)];
    return [...(callee ? base(callee) : []), link('', node, callee ?? null, extra)];
  }
  if (node.type === 'navigation_expression') {
    const [object, name] = [node.namedChildren[0]!, node.namedChildren.at(-1)!];
    return [...base(object), link(name.text, node, object)];
  }
  if (node.type === 'index_expression') {
    const [target, ...index] = named(node);
    return [...base(target!), link('[]', node, target!, { args: index })];
  }
  if (node.type === 'unary_expression' && node.text.endsWith('!!')) return chainOf(node.namedChildren[0]!);
  if (node.type === 'parenthesized_expression' && node.namedChildren[0]) return chainOf(node.namedChildren[0]);
  if (node.type === 'identifier') return [link(node.text, node, null)];
  return [link('', node, null)];
}
const base = (node: SyntaxNode): Link[] => (node.type === 'this_expression' ? [] : chainOf(node));

/** True when no chain goes on above this node: it is a whole expression, not a part of a longer one. */
export function isTop(node: SyntaxNode): boolean {
  const parent = node.parent;
  if (!parent) return true;
  const first = named(parent)[0]?.id === node.id;
  if (['call_expression', 'navigation_expression', 'index_expression'].includes(parent.type)) return !first;
  if (parent.type === 'unary_expression' && parent.text.endsWith('!!')) return false;
  if (parent.type === 'binary_expression' && genericCall(parent)) return false;
  return !(parent.type === 'binary_expression' && parent.parent && genericCall(parent.parent));
}

/** The expression inside `(x)`, `x!!`, `x as T`. */
export function unwrap(node: SyntaxNode): SyntaxNode {
  let current = node;
  while (current.type === 'parenthesized_expression' || current.type === 'as_expression' || (current.type === 'unary_expression' && current.text.endsWith('!!'))) {
    const inner = current.namedChildren[0];
    if (!inner) break;
    current = inner;
  }
  return current;
}

/** The name a chain starts with: `cart` for `cart.items.size` and for `this.cart.total()`. */
export const rootName = (node: SyntaxNode | null | undefined): string | null => (node ? chainOf(unwrap(node))[0]?.name || null : null);

/** The text of a string, with templates as written (`add-to-cart-$sku`). Null for anything that is not a string. */
export function stringValue(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  if (node.type === 'string_literal') return node.text.slice(1, -1).replace(/\\(["$\\])/g, '$1');
  if (node.type === 'multiline_string_literal') return node.text.slice(3, -3);
  return null;
}
/** A string with `$name` or `${...}` in it is built when the test runs. */
export const isTemplate = (node: SyntaxNode): boolean => /^(multiline_)?string_literal$/.test(node.type) && node.namedChildren.some((part) => part.type === 'interpolation' || part.text === '$');

/** A whole number written out: `500`, `1_000`, `10L`. Null for anything else. */
export function intValue(node: SyntaxNode | null | undefined): number | null {
  if (node?.type !== 'number_literal' || /^0[xb]/i.test(node.text)) return null;
  const value = Number(node.text.replace(/_/g, '').replace(/[uUlL]+$/, ''));
  return Number.isInteger(value) ? value : null;
}

/** The tokens of a node in order, without comments. A string is one token. */
export function tokensOf(node: SyntaxNode): string[] {
  const tokens: string[] = [];
  const visit = (current: SyntaxNode): void => {
    if (isComment(current)) return;
    if (current.childCount === 0 || /string_literal$/.test(current.type)) {
      if (current.text !== '') tokens.push(current.text);
      return;
    }
    for (const child of current.children) if (child) visit(child);
  };
  visit(node);
  return tokens;
}
export function normalizedText(node: SyntaxNode): string {
  let text = '';
  for (const token of tokensOf(node)) text += /\w$/.test(text) && /^\w/.test(token) ? ` ${token}` : token;
  return text;
}

/** What is known about the names of one body: which hold an element, a count or a mock, and how each was declared. */
export interface Env {
  locators: Set<string>;
  counts: Set<string>;
  /** Names that hold a mock, with the mocked type. */
  mocks: Map<string, string>;
  types: Map<string, string>;
  /** Local names assigned once from a call, with that call. Null for a name assigned more than once. */
  calls: Map<string, string | null>;
}
export const emptyEnv = (): Env => ({ locators: new Set(), counts: new Set(), mocks: new Map(), types: new Map(), calls: new Map() });
export const copyEnv = (env: Env): Env => ({ locators: new Set(env.locators), counts: new Set(env.counts), mocks: new Map(env.mocks), types: new Map(env.types), calls: new Map(env.calls) });

export function isLocator(node: SyntaxNode, env: Env): boolean {
  const expr = unwrap(node);
  if (expr.type === 'identifier') return env.locators.has(expr.text);
  const last = chainOf(expr).at(-1)!;
  if (includes(LOCATOR_METHODS, last.name) && last.args !== null) return true;
  return last.name === '[]' && last.object !== null && isLocator(last.object, env);
}
export function isCount(node: SyntaxNode, env: Env): boolean {
  const expr = unwrap(node);
  if (expr.type === 'identifier') return env.counts.has(expr.text);
  const last = chainOf(expr).at(-1)!;
  return last.object !== null && includes(COUNT_METHODS, last.name) && (last.args === null || last.args.length === 0) && !last.lambda;
}

const EMPTY_LISTS = /^(listOf|emptyList|setOf|emptySet|mapOf|emptyMap|arrayOf|mutableListOf)$/;

export function toExpr(node: SyntaxNode, env: Env): NExpr {
  const expr = unwrap(node);
  const root = rootName(expr);
  const result: NExpr = {
    text: clipText(node.text), normalized: normalizedText(node), kind: 'other', isLocator: isLocator(expr, env), isCount: isCount(expr, env), isMock: root !== null && env.mocks.has(root),
  };
  const literal = (type: NonNullable<NExpr['literal']>['type'], value: string): void => {
    result.kind = 'literal';
    result.literal = { type, value };
  };
  const call = expr.type === 'call_expression' ? chainOf(expr) : [];
  if (expr.type === 'number_literal' || expr.type === 'float_literal') literal('number', expr.text.replace(/_/g, '').replace(/[fFlLuU]+$/, ''));
  else if (expr.type === 'unary_expression' && expr.text.startsWith('-') && /number_literal|float_literal/.test(expr.namedChildren[0]?.type ?? '')) literal('number', expr.text.replace(/\s+|[fFlL]+$/g, ''));
  else if (expr.type === 'identifier' && (expr.text === 'true' || expr.text === 'false')) literal('bool', expr.text);
  else if (expr.type === 'identifier' && expr.text === 'null') literal('null', 'null');
  else if (stringValue(expr) !== null && !isTemplate(expr)) literal('string', stringValue(expr)!);
  else if (expr.type === 'collection_literal' || (call.length === 1 && EMPTY_LISTS.test(call[0]!.name) && !call[0]!.lambda)) {
    const items = expr.type === 'collection_literal' ? named(expr) : call[0]!.args ?? [];
    if (items.length === 0) literal('empty-collection', '[]');
    else result.kind = 'collection';
  } else if (expr.type === 'identifier') result.kind = 'identifier';
  else if (expr.type === 'navigation_expression' || expr.type === 'index_expression') result.kind = 'member';
  else if (expr.type === 'call_expression' || genericCall(expr)) result.kind = 'call';
  const from = result.kind === 'identifier' || result.kind === 'member' || result.kind === 'call' ? env.calls.get(root ?? '') : null;
  if (from && from !== result.normalized) result.assignedFrom = from;
  return result;
}

/** The type a mock factory makes: `Cart` for `mockk<Cart>()` and for `val cart: Cart = mockk()`. */
export function mockedType(value: SyntaxNode | null | undefined, declared: string): string | null {
  const links = value ? chainOf(unwrap(value)) : [];
  if (links.length !== 1 || !includes(MOCK_FACTORIES, links[0]!.name) || links[0]!.args === null) return null;
  return links[0]!.typeArg ?? (declared || null);
}

/** The value after `=` in `val x: T = value`, and the name and type before it. */
export function declarationOf(node: SyntaxNode): { name: string | null; type: string; value: SyntaxNode | null } {
  const variable = node.namedChildren.find((child) => child.type === 'variable_declaration');
  const parts = variable ? named(variable) : [];
  const equals = node.children.findIndex((child) => child?.type === '=');
  const value = equals < 0 ? null : node.children.slice(equals + 1).find((child) => child?.isNamed && !isComment(child)) ?? null;
  return { name: parts[0]?.text ?? null, type: parts[1]?.text.replace(/\?$/, '') ?? '', value };
}

/** Learns the names declared or assigned under `root`: `val error = driver.findElement(...)`, `val n = rows.size`, `val cart = mockk<Cart>()`. */
export function learnNames(root: SyntaxNode, env: Env, local: boolean, mockAnnotated: (node: SyntaxNode) => boolean = () => false): void {
  const learn = (name: string | null, type: string, value: SyntaxNode | null, annotated = false): void => {
    if (!name) return;
    if (local) env.calls.set(name, env.calls.has(name) || !value || unwrap(value).type !== 'call_expression' ? null : normalizedText(unwrap(value)));
    if (type !== '') env.types.set(name, type);
    const declared = env.types.get(name) ?? '';
    if (LOCATOR_TYPES.some((known) => new RegExp(`^${known}\\b`).test(declared))) env.locators.add(name);
    const mocked = mockedType(value, declared);
    const made = value?.type === 'call_expression' ? chainOf(value)[0]?.name ?? '' : '';
    if (mocked || annotated) env.mocks.set(name, mocked ?? (declared || (/^[A-Z]/.test(made) ? made : '')));
    if (!value || value.type === 'lambda_literal') return;
    if (isLocator(value, env)) env.locators.add(name);
    if (isCount(value, env)) env.counts.add(name);
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === 'property_declaration') {
      const { name, type, value } = declarationOf(node);
      learn(name, type, value, mockAnnotated(node));
    } else if (node.type === 'parameter') learn(node.namedChildren[0]?.text ?? null, node.namedChildren[1]?.text ?? '', null);
    else if (node.type === 'assignment') {
      const left = node.childForFieldName('left');
      const name = left?.type === 'identifier' ? left.text : left?.type === 'navigation_expression' && left.namedChildren[0]?.type === 'this_expression' ? left.namedChildren.at(-1)!.text : null;
      learn(name, '', node.childForFieldName('right'));
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
}
