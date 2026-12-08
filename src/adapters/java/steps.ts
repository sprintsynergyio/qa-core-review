// Java: Cucumber-JVM step definitions (SPEC.md Section 9.4), for the Gherkin adapter: methods
// annotated `@Given("I add {int} items")` or `@Then("^the total is (\\d+)$")`, and the lambdas of
// `io.cucumber.java8`.
import { spanOfNode } from '../../parse/positions.js';
import type { AdapterContext, ParsedFile, StepDefinition } from '../types.js';
import { readBody } from './assertions.js';
import { detectJavaFrameworks } from './frameworks.js';
import { collectJavaHelpers, fileContext, methodContext } from './helpers.js';
import { readImports } from './normalize.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import { annotationsOf, dottedName, elementsOf, statementsOf, stringValue } from './syntax.js';
import { CUCUMBER_PACKAGE, STEP_ANNOTATIONS, STEP_LAMBDAS, STEP_LAMBDA_PACKAGE, STEP_PENDING_EXCEPTION, STEP_REGEX_END, STEP_REGEX_START } from './vocab.js';

export function javaStepDefinitions(parsed: ParsedFile, ctx: AdapterContext): StepDefinition[] {
  if (!parsed.tree) return [];
  const root = parsed.tree.rootNode;
  const frameworks = detectJavaFrameworks(parsed.file);
  const names = readImports(root, frameworks.runner);
  if (!names.imports.some((entry) => entry.source.startsWith(`${CUCUMBER_PACKAGE}.`))) return [];
  const isStep = (written: string | null): boolean => STEP_ANNOTATIONS.includes(names.resolve(written, (name) => STEP_ANNOTATIONS.includes(name)) ?? '');
  const found: Array<{ method: SyntaxNode; at: SyntaxNode; body: SyntaxNode; pattern: string; unknown?: boolean }> = root.descendantsOfType('method_declaration').flatMap((method) => (method ? annotationsOf(method)
    .filter((annotation) => isStep(dottedName(annotation.childForFieldName('name'))))
    .flatMap((annotation) => {
      const value = elementsOf(annotation).get('value');
      const body = method.childForFieldName('body');
      // A pattern held in a constant is kept as unknown: it might match any step.
      return !value || !body ? [] : [{ method, at: annotation, body, pattern: stringValue(value) ?? value.text, unknown: stringValue(value) === null }];
    }) : []));
  // Cucumber-JVM lambdas, in the constructor of a class that implements `io.cucumber.java8.En`: `Given("...", (Integer n) -> { ... })`.
  if (names.imports.some((entry) => entry.source.startsWith(STEP_LAMBDA_PACKAGE))) {
    for (const call of root.descendantsOfType('method_invocation')) {
      const args = statementsOf(call?.childForFieldName('arguments'));
      const lambda = args.at(-1);
      const pattern = stringValue(args[0]);
      const body = lambda?.type === 'lambda_expression' ? lambda.childForFieldName('body') : null;
      if (!call || call.childForFieldName('object') || !(STEP_LAMBDAS as readonly string[]).includes(call.childForFieldName('name')?.text ?? '') || pattern === null || !body) continue;
      found.push({ method: lambda!, at: call, body, pattern });
    }
  }
  if (found.length === 0) return [];
  const shared = fileContext(root, frameworks, names);
  const local = new Set(collectJavaHelpers(root, parsed.file.path, shared).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  return found.map(({ method, at, body, pattern, unknown }) => {
    const pending = body.descendantsOfType('object_creation_expression').some((node) => dottedName(node?.childForFieldName('type'))?.endsWith(STEP_PENDING_EXCEPTION) ?? false);
    // `throw new PendingException()` marks the step as not written. It is not a check.
    const assertions = readBody(body, { ...methodContext(method, shared), isHelper }).assertions
      .filter((assertion) => !(assertion.library === 'throw' && assertion.text.includes(STEP_PENDING_EXCEPTION)));
    const regex = pattern.startsWith(STEP_REGEX_START) || pattern.endsWith(STEP_REGEX_END);
    return {
      pattern, kind: unknown ? 'unknown' : regex ? 'regex' : 'cucumber-expression', flags: '', keyword: null, language: parsed.file.language, file: parsed.file.path,
      span: spanOfNode(at), assertions, pending,
    };
  });
}
