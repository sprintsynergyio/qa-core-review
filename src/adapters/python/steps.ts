// Python: behave and pytest-bdd step definitions (SPEC.md Section 9.4), for the Gherkin adapter:
// `@given('the {user} logs in')`, `@then(parsers.parse('the badge shows {count:d}'))`,
// `@when(parsers.re(r'...'))`, and behave's `use_step_matcher('re')` for the definitions after it.
import { spanOfNode } from '../../parse/positions.js';
import type { SyntaxNode } from '../../parse/treesitter.js';
import type { AdapterContext, ParsedFile, StepDefinition } from '../types.js';
import { readBody } from './assertions.js';
import { learnNames } from './expr.js';
import { detectPythonFrameworks } from './frameworks.js';
import { collectPythonHelpers, fileContext, isAsync } from './helpers.js';
import { readImports } from './normalize.js';
import { argumentsOf, dottedName, qualify, statementsOf, stringValue } from './syntax.js';
import { STEP_DECORATORS, STEP_MATCHER_CALLS, STEP_MODULES, STEP_PARSERS, STEP_PENDING_ERROR } from './vocab.js';

const lastPart = (name: string | null): string => (name ?? '').slice((name ?? '').lastIndexOf('.') + 1);

export function pythonStepDefinitions(parsed: ParsedFile, ctx: AdapterContext): StepDefinition[] {
  if (!parsed.tree) return [];
  const root = parsed.tree.rootNode;
  const { imports, aliases } = readImports(root);
  const from = (module: string): boolean => imports.some((entry) => entry.source === module || entry.source.startsWith(`${module}.`));
  const pytestBdd = from(STEP_MODULES.pytestBdd);
  if (!pytestBdd && !from(STEP_MODULES.behave)) return [];
  // behave reads a plain string with the matcher set last in the file: `parse` until `use_step_matcher('re')`.
  let matcher: StepDefinition['kind'] = pytestBdd ? 'exact' : 'parse';
  const found: Array<{ decorator: SyntaxNode; definition: SyntaxNode; pattern: string; kind: StepDefinition['kind']; keyword: StepDefinition['keyword'] }> = [];
  for (const statement of statementsOf(root)) {
    const call = statement.type === 'expression_statement' ? statement.namedChildren[0] : null;
    if (call?.type === 'call' && (STEP_MATCHER_CALLS as readonly string[]).includes(lastPart(dottedName(call.childForFieldName('function'))))) {
      matcher = STEP_PARSERS[stringValue(argumentsOf(call).positional[0]) ?? ''] ?? matcher;
      continue;
    }
    const definition = statement.type === 'decorated_definition' ? statement.childForFieldName('definition') : null;
    if (definition?.type !== 'function_definition') continue;
    for (const decorator of statement.namedChildren.filter((node) => node.type === 'decorator')) {
      const use = decorator.namedChildren[0];
      const name = use?.type === 'call' ? lastPart(qualify(dottedName(use.childForFieldName('function')), aliases)).toLowerCase() : '';
      if (!use || !(name in STEP_DECORATORS)) continue;
      const argument = argumentsOf(use).positional[0] ?? argumentsOf(use).keywords.get('name');
      // `parsers.parse('...')`: the parser says how to read the text.
      const parser = argument?.type === 'call' ? STEP_PARSERS[lastPart(dottedName(argument.childForFieldName('function')))] : undefined;
      const pattern = stringValue(argument?.type === 'call' ? argumentsOf(argument).positional[0] : argument);
      if (!argument) continue;
      // A pattern that is not written out (a constant), or read by a parser of its own, is kept as unknown: it might match any step.
      const unknown = pattern === null || (argument.type === 'call' && !parser);
      found.push({ decorator, definition, pattern: unknown ? argument.text : pattern, kind: unknown ? 'unknown' : parser ?? matcher, keyword: STEP_DECORATORS[name]! });
    }
  }
  if (found.length === 0) return [];
  const shared = fileContext(root, detectPythonFrameworks(parsed.file), imports, aliases, new Set(found.map(({ definition }) => definition.id)));
  const local = new Set(collectPythonHelpers(root, parsed.file.path, shared).map((helper) => helper.name));
  const isHelper = (name: string): boolean => local.has(name) || ctx.helperIndex.has(name) || ctx.config.assertionHelpers.includes(name);
  return found.map(({ decorator, definition, pattern, kind, keyword }) => {
    const body = definition.childForFieldName('body')!;
    const env = { ...shared.env, locators: new Set(shared.env.locators), counts: new Set(shared.env.counts), mocks: new Set(shared.env.mocks) };
    learnNames(definition, env);
    const pending = body.descendantsOfType('raise_statement').some((node) => node?.namedChildren[0]?.text.startsWith(STEP_PENDING_ERROR) ?? false);
    // `raise NotImplementedError(...)` marks the step as not written. It is not a check.
    const assertions = readBody(body, { ...shared, env, isHelper }, { async: isAsync(definition) }).assertions
      .filter((assertion) => !(assertion.library === 'raise' && assertion.text.includes(STEP_PENDING_ERROR)));
    return { pattern, kind, flags: '', keyword, language: parsed.file.language, file: parsed.file.path, span: spanOfNode(decorator), assertions, pending };
  });
}
