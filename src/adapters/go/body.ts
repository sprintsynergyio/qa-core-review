// Go: what one function body checks and does (SPEC.md Sections 8.1 and 9.4). A body is a test
// function, a subtest closure, a suite method, a hook or a helper. Go has no assertion
// statement: a test checks a value with `if got != want { t.Errorf(...) }`, so the `if` around a
// fail call is the check itself and not a condition around it (Section 10.5).
import { clipText } from '../../model/build.js';
import type { NAssertion, NExpr, NMock, NResource, NWait } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import {
  AFTER_CALL, AUTO_MANAGED, ERROR_MATCHERS, ERROR_SENTINEL, HTTP_STATUS, STATUS_FIELDS, CHECKER_FACTORY, CLEANUP_METHOD, COMPARISONS, CONDITION_WAITS, COUNT_CALLS, COUNT_METHODS, DURATIONS, ENV_SET, FAIL_METHODS, GOMOCK_EXPECT,
  MOCK_CHECKS, MOCK_REPLIES, MOCK_STUB, OPTIONAL_CALLS, PARALLEL_METHOD, RELEASE_CALLS, RELEASE_METHODS, RESOURCE_CALLS, RUN_METHOD, SKIP_METHODS, SLEEP_CALL,
  STOP_CALLS, STOPPING_CHECKS, STOPPING_PACKAGE, SUITE_CHECKERS, SUITE_T, TESTIFY_CHECKS, TESTING_PACKAGE, TIME_PACKAGE, T_TYPES,
} from './vocab.js';

/** What the imports and the top level of a file say about the names used in its bodies. */
export interface GoFile {
  /** The package an identifier names: the last part of its import path, or the testify package it stands for. Null when it is no import. */
  packageOf(name: string): string | null;
  /** Variables at the top level of the file that hold a table written out: `var cases = []struct{...}{...}`. */
  tables: Map<string, SyntaxNode>;
}

export interface Scope {
  file: GoFile;
  /** The receiver of a testify suite method: `s` in `func (s *CartSuite) TestAdd()`. */
  receiver: string | null;
  isHelper(name: string): boolean;
}

/** An assertion, and whether it only checks that a call returned no error. */
export type GoAssertion = NAssertion & { errorCheck: boolean };
export interface Held { resource: NResource; token: string | null }
export interface BodyFacts {
  assertions: GoAssertion[];
  waits: NWait[];
  mocks: NMock[];
  held: Held[];
  /** What the body gives back, as tokens: the names of the variables it closes, `env:NAME` for an environment variable. */
  releases: string[];
  skip: { unconditional: boolean; conditional: boolean; reason: string | null } | null;
  parallel: boolean;
  /** A loop over rows: each row runs the same checks. */
  table: { cases: number | null } | null;
}

const CASES = new Set(['expression_case', 'default_case', 'type_case', 'communication_case']);
const LITERALS: Readonly<Record<string, NonNullable<NExpr['literal']>['type']>> = {
  int_literal: 'number', float_literal: 'number', imaginary_literal: 'number', interpreted_string_literal: 'string', raw_string_literal: 'string', rune_literal: 'string',
  true: 'bool', false: 'bool', nil: 'null',
};
const same = (a: SyntaxNode | null | undefined, b: SyntaxNode | null | undefined): boolean => !!a && !!b && a.id === b.id;
const argsOf = (call: SyntaxNode): SyntaxNode[] => call.childForFieldName('arguments')?.namedChildren.filter((node) => node.type !== 'comment') ?? [];
/** `pkg.Name` or `x.Name` of a call: the operand and the name. */
const selectorOf = (call: SyntaxNode): { operand: SyntaxNode; field: string } | null => {
  const fn = call.childForFieldName('function');
  return fn?.type === 'selector_expression' ? { operand: fn.childForFieldName('operand')!, field: fn.childForFieldName('field')?.text ?? '' } : null;
};
/** The text of a string literal, or null. */
export const stringOf = (node: SyntaxNode | undefined): string | null => {
  if (node?.type === 'raw_string_literal') return node.text.slice(1, -1);
  return node?.type === 'interpreted_string_literal' ? node.text.slice(1, -1).replace(/\\(.)/g, '$1') : null;
};
/** The rows of a table written out: `[]T{a, b}` has 2. */
const rowsOf = (literal: SyntaxNode): number => literal.childForFieldName('body')?.namedChildren.filter((node) => node.type === 'literal_element' || node.type === 'keyed_element').length ?? 0;

/** The model of an expression. */
export function exprOf(node: SyntaxNode, mocks: ReadonlySet<string> = new Set()): NExpr {
  const inner = node.type === 'parenthesized_expression' ? node.namedChildren[0] ?? node : node;
  const text = clipText(inner.text);
  const literal = LITERALS[inner.type];
  const fn = inner.type === 'call_expression' ? inner.childForFieldName('function') : null;
  const kind: NExpr['kind'] = literal ? 'literal' : inner.type === 'identifier' ? 'identifier' : inner.type === 'selector_expression' ? 'member'
    : inner.type === 'call_expression' ? 'call' : inner.type === 'composite_literal' ? 'collection' : 'other';
  const empty = inner.type === 'composite_literal' && rowsOf(inner) === 0;
  return {
    text, normalized: text, kind,
    ...(literal ? { literal: { type: literal, value: literal === 'string' ? stringOf(inner) ?? text : text } } : empty ? { literal: { type: 'empty-collection' as const, value: text } } : {}),
    isLocator: false,
    isCount: (fn?.type === 'identifier' && (COUNT_CALLS as readonly string[]).includes(fn.text)) || (COUNT_METHODS as readonly string[]).includes(fn?.childForFieldName('field')?.text ?? ''),
    isMock: mocks.has(inner.text),
  };
}

/** Milliseconds of a duration written out: `2 * time.Second`, `time.Duration(5) * time.Microsecond`, `100` (nanoseconds). Null for anything else. */
export function durationMs(node: SyntaxNode | undefined, time: (name: string) => boolean): number | null {
  const strip = (at: SyntaxNode | null | undefined): SyntaxNode | null => (at?.type === 'parenthesized_expression' ? strip(at.namedChildren[0]) : at ?? null);
  /** A plain number, or `time.Duration(n)`. */
  const count = (at: SyntaxNode | null): number | null => {
    const inner = strip(at);
    if (inner?.type === 'int_literal' || inner?.type === 'float_literal') return Number(inner.text.replace(/_/g, ''));
    const args = inner?.type === 'call_expression' || inner?.type === 'type_conversion_expression' ? inner.namedChildren.at(-1)?.namedChildren ?? [] : [];
    return args.length === 1 ? count(args[0]!) : null;
  };
  const unit = (at: SyntaxNode | null): number | null => {
    const inner = strip(at);
    return inner?.type === 'selector_expression' && time(inner.childForFieldName('operand')?.text ?? '') ? DURATIONS[inner.childForFieldName('field')?.text ?? ''] ?? null : null;
  };
  const value = strip(node);
  if (!value) return null;
  if (unit(value) !== null) return unit(value);
  if (count(value) !== null) return count(value)! / 1e6;
  if (value.type !== 'binary_expression' || value.childForFieldName('operator')?.text !== '*') return null;
  const [left, right] = [value.childForFieldName('left'), value.childForFieldName('right')];
  const product = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : a * b);
  return product(count(left), unit(right)) ?? product(unit(left), count(right));
}

/** Reads one body. `skip` holds the subtest closures that are tests of their own. */
export function readBody(fn: SyntaxNode, scope: Scope, skip: ReadonlySet<number> = new Set(), outerT: ReadonlySet<string> = new Set()): BodyFacts {
  const facts: BodyFacts = { assertions: [], waits: [], mocks: [], held: [], releases: [], skip: null, parallel: false, table: null };
  const body = fn.childForFieldName('body');
  if (!body) return facts;
  const pkg = (node: SyntaxNode | undefined): string | null => (node?.type === 'identifier' ? scope.file.packageOf(node.text) : null);
  const isTime = (name: string): boolean => scope.file.packageOf(name) === TIME_PACKAGE;

  // Every `*testing.T` and `testing.TB` parameter in the body and around it, the variables made by `assert.New(t)`, and tables written out.
  const tNames = new Set([...outerT, ...tNamesOf(fn, scope)]);
  const checkers = new Map<string, string>();
  const tables = new Map(scope.file.tables);
  const mockNames = new Set<string>();
  for (const declaration of body.descendantsOfType(['short_var_declaration', 'var_spec'])) {
    const short = declaration!.type === 'short_var_declaration';
    const left = short ? declaration!.childForFieldName('left')?.namedChildren ?? [] : declaration!.childrenForFieldName('name').filter((name) => name !== null);
    const right = declaration!.childForFieldName(short ? 'right' : 'value')?.namedChildren ?? [];
    if (left.length !== 1 || right.length !== 1) continue;
    const value = right[0]!;
    if (value.type === 'composite_literal') tables.set(left[0]!.text, value);
    const made = value.type === 'call_expression' ? selectorOf(value) : null;
    const from = made && pkg(made.operand);
    if (made?.field === CHECKER_FACTORY && (from === 'assert' || from === STOPPING_PACKAGE)) checkers.set(left[0]!.text, from);
  }
  const helpers = localHelpers(fn, scope, tNames);
  const isHelper = (name: string): boolean => scope.isHelper(name) || helpers.has(name);

  // `want := got`, with neither name assigned again: `want` is `got`, so a check of one against the other checks nothing.
  const assigned = new Map<string, number>();
  for (const node of body.descendantsOfType(['short_var_declaration', 'assignment_statement', 'inc_statement', 'dec_statement'])) {
    const left = node!.childForFieldName('left') ?? node!.namedChildren[0];
    for (const name of left?.type === 'expression_list' ? left.namedChildren : left ? [left] : []) assigned.set(name.text, (assigned.get(name.text) ?? 0) + 1);
  }
  const aliases = new Map<string, SyntaxNode>();
  for (const declaration of body.descendantsOfType('short_var_declaration')) {
    const [left, right] = [declaration!.childForFieldName('left')!.namedChildren, declaration!.childForFieldName('right')!.namedChildren];
    if (left.length === 1 && right.length === 1 && right[0]!.type === 'identifier' && assigned.get(left[0]!.text) === 1 && (assigned.get(right[0]!.text) ?? 0) <= 1) aliases.set(left[0]!.text, right[0]!);
  }
  const operandOf = (node: SyntaxNode): NExpr => {
    const source = node.type === 'identifier' ? aliases.get(node.text) : undefined;
    return source ? { ...exprOf(source, mockNames), text: clipText(node.text) } : exprOf(node, mockNames);
  };

  const isT = (node: SyntaxNode | null | undefined): boolean => {
    if (node?.type === 'identifier') return tNames.has(node.text);
    // `s.T()` in a testify suite.
    return node?.type === 'call_expression' && selectorOf(node)?.field === SUITE_T && argsOf(node).length === 0;
  };
  /** A func literal that always runs where it stands: a subtest, a cleanup, a deferred or called closure. */
  const alwaysRuns = (literal: SyntaxNode): boolean => {
    const parent = literal.parent!;
    if (parent.type === 'call_expression' && same(parent.childForFieldName('function'), literal)) return parent.parent?.type !== 'go_statement';
    const call = parent.type === 'argument_list' ? parent.parent : null;
    const field = call ? selectorOf(call)?.field : undefined;
    return field === RUN_METHOD || field === CLEANUP_METHOD;
  };
  /** True when the loop runs at least once: over a table written out with rows, `range 3`, or `i := 0; i < 3`. */
  const loopRuns = (loop: SyntaxNode): boolean => rowsOfLoop(loop) !== null;
  const rowsOfLoop = (loop: SyntaxNode): number | null => {
    const range = loop.namedChildren.find((node) => node.type === 'range_clause');
    if (range) {
      const over = range.childForFieldName('right');
      const table = over?.type === 'composite_literal' ? over : over?.type === 'identifier' ? tables.get(over.text) : undefined;
      const rows = table ? rowsOf(table) : over?.type === 'int_literal' ? Number(over.text) : 0;
      return rows > 0 ? rows : null;
    }
    const clause = loop.namedChildren.find((node) => node.type === 'for_clause');
    const condition = clause?.childForFieldName('condition');
    const start = clause?.childForFieldName('initializer')?.childForFieldName('right')?.text;
    const limit = condition?.childForFieldName('right');
    return start === '0' && condition?.childForFieldName('operator')?.text === '<' && limit?.type === 'int_literal' && Number(limit.text) > 0 ? Number(limit.text) : null;
  };

  /**
   * Whether a node runs only on some paths through the body. For a fail call, the first `if`,
   * `switch` or `select` around it is the check, not a condition: `checkIf` is that `if`.
   */
  const guardOf = (node: SyntaxNode, isCheck: boolean): { guarded: boolean; checkIf: SyntaxNode | null; direct: SyntaxNode | null } => {
    let used = !isCheck;
    let checkIf: SyntaxNode | null = null;
    let direct: SyntaxNode | null = null;
    for (let at: SyntaxNode = node; at.parent && !same(at, body); at = at.parent!) {
      const parent = at.parent;
      if (parent.type === 'if_statement' && !same(parent.childForFieldName('condition'), at) && !same(parent.childForFieldName('initializer'), at)) {
        // `if a { t.Fatal() } else if b { t.Error() }` is one check.
        let top = parent;
        while (top.parent?.type === 'if_statement' && same(top.parent.childForFieldName('alternative'), top)) top = top.parent;
        // An `if` that fails on every branch only picks the message: the check is around it.
        if (failsEverywhere(top)) {
          checkIf ??= top;
          direct ??= parent;
          at = top;
          continue;
        }
        if (used) return { guarded: true, checkIf, direct };
        used = true;
        checkIf = top;
        direct = parent;
        at = top;
        continue;
      }
      if (CASES.has(parent.type)) {
        if (used) return { guarded: true, checkIf, direct };
        used = true;
      } else if (parent.type === 'for_statement' && !loopRuns(parent)) return { guarded: true, checkIf, direct };
      else if (parent.type === 'func_literal' && !alwaysRuns(parent)) return { guarded: true, checkIf, direct };
      else if (parent.type === 'go_statement') return { guarded: true, checkIf, direct };
      else if (parent.type === 'binary_expression' && ['&&', '||'].includes(parent.childForFieldName('operator')?.text ?? '') && same(parent.childForFieldName('right'), at)) {
        return { guarded: true, checkIf, direct };
      }
    }
    return { guarded: false, checkIf, direct };
  };
  const failsIn = (block: SyntaxNode | null): boolean => !!block && block.descendantsOfType('call_expression').some((call) => {
    const sel = selectorOf(call!);
    return sel !== null && isT(sel.operand) && sel.field in FAIL_METHODS;
  });
  const failsEverywhere = (chain: SyntaxNode): boolean => {
    for (let at: SyntaxNode | null = chain; at; at = at.childForFieldName('alternative')) {
      if (!failsIn(at.childForFieldName('consequence'))) return false;
      const next = at.childForFieldName('alternative');
      if (next?.type === 'block') return failsIn(next);
      if (!next) return false;
    }
    return false;
  };
  /** False after a statement in the same block, or a block around it, that always stops the body. */
  const reachable = (node: SyntaxNode): boolean => {
    for (let at: SyntaxNode = node; at.parent && !same(at, body); at = at.parent!) {
      if (at.parent.type !== 'statement_list') continue;
      for (let before: SyntaxNode | null = at.previousNamedSibling; before; before = before.previousNamedSibling) if (stops(before)) return false;
    }
    return true;
  };
  const stops = (statement: SyntaxNode): boolean => {
    if (statement.type === 'return_statement') return true;
    const call = statement.type === 'expression_statement' ? statement.namedChildren[0] : null;
    if (call?.type !== 'call_expression') return false;
    const fn = call.childForFieldName('function')!;
    const sel = selectorOf(call);
    if (sel && isT(sel.operand)) return FAIL_METHODS[sel.field]?.stops === true;
    const from = sel ? pkg(sel.operand) : null;
    // `require.Fail` and `FailNow` of either package stop the test when they run.
    if (sel && (from === 'assert' || from === STOPPING_PACKAGE)) return (STOPPING_CHECKS as readonly string[]).includes(sel.field) && (sel.field !== 'Fail' || from === STOPPING_PACKAGE);
    return (STOP_CALLS as readonly string[]).includes(sel ? `${from ?? sel.operand.text}.${sel.field}` : fn.text);
  };
  /** An equality check of an HTTP status: `resp.StatusCode` against `http.StatusCreated` or `201`. */
  const statusOf = (actual: SyntaxNode | undefined, expected: SyntaxNode | undefined): number[] | null => {
    if (actual?.type !== 'selector_expression' || !(STATUS_FIELDS as readonly string[]).includes(actual.childForFieldName('field')?.text ?? '')) return null;
    const code = expected?.type === 'int_literal' ? Number(expected.text) : expected?.type === 'selector_expression' ? HTTP_STATUS[expected.childForFieldName('field')?.text ?? ''] : undefined;
    return code !== undefined && code >= 100 && code < 600 ? [code] : null;
  };
  const push = (node: SyntaxNode, base: Omit<GoAssertion, 'span' | 'text' | 'guarded' | 'reachable' | 'awaited' | 'soft' | 'viaHelper' | 'complete'> & { complete?: boolean; viaHelper?: string | null }, isFail: boolean): void => {
    const { guarded, checkIf } = guardOf(node, isFail);
    const at = isFail && checkIf ? checkIf : node;
    const shown = isFail && checkIf ? `if ${checkIf.childForFieldName('condition')?.text ?? ''} { ${node.text} }` : node.text;
    facts.assertions.push({
      span: spanOfNode(at), text: clipText(shown), soft: false, awaited: 'not-needed', complete: true, viaHelper: null, ...base, guarded, reachable: reachable(node),
    });
  };

  /** `if got != want { t.Errorf(...) }`: the operands and the kind come from the condition. The check is the opposite of the condition that fails. */
  const failCall = (call: SyntaxNode): void => {
    // The condition is that of the `if` right around the call, also in an `else if`.
    const { direct } = guardOf(call, true);
    let condition = direct?.childForFieldName('condition') ?? null;
    // In the `if` the check is the opposite of the condition. In the `else` it is the condition itself.
    let holds = direct !== null && !isWithin(call, direct.childForFieldName('consequence')!);
    for (;;) {
      if (condition?.type === 'parenthesized_expression') condition = condition.namedChildren[0] ?? null;
      else if (condition?.type === 'unary_expression' && condition.childForFieldName('operator')?.text === '!') {
        condition = condition.childForFieldName('operand');
        holds = !holds;
      } else break;
    }
    let base: Parameters<typeof push>[1] = { kind: 'fail-call', library: 'testing', actual: null, expected: null, matcher: selectorOf(call)?.field ?? null, negated: false, errorCheck: false };
    const comparison = condition?.type === 'binary_expression' ? COMPARISONS[condition.childForFieldName('operator')?.text ?? ''] : undefined;
    const errorCall = condition?.type === 'call_expression' ? selectorOf(condition) : null;
    if (condition && comparison) {
      const operator = holds ? condition.childForFieldName('operator')!.text : comparison.opposite;
      const checked = COMPARISONS[operator]!;
      const [left, right] = [condition.childForFieldName('left')!, condition.childForFieldName('right')!];
      const nullCheck = right.type === 'nil';
      const isError = /err/i.test(left.text);
      // `if err == nil { t.Fatal(...) }` and `if err != ErrNotFound { ... }` check that the code fails, and how.
      const expectsError = (nullCheck && isError && operator === '!=') || ERROR_SENTINEL.test(right.text);
      const status = checked.kind === 'equality' && operator === '==' ? statusOf(left, right) : null;
      base = {
        ...base, actual: operandOf(left), expected: nullCheck ? null : operandOf(right), kind: expectsError ? 'throws' : nullCheck ? 'nullness' : status ? 'status' : checked.kind,
        negated: operator === '!=', ...(checked.operator ? { operator: checked.operator } : {}), errorCheck: nullCheck && operator === '==' && isError, ...(status ? { statusCodes: status } : {}),
      };
    } else if (condition && errorCall && (ERROR_MATCHERS as readonly string[]).includes(`${pkg(errorCall.operand)}.${errorCall.field}`)) {
      const [actual, expected] = argsOf(condition);
      base = { ...base, kind: 'throws', actual: actual ? operandOf(actual) : null, expected: expected ? operandOf(expected) : null, negated: !holds };
    } else if (condition) {
      // `if !ok { t.Fatal(...) }` checks that ok is true.
      base = { ...base, kind: 'truthiness', actual: operandOf(condition), negated: !holds };
    }
    push(call, base, true);
  };

  /** A testify check. `offset` is 1 when the first argument is `t`. */
  const testifyCheck = (call: SyntaxNode, name: string, offset: number): void => {
    const check = TESTIFY_CHECKS[name] ?? TESTIFY_CHECKS[name.replace(/f$/, '')];
    if (!check) return;
    const args = argsOf(call).slice(offset);
    let [actual, expected] = check.operands === 0 ? [undefined, undefined] : check.expectedAt !== undefined ? [args[0], args[check.expectedAt]]
      : check.operands >= 2 ? (check.expectedFirst ? [args[1], args[0]] : [args[0], args[1]]) : [args[0], undefined];
    let { kind, operator } = check as { kind: GoAssertion['kind']; operator?: GoAssertion['operator'] };
    let negated = check.negated === true;
    // `assert.True(t, len(x) >= 0)` checks a comparison.
    const inner = actual?.type === 'parenthesized_expression' ? actual.namedChildren[0] : actual;
    const comparison = kind === 'truthiness' && inner?.type === 'binary_expression' ? COMPARISONS[inner.childForFieldName('operator')?.text ?? ''] : undefined;
    if (inner && comparison) {
      const written = inner.childForFieldName('operator')!.text;
      const checked = COMPARISONS[negated ? comparison.opposite : written]!;
      [actual, expected, kind, operator, negated] = [inner.childForFieldName('left')!, inner.childForFieldName('right')!, checked.kind, checked.operator, (negated ? comparison.opposite : written) === '!='];
    }
    const status = kind === 'equality' && !negated ? statusOf(actual, expected) : null;
    if (status) kind = 'status';
    push(call, {
      ...(status ? { statusCodes: status } : {}), kind, library: 'testify', matcher: name, negated, ...(operator ? { operator } : {}), actual: actual ? operandOf(actual) : null, expected: expected ? operandOf(expected) : null,
      errorCheck: name.startsWith('NoError'), ...(kind === 'status' && expected?.type === 'int_literal' ? { statusCodes: [Number(expected.text)] } : {}),
    }, false);
    if ((CONDITION_WAITS as readonly string[]).includes(name.replace(/f$/, ''))) facts.waits.push({ span: spanOfNode(call), text: clipText(call.text), kind: 'condition', ms: null });
  };

  /** A chain of calls: `m.EXPECT().Get(x).Return(y).AnyTimes()` as the names from the inside out, and the root. */
  const chainOf = (call: SyntaxNode): { names: string[]; calls: SyntaxNode[] } => {
    const names: string[] = [];
    const calls: SyntaxNode[] = [];
    for (let at: SyntaxNode | null = call; at?.type === 'call_expression';) {
      const sel = selectorOf(at);
      if (!sel) break;
      names.unshift(sel.field);
      calls.unshift(at);
      at = sel.operand;
    }
    return { names, calls };
  };
  const mockChain = (call: SyntaxNode): void => {
    const { names, calls } = chainOf(call);
    const expect = names.indexOf(GOMOCK_EXPECT);
    const stub = names.indexOf(MOCK_STUB);
    const replies = names.some((name) => (MOCK_REPLIES as readonly string[]).includes(name));
    const target = expect >= 0 ? names[expect + 1] : stub === 0 ? stringOf(argsOf(calls[0]!)[0]) : null;
    if (!target) return;
    const root = selectorOf(calls[0]!)!.operand;
    mockNames.add(root.text);
    facts.mocks.push({ span: spanOfNode(call), text: clipText(call.text), kind: 'function', target, targetsSubject: null, passthrough: false, stubbedReturn: replies, fulfillsAllNetwork: false });
    // A gomock expectation fails the test when the call never happens, unless it may happen any number of times.
    if (expect >= 0 && !names.some((name) => (OPTIONAL_CALLS as readonly string[]).includes(name))) {
      push(call, { kind: 'mock-call', library: 'gomock', matcher: GOMOCK_EXPECT, negated: false, actual: exprOf(root, mockNames), expected: null, errorCheck: false }, false);
    }
  };

  const tokenOf = (node: SyntaxNode | undefined): string | null => {
    if (!node) return null;
    const text = node.text.replace(/\.Name\(\)$/, '');
    return scope.receiver && text.startsWith(`${scope.receiver}.`) ? `<recv>${text.slice(scope.receiver.length)}` : text;
  };
  /** Inside a `defer` or a `t.Cleanup` closure: what runs there gives things back. */
  const inCleanup = (node: SyntaxNode): boolean => {
    for (let at = node.parent; at && !same(at, body); at = at.parent) {
      if (at.type === 'defer_statement') return true;
      if (at.type === 'func_literal' && at.parent?.type === 'argument_list' && selectorOf(at.parent.parent!)?.field === CLEANUP_METHOD) return true;
    }
    return false;
  };
  const resource = (call: SyntaxNode, name: string): void => {
    const kind = RESOURCE_CALLS[name]!;
    if (name === ENV_SET) {
      const key = `env:${stringOf(argsOf(call)[0]) ?? argsOf(call)[0]?.text ?? ''}`;
      if (inCleanup(call)) facts.releases.push(key);
      else facts.held.push({ resource: made(call, kind, false), token: key });
      return;
    }
    const statement = call.parent?.type === 'expression_list' ? call.parent.parent : null;
    const left = statement && ['short_var_declaration', 'assignment_statement'].includes(statement.type) ? statement.childForFieldName('left')?.namedChildren[0] : undefined;
    facts.held.push({ resource: made(call, kind, false), token: left && left.text !== '_' ? tokenOf(left) : null });
  };
  const made = (call: SyntaxNode, kind: NResource['kind'], autoManaged: boolean): NResource => ({
    span: spanOfNode(call), text: clipText(call.text), kind, acquiredIn: 'test', released: autoManaged, autoManaged,
  });

  const visitCall = (call: SyntaxNode): void => {
    const fn = call.childForFieldName('function')!;
    const sel = selectorOf(call);
    if (!sel) {
      if (fn.type === 'identifier' && isHelper(fn.text)) push(call, { kind: 'other', library: 'helper', matcher: null, negated: false, actual: null, expected: null, viaHelper: fn.text, errorCheck: false }, false);
      return;
    }
    const { operand, field } = sel;
    const from = pkg(operand);
    const args = argsOf(call);
    if (isT(operand)) {
      if (field in FAIL_METHODS) failCall(call);
      else if ((SKIP_METHODS as readonly string[]).includes(field)) {
        const { guarded } = guardOf(call, false);
        facts.skip ??= { unconditional: !guarded, conditional: guarded, reason: stringOf(args[0]) };
      } else if (field === PARALLEL_METHOD && !guardOf(call, false).guarded) facts.parallel = true;
      // `t.Run(name, tc.test)`: the subtest is a function of its own.
      else if (field === RUN_METHOD && ['identifier', 'selector_expression'].includes(args[1]?.type ?? '')) {
        const name = args[1]!.type === 'identifier' ? args[1]!.text : args[1]!.childForFieldName('field')?.text ?? '';
        if (isHelper(name)) push(call, { kind: 'other', library: 'helper', matcher: null, negated: false, actual: null, expected: null, viaHelper: name, errorCheck: false }, false);
      } else if (field in AUTO_MANAGED) facts.held.push({ resource: made(call, AUTO_MANAGED[field as keyof typeof AUTO_MANAGED], true), token: null });
      return;
    }
    if (from === 'assert' || from === STOPPING_PACKAGE) testifyCheck(call, field, 1);
    else if (operand.type === 'identifier' && checkers.has(operand.text)) testifyCheck(call, field, 0);
    else if (operand.type === 'call_expression' && (SUITE_CHECKERS as readonly string[]).includes(selectorOf(operand)?.field ?? '') && argsOf(operand).length === 0) testifyCheck(call, field, 0);
    else if (scope.receiver !== null && operand.text === scope.receiver && field in TESTIFY_CHECKS) testifyCheck(call, field, 0);
    else if (field in MOCK_CHECKS && isT(args[0])) {
      // `mock.AssertExpectationsForObjects(t, a, b)` names the mocks after `t`.
      const target = from !== null ? args[1] : operand;
      push(call, { kind: 'mock-call', library: 'testify-mock', matcher: field, negated: MOCK_CHECKS[field]!.negated === true, actual: target ? exprOf(target, mockNames) : null, expected: null, errorCheck: false }, false);
    } else if (from === TIME_PACKAGE && field === SLEEP_CALL) sleep(call, args[0]);
    else if (from !== null && `${from}.${field}` in RESOURCE_CALLS) resource(call, `${from}.${field}`);
    else if (from !== null && (RELEASE_CALLS as readonly string[]).includes(`${from}.${field}`)) {
      const key = stringOf(args[0]);
      facts.releases.push(field === 'Unsetenv' ? `env:${key ?? args[0]?.text ?? ''}` : tokenOf(args[0]) ?? '');
    } else if ((RELEASE_METHODS as readonly string[]).includes(field)) facts.releases.push(tokenOf(operand)!);
    // A helper of the suite (`s.assertTotal(...)`) or of a package of the project (`testutil.AssertJSON(t, ...)`).
    else if ((from !== null || operand.text === scope.receiver) && isHelper(field)) {
      push(call, { kind: 'other', library: 'helper', matcher: null, negated: false, actual: null, expected: null, viaHelper: field, errorCheck: false }, false);
    }
  };
  /** A sleep of the test itself. A sleep inside a handler or a goroutine the test starts is what that code does, not a wait of the test. */
  const sleep = (call: SyntaxNode, amount: SyntaxNode | undefined): void => {
    for (let at = call.parent; at && !same(at, body); at = at.parent) if (at.type === 'func_literal' && !alwaysRuns(at)) return;
    facts.waits.push({ span: spanOfNode(call), text: clipText(call.text), kind: 'fixed-sleep', ms: durationMs(amount, isTime) });
  };

  const found: { loop: { node: SyntaxNode; runs: boolean; cases: number | null } | null } = { loop: null };
  const walk = (node: SyntaxNode): void => {
    if (skip.has(node.id)) return;
    if (node.type === 'call_expression') {
      // A chain is read once, from its outermost call.
      const chained = node.parent?.type === 'selector_expression' && node.parent.parent?.type === 'call_expression';
      if (!chained) mockChain(node);
      visitCall(node);
    } else if (node.type === 'unary_expression' && node.parent?.type === 'expression_statement' && node.childForFieldName('operator')?.text === '<-') {
      // `<-time.After(d)` on its own is a sleep. In a `select` it is a timeout.
      const inner = node.childForFieldName('operand');
      const sel = inner?.type === 'call_expression' ? selectorOf(inner) : null;
      if (sel && pkg(sel.operand) === TIME_PACKAGE && sel.field === AFTER_CALL) sleep(inner!, argsOf(inner!)[0]);
    } else if (node.type === 'selector_expression' && node.parent?.type !== 'call_expression' && (RELEASE_METHODS as readonly string[]).includes(node.childForFieldName('field')?.text ?? '')) {
      // `t.Cleanup(srv.Close)` and `defer` of a method value.
      facts.releases.push(tokenOf(node.childForFieldName('operand') ?? undefined)!);
    } else if (node.type === 'for_statement' && !found.loop) {
      const runs = node.descendantsOfType('call_expression').some((call) => selectorOf(call!)?.field === RUN_METHOD && isT(selectorOf(call!)!.operand));
      if (runs || loopRuns(node)) found.loop = { node, runs, cases: rowsOfLoop(node) };
    }
    for (const child of node.namedChildren) walk(child);
  };
  walk(body);
  // The first loop over rows makes a table test when each row is checked: a subtest per row, or a check of a value, not only "no error".
  if (found.loop) {
    const { node, runs, cases } = found.loop;
    const inside = (span: NAssertion['span']): boolean => node.startPosition.row < span.startLine && span.endLine <= node.endPosition.row + 1;
    if (runs || facts.assertions.some((assertion) => !assertion.errorCheck && !assertion.guarded && inside(assertion.span))) facts.table = { cases };
  }
  return facts;
}

const isWithin = (node: SyntaxNode, outer: SyntaxNode): boolean => node.startIndex >= outer.startIndex && node.endIndex <= outer.endIndex;

/**
 * Closures a body keeps in a variable and calls like a helper: `check := func(t *testing.T, got Order) { ... }`.
 * Like a helper of the file, one counts when it checks something other than "no error".
 */
export function localHelpers(fn: SyntaxNode, scope: Scope, outerT: ReadonlySet<string> = tNamesOf(fn, scope)): Set<string> {
  const found = new Set<string>();
  for (const declaration of fn.childForFieldName('body')?.descendantsOfType('short_var_declaration') ?? []) {
    const [left, right] = [declaration!.childForFieldName('left')!.namedChildren, declaration!.childForFieldName('right')!.namedChildren];
    if (left.length === 1 && right.length === 1 && right[0]!.type === 'func_literal') {
      if (readBody(right[0]!, scope, new Set(), outerT).assertions.some((assertion) => !assertion.errorCheck)) found.add(left[0]!.text);
    }
  }
  return found;
}

/** The names of the `*testing.T` and `testing.TB` parameters of a function and of the closures in it. */
export function tNamesOf(fn: SyntaxNode, scope: Scope): Set<string> {
  const names = new Set<string>();
  for (const parameter of fn.descendantsOfType('parameter_declaration')) {
    const type = parameter!.childForFieldName('type');
    const named = type?.type === 'pointer_type' ? type.namedChildren[0] : type;
    const testing = named?.type === 'qualified_type' && scope.file.packageOf(named.childForFieldName('package')?.text ?? '') === TESTING_PACKAGE;
    if (testing && (T_TYPES as readonly string[]).includes(named.childForFieldName('name')?.text ?? '')) {
      for (const name of parameter!.childrenForFieldName('name')) if (name) names.add(name.text);
    }
  }
  return names;
}
