// JS/TS: Cucumber.js and playwright-bdd step definitions (SPEC.md Section 9.4), for the Gherkin
// adapter: `Given('text {string}', async function (name) { ... })`, `When(/^regex$/, ...)`, and the
// playwright-bdd decorator `@Given('text')` on a method.
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import type { AdapterContext, ParsedFile, StepDefinition } from '../types.js';
import { readBody } from './assertions.js';
import { learnNames } from './expr.js';
import { detectJsFrameworks } from './frameworks.js';
import { collectJsHelpers, fileContext } from './helpers.js';
import { readImports } from './normalize.js';
import { argumentsOf, isFunction, stringValue } from './syntax.js';
import { STEP_DEFINERS, STEP_PENDING } from './vocab.js';

/** The pattern of a step: a string, a template with no `${...}`, or a regular expression literal. */
function patternOf(node: SyntaxNode | undefined): Pick<StepDefinition, 'pattern' | 'kind' | 'flags'> | null {
  if (node?.type === 'regex') return { pattern: node.childForFieldName('pattern')?.text ?? '', kind: 'regex', flags: node.childForFieldName('flags')?.text ?? '' };
  const text = node && !(node.type === 'template_string' && node.text.includes('${')) ? stringValue(node) : null;
  return text === null ? null : { pattern: text, kind: 'cucumber-expression', flags: '' };
}

export function jsStepDefinitions(parsed: ParsedFile, ctx: AdapterContext): StepDefinition[] {
  if (!parsed.tree) return [];
  const root = parsed.tree.rootNode;
  const calls = root.descendantsOfType('call_expression').flatMap((call) => {
    const callee = call?.childForFieldName('function');
    const args = call ? argumentsOf(call) : [];
    const pattern = patternOf(args[0]);
    // playwright-bdd decorators: `@Given('...')` on a method of a page object class.
    let fn = call?.parent?.type === 'decorator' ? call.parent.nextNamedSibling : args.length > 1 ? args.at(-1) : undefined;
    while (fn?.type === 'decorator') fn = fn.nextNamedSibling;
    const usable = isFunction(fn) || (fn?.type === 'method_definition' && call?.parent?.type === 'decorator');
    // A pattern that is not written out (a constant, a template with `${...}`) is kept as unknown: it might match any step.
    return call && callee?.type === 'identifier' && (STEP_DEFINERS as readonly string[]).includes(callee.text) && args[0] && usable
      ? [{ call, pattern: pattern ?? { pattern: args[0].text, kind: 'unknown' as const, flags: '' }, fn: fn! }] : [];
  });
  if (calls.length === 0) return [];
  const shared = fileContext(root, detectJsFrameworks(parsed.file), readImports(root).imports, new Set(calls.map(({ fn }) => fn.id)));
  const local = new Set(collectJsHelpers(root, parsed.file.path, shared).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  return calls.map(({ call, pattern, fn }) => {
    const body = fn.childForFieldName('body')!;
    const env = { ...shared.env, locators: new Set(shared.env.locators), counts: new Set(shared.env.counts), mocks: new Set(shared.env.mocks) };
    learnNames(fn, env);
    const pending = body.descendantsOfType('return_statement').some((node) => stringValue(node?.namedChildren[0] ?? null) === STEP_PENDING);
    return {
      ...pattern, keyword: null, language: parsed.file.language, file: parsed.file.path, span: spanOfNode(call),
      assertions: readBody(body, { ...shared, env, isHelper }).assertions, pending,
    };
  });
}
