// The Gherkin adapter (SPEC.md Section 9.4): Cucumber feature files, read by a line parser with
// no grammar. What a scenario checks comes from the step definitions of its project, which the
// JS/TS, Python and Java adapters read; the engine hands them over in `ctx.stepDefinitions`.
import type { LanguageAdapter } from '../types.js';
import { gherkinProfile } from './detect.js';
import { GHERKIN_CAPABILITIES, normalizeGherkin } from './normalize.js';

export const gherkinAdapter: LanguageAdapter = {
  ...gherkinProfile,
  grammars: [],
  commentSyntax: { line: ['#'] },
  capabilities: [...GHERKIN_CAPABILITIES],
  // The checks of a scenario sit in other files, so only the rules about the scenario as a whole run on it.
  onlyRules: ['QCR-A001', 'QCR-F001', 'QCR-F002', 'QCR-D001', 'QCR-N001', 'QCR-G001', 'QCR-X001', 'QCR-X002'],
  linksSteps: true,

  classifyFile: () => 'test',
  detectFrameworks: (file) => ({ runner: 'cucumber', libraries: (file.project?.frameworks ?? []).filter((id) => id !== 'cucumber'), confidence: 'high' }),
  parse: (file) => Promise.resolve({ file, tree: null, tokens: null, parseStatus: 'ok' }),
  normalize: (parsed, ctx) => normalizeGherkin(parsed.file, gherkinAdapter.detectFrameworks(parsed.file, null), ctx.stepDefinitions),
};
