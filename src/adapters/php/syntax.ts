// PHP: small readers for syntax tree nodes, shared by the parts of the php adapter.
import { clipText } from '../../model/build.js';
import type { NExpr } from '../../model/types.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { COUNT_FUNCTIONS, COUNT_METHODS, LOCATOR_METHODS, MOCK_TYPES, POSITIONAL } from './vocab.js';

export const isComment = (node: SyntaxNode): boolean => node.type === 'comment';
export const includes = (list: readonly string[], value: string | null | undefined): boolean => value != null && list.includes(value);
export const own = <T>(table: Readonly<Record<string, T>>, key: string | null | undefined): T | undefined => (key != null && Object.hasOwn(table, key) ? table[key] : undefined);

/** `Cart` for `Cart`, `\Shop\Cart` and `Shop\Cart`. */
export const lastName = (text: string): string => text.slice(text.lastIndexOf('\\') + 1);

/**
 * One step of a chain: `$this`, `->cart`, `->total()`, `Assert::`, `[2]`. `args` is null for a property or a name.
 * `scope` marks a class name before `::`, as in `Assert::assertSame` and `Mockery::mock`.
 */
export interface Link { name: string; args: SyntaxNode[] | null; node: SyntaxNode; object: SyntaxNode | null; at: SyntaxNode; scope?: true }

/** The values given to a call, without their names (`weightKg: 2` gives `2`). A spread `...$args` is left out. */
export const argumentsOf = (list: SyntaxNode | null | undefined): SyntaxNode[] =>
  (list?.namedChildren ?? []).filter((arg) => arg.type === 'argument').map((arg) => arg.namedChildren.at(-1)!).filter((value) => value !== undefined && value.type !== 'name');
/** The name given to an argument: `weightKg` in `weightKg: 2`. */
export const argumentName = (value: SyntaxNode): string | null => (value.parent?.type === 'argument' && value.parent.namedChildren.length > 1 ? value.parent.namedChildren[0]!.text : null);

const CALLS = new Set(['member_call_expression', 'nullsafe_member_call_expression']);
const ACCESSES = new Set(['member_access_expression', 'nullsafe_member_access_expression']);

/** A chain from its first name to its last call: `$this->driver->findElement(...)->getText()` is `driver`, `findElement(...)`, `getText()`. */
export function chainOf(node: SyntaxNode): Link[] {
  const field = (name: string): SyntaxNode | null => node.childForFieldName(name);
  const link = (nameNode: SyntaxNode | null, args: SyntaxNode[] | null, object: SyntaxNode | null): Link => ({ name: nameNode?.text ?? '', args, node, object, at: nameNode ?? node });
  if (CALLS.has(node.type)) return [...base(field('object')), link(field('name'), argumentsOf(field('arguments')), field('object'))];
  if (ACCESSES.has(node.type)) return [...base(field('object')), link(field('name'), null, field('object'))];
  if (node.type === 'scoped_call_expression' || node.type === 'scoped_property_access_expression' || node.type === 'class_constant_access_expression') {
    const scope = node.type === 'class_constant_access_expression' ? node.namedChildren[0]! : field('scope');
    const name = node.type === 'class_constant_access_expression' ? node.namedChildren[1] ?? null : field('name');
    const before = scope && scope.type !== 'relative_scope' ? (/^(name|qualified_name)$/.test(scope.type) ? [{ name: lastName(scope.text), args: null, node: scope, object: null, at: scope, scope: true as const }] : base(scope)) : [];
    const args = node.type === 'scoped_call_expression' ? argumentsOf(field('arguments')) : null;
    return [...before, { ...link(name, args, scope), name: (name?.text ?? '').replace(/^\$/, '') }];
  }
  if (node.type === 'function_call_expression') {
    const fn = field('function');
    if (fn && /^(name|qualified_name)$/.test(fn.type)) return [{ ...link(fn, argumentsOf(field('arguments')), null), name: lastName(fn.text) }];
  }
  if (node.type === 'subscript_expression' && node.namedChildren[0]) return [...base(node.namedChildren[0]), { name: '[]', args: node.namedChildren.slice(1), node, object: node.namedChildren[0], at: node }];
  if (node.type === 'variable_name') return [link(node.namedChildren[0] ?? node, null, null)];
  if (node.type === 'name') return [link(node, null, null)];
  return [{ name: '', args: null, node, object: null, at: node }];
}
const isThis = (node: SyntaxNode): boolean => node.type === 'variable_name' && node.text === '$this';
const base = (node: SyntaxNode | null): Link[] => (!node || isThis(node) || node.type === 'relative_scope' ? [] : chainOf(unwrap(node)));

/** True when no chain continues above this node: it is the whole expression, not a part of a longer chain. */
export function isTop(node: SyntaxNode): boolean {
  let current = node;
  while (current.parent?.type === 'parenthesized_expression') current = current.parent;
  const parent = current.parent;
  if (!parent) return true;
  if (CALLS.has(parent.type) || ACCESSES.has(parent.type)) return parent.childForFieldName('object')?.id !== current.id;
  if (parent.type === 'subscript_expression') return parent.namedChildren[0]?.id !== current.id;
  return !(parent.type === 'scoped_call_expression' || parent.type === 'scoped_property_access_expression') || parent.childForFieldName('scope')?.id !== current.id;
}

/** The expression inside `(x)` and `(int) x`. */
export function unwrap(node: SyntaxNode): SyntaxNode {
  let current = node;
  while (current.type === 'parenthesized_expression' || current.type === 'cast_expression') {
    const inner = current.type === 'cast_expression' ? current.childForFieldName('value') : current.namedChildren[0];
    if (!inner) break;
    current = inner;
  }
  return current;
}

/** The name a value is kept under, as the model writes it: `cart` for `$cart`, `this.cart` for `$this->cart`, `self.cart` for `self::$cart`. */
export function keyOf(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  const expr = unwrap(node);
  if (expr.type === 'variable_name') return expr.text === '$this' ? null : expr.text.slice(1);
  if (ACCESSES.has(expr.type) && isThis(expr.childForFieldName('object')!)) return `this.${expr.childForFieldName('name')?.text ?? ''}`;
  if (expr.type === 'scoped_property_access_expression' && expr.childForFieldName('scope')?.type === 'relative_scope') {
    return `self.${(expr.childForFieldName('name')?.text ?? '').replace(/^\$/, '')}`;
  }
  return null;
}
/** The key of the object a chain starts from: `this.driver` for `$this->driver->findElement(...)`. */
export function rootKey(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  let current = unwrap(node);
  for (;;) {
    const key = keyOf(current);
    if (key) return key;
    const object = CALLS.has(current.type) || ACCESSES.has(current.type) ? current.childForFieldName('object') : current.type === 'subscript_expression' ? current.namedChildren[0] : null;
    if (!object) return null;
    current = unwrap(object);
  }
}

/** The value of a string written out with no variables in it, or null. */
export function stringValue(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  if (node.type === 'string' || node.type === 'encapsed_string') {
    if (node.namedChildren.some((part) => !/^(string_content|escape_sequence)$/.test(part.type))) return null;
    return node.namedChildren.map((part) => (part.type === 'escape_sequence' ? part.text.slice(1) : part.text)).join('');
  }
  if (node.type === 'nowdoc' || node.type === 'heredoc') {
    const body = node.childForFieldName('value');
    return body && body.namedChildren.every((part) => /^(string_content|nowdoc_string|escape_sequence)$/.test(part.type)) ? body.text : null;
  }
  if (node.type === 'binary_expression' && node.childForFieldName('operator')?.type === '.') {
    const [left, right] = [stringValue(node.childForFieldName('left')), stringValue(node.childForFieldName('right'))];
    return left === null || right === null ? null : left + right;
  }
  return null;
}

/** A whole number written out: `500`, `1_000`, `-3`. Null for anything else. */
export function intValue(node: SyntaxNode | null | undefined): number | null {
  if (!node) return null;
  if (node.type === 'unary_op_expression' && node.childForFieldName('operator')?.type === '-') {
    const inner = intValue(node.childForFieldName('argument'));
    return inner === null ? null : -inner;
  }
  if (node.type !== 'integer') return null;
  const value = Number(node.text.replace(/_/g, ''));
  return Number.isInteger(value) ? value : null;
}
/** A number written out, whole or not. */
export const numberValue = (node: SyntaxNode | null | undefined): number | null => (node?.type === 'float' ? Number(node.text.replace(/_/g, '')) : intValue(node));

/** `Cart` for `Cart::class`, `\Shop\Cart::class` and `'Shop\Cart'`. Null when the class is not written out. */
export function classNameOf(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  const expr = unwrap(node);
  if (expr.type === 'class_constant_access_expression' && expr.namedChildren[1]?.text === 'class') return lastName(expr.namedChildren[0]!.text);
  const text = stringValue(expr);
  return text && /^\\?[A-Za-z_][\w\\]*$/.test(text) ? lastName(text) : null;
}

/** The tokens of a node in order, without comments. A string is one token. */
export function tokensOf(node: SyntaxNode): string[] {
  const tokens: string[] = [];
  const visit = (current: SyntaxNode): void => {
    if (isComment(current)) return;
    if (current.childCount === 0 || /^(string|encapsed_string|heredoc|nowdoc)$/.test(current.type)) {
      if (current.text !== '') tokens.push(current.text);
      return;
    }
    for (const child of current.children) if (child) visit(child);
  };
  visit(node);
  return tokens;
}
/**
 * The text of an expression for comparisons: no comments or spaces, `->`, `?->` and `::` written as `.` and no `$`,
 * so `$this->orders->find(3)` is `this.orders.find(3)`, the way the rules spell a member call in every language.
 */
export function normalizedText(node: SyntaxNode): string {
  let text = '';
  for (const raw of tokensOf(node)) {
    const token = raw === '->' || raw === '?->' || raw === '::' ? '.' : raw === '$' ? '' : raw;
    text += /\w$/.test(text) && /^\w/.test(token) ? ` ${token}` : token;
  }
  return text;
}

/** What is known about the names of one body: which hold an element, a count or a mock, and what each was made from. */
export interface Env {
  locators: Set<string>;
  counts: Set<string>;
  /** Names that hold a mock, with the class it stands for. */
  mocks: Map<string, string>;
  /** Declared types: `private Browser $browser`, `RemoteWebDriver $driver`. */
  types: Map<string, string>;
  /** Local names assigned once from a call, with that call. Null for a name assigned more than once. */
  calls: Map<string, string | null>;
}
export const emptyEnv = (): Env => ({ locators: new Set(), counts: new Set(), mocks: new Map(), types: new Map(), calls: new Map() });
export const copyEnv = (env: Env): Env => ({ locators: new Set(env.locators), counts: new Set(env.counts), mocks: new Map(env.mocks), types: new Map(env.types), calls: new Map(env.calls) });

export function isLocator(node: SyntaxNode, env: Env): boolean {
  const expr = unwrap(node);
  const key = keyOf(expr);
  if (key) return env.locators.has(key);
  const last = chainOf(expr).at(-1)!;
  if (last.name === '[]') return last.object !== null && isLocator(last.object, env);
  return last.args !== null && last.object !== null && (includes(LOCATOR_METHODS, last.name) || (own(POSITIONAL, last.name) !== undefined && isLocator(last.object, env)));
}
export function isCount(node: SyntaxNode, env: Env): boolean {
  const expr = unwrap(node);
  const key = keyOf(expr);
  if (key) return env.counts.has(key);
  const last = chainOf(expr).at(-1)!;
  if (last.args === null) return false;
  return last.object === null && !last.scope ? includes(COUNT_FUNCTIONS, last.name) : includes(COUNT_METHODS, last.name) && last.args.length === 0;
}

const NUMBERS = new Set(['integer', 'float']);

export function toExpr(node: SyntaxNode, env: Env): NExpr {
  const expr = unwrap(node);
  const key = rootKey(expr);
  const result: NExpr = {
    text: clipText(node.text), normalized: normalizedText(node), kind: 'other', isLocator: isLocator(expr, env), isCount: isCount(expr, env), isMock: key !== null && env.mocks.has(key),
  };
  const literal = (type: NonNullable<NExpr['literal']>['type'], value: string): void => {
    result.kind = 'literal';
    result.literal = { type, value };
  };
  if (NUMBERS.has(expr.type) || (intValue(expr) !== null && expr.type === 'unary_op_expression')) literal('number', expr.text.replace(/[\s_]/g, ''));
  else if (expr.type === 'boolean') literal('bool', expr.text.toLowerCase());
  else if (expr.type === 'null') literal('null', 'null');
  else if (stringValue(expr) !== null && expr.type !== 'binary_expression') literal('string', stringValue(expr)!);
  else if (expr.type === 'array_creation_expression') {
    if (expr.namedChildCount === 0) literal('empty-collection', '[]');
    else result.kind = 'collection';
  } else if (expr.type === 'variable_name') result.kind = 'identifier';
  else if (ACCESSES.has(expr.type) || expr.type === 'subscript_expression' || expr.type === 'scoped_property_access_expression' || expr.type === 'class_constant_access_expression') result.kind = 'member';
  else if (/call_expression$|^object_creation_expression$/.test(expr.type)) result.kind = 'call';
  const from = result.kind === 'identifier' || result.kind === 'member' || result.kind === 'call' ? env.calls.get(key ?? '') : null;
  if (from && from !== result.normalized) result.assignedFrom = from;
  return result;
}

/**
 * Learns the names assigned or declared under `root`: `$rows = $driver->findElements(...)`, `$n = count($items)`,
 * `$this->orders = $this->createMock(OrderRepository::class)`, `private Browser $browser`. `local` names are those of
 * one body, whose calls are remembered for `assignedFrom`; otherwise only properties are learned. `mockOf` says which class a value mocks, when it makes a mock.
 */
export function learnNames(root: SyntaxNode, env: Env, local: boolean, mockOf: (value: SyntaxNode) => string | null): void {
  const learn = (key: string | null, type: string, value: SyntaxNode | null): void => {
    // A file only knows its properties: a local `$service` of one test is not the `$service` of another.
    if (!key || (!local && !key.includes('.'))) return;
    if (local) env.calls.set(key, env.calls.has(key) || !value || !/call_expression$/.test(unwrap(value).type) ? null : normalizedText(unwrap(value)));
    if (type !== '') {
      // `OrderRepository&MockObject` declares a mock of `OrderRepository`.
      const parts = type.replace(/^\?/, '').split(/[&|]/).map((part) => lastName(part.trim()));
      const mocked = parts.find((part) => !includes(MOCK_TYPES, part));
      if (parts.some((part) => includes(MOCK_TYPES, part)) && mocked) env.mocks.set(key, mocked);
      env.types.set(key, mocked ?? parts[0]!);
    }
    if (!value) return;
    const inner = unwrap(value);
    if (isLocator(inner, env)) env.locators.add(key);
    if (isCount(inner, env)) env.counts.add(key);
    const mocked = mockOf(inner);
    if (mocked) env.mocks.set(key, mocked);
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === 'assignment_expression') learn(keyOf(node.childForFieldName('left')), '', node.childForFieldName('right'));
    else if (node.type === 'property_declaration') {
      const type = node.childForFieldName('type')?.text ?? '';
      for (const element of node.namedChildren.filter((child) => child.type === 'property_element')) {
        const name = element.childForFieldName('name')?.text.slice(1);
        if (name) learn(`this.${name}`, type, element.childForFieldName('default_value'));
        if (name) learn(`self.${name}`, type, null);
      }
    } else if (node.type === 'simple_parameter' || node.type === 'property_promotion_parameter') {
      const name = node.childForFieldName('name')?.text.slice(1);
      if (name) learn(node.type === 'property_promotion_parameter' ? `this.${name}` : name, node.childForFieldName('type')?.text ?? '', null);
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
}

/** The name of a plain function call: `it` for `it('adds', fn () => ...)`. */
export const onlyCallName = (call: SyntaxNode): string => lastName(call.childForFieldName('function')?.text ?? '');
