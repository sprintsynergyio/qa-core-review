// Gherkin: from a parsed feature file and the step definitions of its project to the normalized
// model (SPEC.md Section 9.4). Each scenario is a test; its assertions are those of the step
// definitions its steps match, and its steps say how many definitions each one matched.
import { clipText, emptyTest, parseSuppression } from '../../model/build.js';
import { bodyHash, testId } from '../../model/hash.js';
import type { Capability, Modifier, NFile, NStep, NSuite, NSuppression, NTest, Span } from '../../model/types.js';
import type { FrameworkGuess, SourceFile, StepDefinition } from '../types.js';
import { createStepMatcher, type StepMatcher } from './match.js';
import { parseGherkin, type GContainer, type GScenario, type GStep } from './parse.js';
import { TAG_MODIFIERS } from './vocab.js';

/** What the adapter fills in when the step definitions of the project were read. */
export const GHERKIN_CAPABILITIES: Capability[] = ['tests', 'suites', 'modifiers', 'parameterized', 'assertions', 'body-hash', 'linked-steps'];
/** Without step definitions nothing is known about what a scenario checks. */
const WITHOUT_STEPS: Capability[] = ['tests', 'suites', 'modifiers', 'parameterized', 'body-hash'];

const modifiersOf = (tags: readonly string[]): Modifier[] => [...new Set(tags.flatMap((tag) => TAG_MODIFIERS[tag.toLowerCase()] ?? []))];
const NOT_RUN: readonly Modifier[] = ['skip', 'fixme'];

/** `<name>` placeholders of an outline step, filled from one row of its examples. */
function filled(text: string, header: readonly string[], row: readonly string[]): string {
  return text.replace(/<([^<>]+)>/g, (whole, name: string) => (header.includes(name) ? row[header.indexOf(name)] ?? '' : whole));
}

interface Link { matches: StepDefinition[]; unmatched: boolean }

/** The definitions a step matches. An outline step is matched once per examples row, and is unmatched when any row is. */
function link(step: GStep, rows: ReadonlyArray<{ header: readonly string[]; row: readonly string[] }>, matcher: StepMatcher): Link {
  const texts = rows.length === 0 ? [step.text] : [...new Set(rows.map(({ header, row }) => filled(step.text, header, row)))];
  const found = texts.map((text) => matcher.match(text, step.type));
  return { matches: [...new Set(found.flat())], unmatched: found.some((list) => list.length === 0) };
}

export function normalizeGherkin(file: SourceFile, frameworks: FrameworkGuess, definitions: readonly StepDefinition[] | undefined): NFile {
  const doc = parseGherkin(file.text);
  const lines = file.text.split('\n');
  const lineEnd = (line: number): number => (lines[line - 1] ?? '').trimEnd().length + 1;
  const matcher = definitions && definitions.length > 0 ? createStepMatcher(definitions) : null;
  // A pattern that cannot be read might match any step, so no step can be called unmatched and no scenario said to check nothing.
  const linking = matcher && matcher.unreadable.length === 0 ? matcher : null;
  const model: NFile = {
    path: file.path, language: 'gherkin', languageHint: null, adapter: 'gherkin', tier: 2, runner: frameworks.runner, libraries: frameworks.libraries,
    role: 'test', parseStatus: doc.error ? 'failed' : 'ok', capabilities: doc.error ? [] : linking ? [...GHERKIN_CAPABILITIES] : [...WITHOUT_STEPS],
    suites: [], tests: [], fileHooks: [], fileMocks: [], fileResources: [], imports: [], subject: null, suppressions: [],
  };
  const feature = doc.feature;
  model.suppressions = doc.comments.flatMap((comment): NSuppression[] => {
    const suppression = parseSuppression(comment.text, { startLine: comment.line, startColumn: comment.column, endLine: comment.line, endColumn: comment.endColumn });
    // The whole-file form only counts before the feature.
    return suppression && !(suppression.scope === 'file' && feature && comment.line > feature.startLine) ? [suppression] : [];
  });
  if (!feature) return model;

  const spanOf = (from: number, column: number, to: number): Span => ({ startLine: from, startColumn: column, endLine: to, endColumn: lineEnd(to) });
  const stepSpan = (step: GStep): Span => ({ startLine: step.line, startColumn: step.column, endLine: step.line, endColumn: step.endColumn });
  const seen = new Map<string, number>();

  const addScenario = (scenario: GScenario, path: string[], background: readonly GStep[], suites: NSuite[]): void => {
    const title = scenario.name || '(untitled)';
    const fullTitle = [...path, title].join(' > ');
    const occurrence = seen.get(fullTitle) ?? 0;
    seen.set(fullTitle, occurrence + 1);
    const first = scenario.steps[0]?.line ?? scenario.line;
    const test: NTest = {
      ...emptyTest({
        id: testId(file.path, fullTitle, occurrence), title, fullTitle, suitePath: [...path],
        span: spanOf(scenario.startLine, scenario.column, scenario.endLine), bodySpan: spanOf(first, scenario.column, scenario.endLine),
      }),
      kind: 'scenario',
    };
    const running = scenario.examples.filter((examples) => !modifiersOf(examples.tags).some((modifier) => NOT_RUN.includes(modifier)));
    test.modifiers = modifiersOf(scenario.tags);
    // Examples that are all switched off leave nothing to run.
    if (scenario.examples.length > 0 && running.length === 0 && !test.modifiers.includes('skip')) test.modifiers.push('skip');
    if (test.modifiers.some((modifier) => NOT_RUN.includes(modifier))) test.skip = { unconditional: true, conditional: false, reason: null };
    if (scenario.examples.length > 0) test.parameterized = { source: 'examples', cases: running.reduce((sum, examples) => sum + examples.rows.length, 0) };
    // An outline whose examples have no rows makes no scenario to run.
    if (test.parameterized?.cases === 0 && !test.skip) test.skip = { unconditional: true, conditional: false, reason: 'its examples have no rows' };

    const rows = running.flatMap((examples) => examples.rows.map((row) => ({ header: examples.header ?? [], row })));
    const all = [...background, ...scenario.steps];
    test.statementCount = all.length;
    test.bodyHash = bodyHash(all.flatMap((step) => [step.type ?? '*', step.text, ...step.argument]));
    const linked = new Map<string, { file: string; span: Span }>();
    test.steps = all.map((step): NStep => {
      const entry: NStep = { span: stepSpan(step), text: clipText(`${step.keyword} ${step.text}`), kind: 'call' };
      if (!linking) return entry;
      // Background steps have no placeholders: Cucumber fills in only the steps of the outline itself.
      const { matches, unmatched } = link(step, background.includes(step) ? [] : rows, linking);
      entry.matches = unmatched ? 0 : matches.length;
      for (const definition of matches) {
        linked.set(`${definition.file}\0${definition.span.startLine}`, { file: definition.file, span: definition.span });
        // The checks of a step are reported on the step: the code they come from is in `linkedSteps`.
        test.assertions.push(...definition.assertions.map((assertion) => ({ ...assertion, span: entry.span })));
        if (definition.pending && !test.skip) test.skip = { unconditional: true, conditional: false, reason: `the step "${clipText(step.text)}" is pending` };
      }
      return entry;
    });
    if (linking) test.linkedSteps = [...linked.values()];
    model.tests.push(test);
    for (const suite of suites) suite.testIds.push(test.id);
  };

  const suiteOf = (container: GContainer): NSuite => ({
    title: container.name, span: spanOf(container.startLine, container.column, container.endLine), modifiers: modifiersOf(container.tags), hooks: [], testIds: [], suites: [],
  });
  const top = suiteOf(feature);
  model.suites.push(top);
  for (const scenario of feature.scenarios) addScenario(scenario, [feature.name], feature.background, [top]);
  for (const rule of feature.rules) {
    const suite = suiteOf(rule);
    top.suites.push(suite);
    for (const scenario of rule.scenarios) addScenario(scenario, [feature.name, rule.name], [...feature.background, ...rule.background], [suite]);
  }
  return model;
}
