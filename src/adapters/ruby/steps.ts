// Ruby: Cucumber-Ruby step definitions (SPEC.md Section 9.4), for the Gherkin adapter:
// `Given('I have {int} items') do |n| ... end` and `When(/^I sign in as (\w+)$/) do |user| ... end`.
import { clipText } from '../../model/build.js';
import type { NAssertion } from '../../model/types.js';
import { spanOfNode } from '../../parse/positions.js';
import type { AdapterContext, ParsedFile, StepDefinition } from '../types.js';
import { readBody } from './body.js';
import { collectRubyHelpers } from './normalize.js';
import { blockBody, callOf, descendants, hasAncestor, stringValue } from './syntax.js';
import { STEP_ASSERTIONS, STEP_DEFINERS, STEP_PENDING } from './vocab.js';

const CONDITIONS = ['if', 'unless', 'while', 'until', 'case', 'conditional', 'if_modifier', 'unless_modifier', 'while_modifier', 'until_modifier', 'rescue'];
const REGEX = /^\/([\s\S]*)\/([a-z]*)$/;

export function rubyStepDefinitions(parsed: ParsedFile, ctx: AdapterContext): StepDefinition[] {
  if (!parsed.tree) return [];
  const root = parsed.tree.rootNode;
  const steps = root.descendantsOfType('call').flatMap((node) => {
    const call = callOf(node);
    const body = blockBody(call?.block);
    if (!call || call.receiver || !(STEP_DEFINERS as readonly string[]).includes(call.method) || !call.block) return [];
    const first = call.args[0];
    const regex = first?.type === 'regex' ? REGEX.exec(first.text) : null;
    const text = first?.type === 'string' ? stringValue(first) : null;
    if (!first) return [];
    // A pattern that is not written out (a constant) is kept as unknown: it might match any step.
    const pattern = regex ? { pattern: regex[1]!, kind: 'regex' as const, flags: regex[2]! } : text !== null ? { pattern: text, kind: 'cucumber-expression' as const, flags: '' } : { pattern: first.text, kind: 'unknown' as const, flags: '' };
    return [{ call, body, pattern }];
  });
  if (steps.length === 0) return [];
  const local = new Set(collectRubyHelpers(root, parsed.file.path).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  const none: ReadonlySet<string> = new Set();
  return steps.map(({ call, body, pattern }) => {
    const assertions = body ? readBody(body, { isHelper, subjectConst: null, subjectNames: none, mockNames: none, restores: false, acquiredIn: 'test' }).assertions : [];
    const calls = body ? descendants(body).filter((node) => node.type === 'call' || node.type === 'identifier').map((node) => ({ node, call: callOf(node) })) : [];
    // Minitest assertions are not part of RSpec, which the body reader knows: they are added here, once each.
    const counted = new Set(assertions.map((assertion) => `${assertion.span.startLine}:${assertion.span.startColumn}`));
    for (const { node, call: inner } of calls) {
      if (!inner || inner.receiver || node.parent?.type === 'call' && node.type === 'identifier' || !STEP_ASSERTIONS.test(inner.method)) continue;
      const span = spanOfNode(node);
      if (counted.has(`${span.startLine}:${span.startColumn}`)) continue;
      const assertion: NAssertion = {
        span, text: clipText(node.text), kind: inner.method.endsWith('_equal') ? 'equality' : 'other', library: 'minitest', actual: null, expected: null, matcher: inner.method,
        negated: inner.method.startsWith('refute'), soft: false, complete: true, awaited: 'not-needed', guarded: hasAncestor(node, body!, (at) => CONDITIONS.includes(at.type)), reachable: true, viaHelper: null,
      };
      assertions.push(assertion);
    }
    const pending = calls.some(({ node, call: inner }) => inner?.receiver === null && inner.method === STEP_PENDING && !(node.type === 'identifier' && node.parent?.type === 'call'));
    return { ...pattern, keyword: null, language: parsed.file.language, file: parsed.file.path, span: spanOfNode(call.node), assertions, pending };
  });
}
