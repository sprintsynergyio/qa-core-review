// C#: small readers for syntax tree nodes, shared by the parts of the dotnet adapter.
import { clipText } from '../../model/build.js';
import type { NExpr } from '../../model/types.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { COUNT_NAMES, LOCATOR_METHODS, LOCATOR_TYPES, MOCK_TYPE, POSITIONAL } from './vocab.js';

export const isComment = (node: SyntaxNode): boolean => node.type === 'comment';
export const includes = (list: readonly string[], value: string | null | undefined): boolean => value != null && list.includes(value);
export const own = <T>(table: Readonly<Record<string, T>>, key: string | null | undefined): T | undefined => (key != null && Object.hasOwn(table, key) ? table[key] : undefined);

/** `Assert` for `Assert`, `Throws` for `Throws<X>`, `Test` for `NUnit.Framework.TestAttribute`. */
export function simpleName(node: SyntaxNode | null | undefined): string {
  if (!node) return '';
  if (node.type === 'generic_name') return node.namedChildren[0]?.text ?? '';
  if (node.type === 'qualified_name' || node.type === 'alias_qualified_name') return simpleName(node.childForFieldName('name') ?? node.namedChildren.at(-1));
  return node.text;
}

/** One step of a chain: `Assert`, `.That(x, y)`, `.Not`, `[2]`. `args` is null for a property or a name. */
export interface Link { name: string; args: SyntaxNode[] | null; node: SyntaxNode; object: SyntaxNode | null }

/** The values given to a call, without names, `ref` or `out`. */
export const argumentsOf = (list: SyntaxNode | null | undefined): SyntaxNode[] =>
  (list?.namedChildren ?? []).filter((arg) => arg.type === 'argument').map((arg) => arg.namedChildren.at(-1)!).filter(Boolean);
/** The name given to an argument: `Skip` in `Skip = "why"`, `message` in `message: "why"`. */
export const argumentName = (value: SyntaxNode): string | null => value.parent?.childForFieldName('name')?.text ?? null;

/** A chain from its first name to its last call: `_driver.FindElement(By.Id("x")).Text` is `_driver`, `FindElement(...)`, `Text`. */
export function chainOf(node: SyntaxNode): Link[] {
  const link = (name: SyntaxNode | null, args: SyntaxNode[] | null, at: SyntaxNode, object: SyntaxNode | null): Link => ({ name: simpleName(name), args, node: at, object });
  if (node.type === 'postfix_unary_expression' && node.text.endsWith('!')) return chainOf(node.namedChildren[0]!);
  if (node.type === 'invocation_expression') {
    const fn = node.childForFieldName('function');
    const args = argumentsOf(node.childForFieldName('arguments'));
    if (fn?.type === 'member_access_expression') return [...base(fn.childForFieldName('expression')), link(fn.childForFieldName('name'), args, node, fn.childForFieldName('expression'))];
    if (fn?.type === 'conditional_access_expression') {
      const condition = fn.childForFieldName('condition');
      return [...base(condition), link(fn.namedChildren.find((child) => child.type === 'member_binding_expression')?.childForFieldName('name') ?? null, args, node, condition)];
    }
    if (fn?.type === 'identifier' || fn?.type === 'generic_name') return [link(fn, args, node, null)];
  }
  if (node.type === 'member_access_expression') return [...base(node.childForFieldName('expression')), link(node.childForFieldName('name'), null, node, node.childForFieldName('expression'))];
  if (node.type === 'element_access_expression') {
    const target = node.childForFieldName('expression');
    return [...base(target), { name: '[]', args: argumentsOf(node.childForFieldName('subscript')), node, object: target }];
  }
  if (node.type === 'identifier' || node.type === 'generic_name') return [link(node, null, node, null)];
  return [{ name: '', args: null, node, object: null }];
}
const base = (node: SyntaxNode | null): Link[] => (!node || node.type === 'this_expression' || node.type === 'this' ? [] : chainOf(node));

/** True when no chain continues above this node: it is the whole expression, not a part of a longer chain. */
export function isTop(node: SyntaxNode): boolean {
  const parent = node.parent;
  if (!parent) return true;
  const same = (field: string): boolean => parent.childForFieldName(field)?.id === node.id;
  if (parent.type === 'member_access_expression') return !same('expression');
  if (parent.type === 'invocation_expression') return !same('function');
  if (parent.type === 'conditional_access_expression') return !same('condition');
  if (parent.type === 'element_access_expression') return !same('expression');
  return !(parent.type === 'postfix_unary_expression' && parent.text.endsWith('!'));
}

/** The expression inside `(x)`, `(T)x`, `x!` and `await x`. */
export function unwrap(node: SyntaxNode): SyntaxNode {
  let current = node;
  while (['parenthesized_expression', 'cast_expression', 'await_expression', 'postfix_unary_expression'].includes(current.type)) {
    const inner = current.type === 'cast_expression' ? current.childForFieldName('value') : current.namedChildren.at(-1);
    if (!inner || (current.type === 'postfix_unary_expression' && !current.text.endsWith('!'))) break;
    current = inner;
  }
  return current;
}

/** The name a value is kept under: `cart` for `cart` and `this.cart`. */
export function nameOf(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  if (node.type === 'identifier') return node.text;
  if (node.type === 'member_access_expression' && ['this_expression', 'this'].includes(node.childForFieldName('expression')?.type ?? '')) return node.childForFieldName('name')?.text ?? null;
  return null;
}
/** The name a chain starts with: `cart` for `cart.Items.Count` and for `this.cart.Total()`. */
export const rootName = (node: SyntaxNode | null | undefined): string | null => (node ? chainOf(unwrap(node))[0]?.name || null : null);

/** The value of a string literal of any form, or null for anything that is not written out. */
export function stringValue(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  if (node.type === 'string_literal' || node.type === 'raw_string_literal' || node.type === 'character_literal') {
    return node.namedChildren.filter((part) => /content|escape/.test(part.type)).map((part) => part.text).join('');
  }
  if (node.type === 'verbatim_string_literal') return node.text.slice(2, -1).replace(/""/g, '"');
  if (node.type === 'binary_expression' && node.children[1]?.type === '+') {
    const [left, right] = [stringValue(node.childForFieldName('left')), stringValue(node.childForFieldName('right'))];
    return left === null || right === null ? null : left + right;
  }
  return null;
}

/** A whole number written out: `500`, `1_000`. Null for anything else. */
export function intValue(node: SyntaxNode | null | undefined): number | null {
  if (node?.type !== 'integer_literal') return null;
  const value = Number(node.text.replace(/_/g, '').replace(/[uUlL]+$/, ''));
  return Number.isInteger(value) ? value : null;
}

/** The tokens of a node in order, without comments. A string is one token. */
export function tokensOf(node: SyntaxNode): string[] {
  const tokens: string[] = [];
  const visit = (current: SyntaxNode): void => {
    if (isComment(current)) return;
    if (current.childCount === 0 || /string_literal|character_literal|interpolated_string/.test(current.type)) {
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
  /** Names that hold a mock: a Moq `Mock<T>` or an NSubstitute substitute. The value is the mocked type. */
  mocks: Map<string, string>;
  /** Names that hold a Moq `Mock<T>`, whose fake is reached through `.Object`. */
  moq: Set<string>;
  types: Map<string, string>;
  /** Local names assigned once from a call, with that call. Null for a name assigned more than once. */
  calls: Map<string, string | null>;
}
export const emptyEnv = (): Env => ({ locators: new Set(), counts: new Set(), mocks: new Map(), moq: new Set(), types: new Map(), calls: new Map() });
export const copyEnv = (env: Env): Env => ({
  locators: new Set(env.locators), counts: new Set(env.counts), mocks: new Map(env.mocks), moq: new Set(env.moq), types: new Map(env.types), calls: new Map(env.calls),
});

/** `Mock<ICart>` gives `ICart`. */
export const mockedType = (type: string): string | null => new RegExp(`^${MOCK_TYPE}<(.+)>$`).exec(type.replace(/\s+/g, ''))?.[1] ?? null;
/** `ICart` for `Substitute.For<ICart>()` and `new Mock<ICart>()`. */
export const typeArgument = (node: SyntaxNode | null | undefined): string | null =>
  node?.descendantsOfType('type_argument_list')[0]?.namedChildren[0]?.text ?? null;

export function isLocator(node: SyntaxNode, env: Env): boolean {
  const expr = unwrap(node);
  if (expr.type === 'identifier' || nameOf(expr)) return env.locators.has(nameOf(expr) ?? '');
  const last = chainOf(expr).at(-1)!;
  if (includes(LOCATOR_METHODS, last.name) && last.args) return true;
  return (last.name === 'First' || last.name === 'Last') && last.args === null && last.object !== null && isLocator(last.object, env);
}
export function isCount(node: SyntaxNode, env: Env): boolean {
  const expr = unwrap(node);
  if (expr.type === 'identifier') return env.counts.has(expr.text);
  const last = chainOf(expr).at(-1)!;
  return last.object !== null && includes(COUNT_NAMES, last.name) && (last.args === null || last.args.length === 0);
}

const NUMBERS = new Set(['integer_literal', 'real_literal']);
const COLLECTIONS = new Set(['implicit_array_creation_expression', 'array_creation_expression', 'collection_expression', 'initializer_expression']);

export function toExpr(node: SyntaxNode, env: Env): NExpr {
  const expr = unwrap(node);
  const root = rootName(expr);
  const result: NExpr = {
    text: clipText(node.text), normalized: normalizedText(node), kind: 'other', isLocator: isLocator(expr, env), isCount: isCount(expr, env),
    isMock: root !== null && env.mocks.has(root),
  };
  const literal = (type: NonNullable<NExpr['literal']>['type'], value: string): void => {
    result.kind = 'literal';
    result.literal = { type, value };
  };
  if (NUMBERS.has(expr.type)) literal('number', expr.text.replace(/[mMdDfFlLuU]+$/, ''));
  else if (expr.type === 'prefix_unary_expression' && NUMBERS.has(expr.namedChildren[0]?.type ?? '') && expr.text.startsWith('-')) literal('number', expr.text.replace(/\s+|[mMdDfFlLuU]+$/g, ''));
  else if (expr.type === 'boolean_literal') literal('bool', expr.text);
  else if (expr.type === 'null_literal') literal('null', expr.text);
  else if (stringValue(expr) !== null && expr.type !== 'binary_expression') literal('string', stringValue(expr)!);
  else if (COLLECTIONS.has(expr.type)) {
    const items = expr.type === 'array_creation_expression' ? expr.namedChildren.find((child) => child.type === 'initializer_expression')?.namedChildren : expr.descendantsOfType('initializer_expression')[0]?.namedChildren ?? expr.namedChildren;
    if (!items) result.kind = 'call';
    else if (items.length === 0) literal('empty-collection', '[]');
    else result.kind = 'collection';
  } else if (expr.type === 'identifier') result.kind = 'identifier';
  else if (expr.type === 'member_access_expression' || expr.type === 'element_access_expression') result.kind = 'member';
  else if (expr.type === 'invocation_expression' || expr.type === 'object_creation_expression') result.kind = 'call';
  const from = result.kind === 'identifier' || result.kind === 'member' || result.kind === 'call' ? env.calls.get(root ?? '') : null;
  if (from && from !== result.normalized) result.assignedFrom = from;
  return result;
}

/** The value a declarator is given: `x` in `var cart = x`. */
export const declaredValue = (declarator: SyntaxNode): SyntaxNode | null => declarator.namedChildren.find((child) => child.id !== declarator.childForFieldName('name')?.id) ?? null;

/**
 * Learns the names declared or assigned under `root`: `IWebElement error = ...`, `var n = rows.Count`, `var cart = new Mock<ICart>()`,
 * `_mailer = Substitute.For<IMailer>()`. `local` names are those of one body, whose calls are remembered for `assignedFrom`.
 */
export function learnNames(root: SyntaxNode, env: Env, local: boolean): void {
  const learn = (name: string | null | undefined, type: string, value: SyntaxNode | null): void => {
    if (!name) return;
    if (local) env.calls.set(name, env.calls.has(name) || !value || unwrap(value).type !== 'invocation_expression' ? null : normalizedText(unwrap(value)));
    if (type !== '' && type !== 'var') env.types.set(name, type);
    const declared = env.types.get(name) ?? '';
    if (LOCATOR_TYPES.some((known) => new RegExp(`\\b${known}\\b`).test(declared))) env.locators.add(name);
    if (mockedType(declared)) {
      env.moq.add(name);
      env.mocks.set(name, mockedType(declared)!);
    }
    if (!value || value.type === 'lambda_expression') return;
    const inner = unwrap(value);
    if (isLocator(inner, env)) env.locators.add(name);
    if (isCount(inner, env)) env.counts.add(name);
    const chain = chainOf(inner);
    const made = inner.type === 'object_creation_expression' ? mockedType(inner.childForFieldName('type')?.text ?? '') : null;
    if (made) {
      env.moq.add(name);
      env.mocks.set(name, made);
    } else if (chain.length === 2 && /^(Mock\.Of|Substitute\.For\w*)$/.test(`${chain[0]!.name}.${chain[1]!.name}`)) env.mocks.set(name, typeArgument(chain[1]!.node) ?? name);
    // `var picks = engine.Object.For(...)` holds what a mock returns, not a mock.
    if (POSITIONAL[chain.at(-1)!.name] && isLocator(inner, env)) env.locators.add(name);
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === 'variable_declaration') {
      const type = node.childForFieldName('type')?.text ?? '';
      for (const declarator of node.namedChildren.filter((child) => child.type === 'variable_declarator')) learn(declarator.childForFieldName('name')?.text, type, declaredValue(declarator));
    } else if (node.type === 'parameter') learn(node.childForFieldName('name')?.text, node.childForFieldName('type')?.text ?? '', null);
    else if (node.type === 'property_declaration') learn(node.childForFieldName('name')?.text, node.childForFieldName('type')?.text ?? '', node.childForFieldName('value'));
    else if (node.type === 'assignment_expression') learn(nameOf(node.childForFieldName('left')), '', node.childForFieldName('right'));
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
}
