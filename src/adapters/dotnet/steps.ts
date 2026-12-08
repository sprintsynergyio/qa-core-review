// C#: Reqnroll and SpecFlow step definitions (SPEC.md Section 9.4), for the Gherkin adapter:
// `[Given(@"I sign in as ""(.*)""")]`, `[When("I add {int} items")]`, `[StepDefinition("...")]` on the
// methods of a `[Binding]` class, async ones included.
import { spanOfNode } from '../../parse/positions.js';
import type { AdapterContext, ParsedFile, StepDefinition } from '../types.js';
import { readBody } from './body.js';
import { attributesOf, bodyOf, collectHelpers, detectDotnetFrameworks, fileEnv, readUsings } from './normalize.js';
import { argumentName, copyEnv, learnNames, simpleName, stringValue } from './syntax.js';
import {
  STEP_ATTRIBUTES, STEP_NAMESPACES, STEP_NAME_PARAMETER, STEP_PARAMETER, STEP_PENDING_EXCEPTION, STEP_PENDING_METHOD, STEP_REGEX_END, STEP_REGEX_START,
} from './vocab.js';

/** How the pattern is read: see STEP_PARAMETER. */
function kindOf(pattern: string): StepDefinition['kind'] {
  if (pattern.startsWith(STEP_REGEX_START) || pattern.endsWith(STEP_REGEX_END)) return 'regex';
  return STEP_PARAMETER.test(pattern) ? 'cucumber-expression' : 'regex';
}

/** The step of `[When]` with no text, from the method name: `When_I_add_P0_items` is `I add (.*) items`. */
function fromMethodName(name: string, attribute: string): string {
  const words = name.split('_').filter(Boolean);
  if (words[0]?.toLowerCase() === attribute.toLowerCase()) words.shift();
  return words.map((word) => (STEP_NAME_PARAMETER.test(word) ? '(.*)' : word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join(' ');
}

export function dotnetStepDefinitions(parsed: ParsedFile, ctx: AdapterContext): StepDefinition[] {
  if (!parsed.tree) return [];
  const root = parsed.tree.rootNode;
  const usings = readUsings(root);
  if (!usings.some((entry) => STEP_NAMESPACES.some((home) => entry.source === home || entry.source.startsWith(`${home}.`)))) return [];
  const runner = detectDotnetFrameworks(parsed.file).runner;
  const shared = fileEnv(root);
  const local = new Set(collectHelpers(root, parsed.file.path, runner).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  const nsubstitute = usings.some((entry) => entry.source.startsWith('NSubstitute'));
  const definitions: StepDefinition[] = [];
  for (const method of root.descendantsOfType('method_declaration')) {
    const body = method && bodyOf(method);
    const marks = method ? attributesOf(method).filter((mark) => Object.hasOwn(STEP_ATTRIBUTES, mark.name)) : [];
    if (!method || !body || marks.length === 0) continue;
    const env = copyEnv(shared);
    learnNames(method, env, true);
    const pending = body.descendantsOfType(['invocation_expression', 'object_creation_expression']).some((node) => {
      if (node?.type === 'object_creation_expression') return simpleName(node.childForFieldName('type')) === STEP_PENDING_EXCEPTION;
      const callee = node?.childForFieldName('function');
      return callee?.type === 'member_access_expression' && callee.childForFieldName('name')?.text === STEP_PENDING_METHOD && (node?.childForFieldName('arguments')?.namedChildCount ?? 1) === 0;
    });
    // `throw new PendingStepException()` marks the step as not written. It is not a check.
    const assertions = readBody(body, { env, runner, nsubstitute, isHelper, subject: null, acquiredIn: 'test', restores: false, testIdAttributes: [] }).assertions
      .filter((assertion) => !assertion.text.includes(STEP_PENDING_EXCEPTION));
    for (const mark of marks) {
      const positional = mark.args.filter((arg) => argumentName(arg) === null);
      const written = positional.map((arg) => stringValue(arg)).find((text) => text !== null);
      // A pattern held in a constant is kept as unknown: it might match any step.
      const unknown = written === undefined && positional.length > 0;
      const pattern = unknown ? positional[0]!.text : written ?? fromMethodName(method.childForFieldName('name')?.text ?? '', mark.name);
      definitions.push({
        pattern, kind: unknown ? 'unknown' : written === undefined ? 'regex' : kindOf(pattern), flags: written === undefined && !unknown ? 'i' : '', keyword: STEP_ATTRIBUTES[mark.name]!,
        language: parsed.file.language, file: parsed.file.path, span: spanOfNode(method), assertions, pending,
      });
    }
  }
  return definitions;
}
