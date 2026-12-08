// The Ruby adapter (SPEC.md Section 9.4): RSpec, with rspec-mocks, Capybara and Selenium.
import type { LanguageAdapter } from '../types.js';
import { declaresExamples, detectRubyFrameworks, rubyProfile } from './detect.js';
import { collectRubyHelpers, normalizeRuby, RUBY_CAPABILITIES, unparsedRuby } from './normalize.js';
import { rubyStepDefinitions } from './steps.js';
import { STEP_CODE_HINT, STEP_FOLDER } from './vocab.js';

export const rubyAdapter: LanguageAdapter = {
  ...rubyProfile,
  grammars: ['ruby'],
  commentSyntax: { line: ['#'] },
  capabilities: [...RUBY_CAPABILITIES],

  /** A file with no example is a support file: spec_helper, a page object, shared helpers. */
  classifyFile: (file) => (declaresExamples(file) ? 'test' : 'support'),
  detectFrameworks: (file) => detectRubyFrameworks(file),

  async parse(file, ctx) {
    const result = await ctx.parser.parseForReview('ruby', file.text);
    // No tree: the grammar is unavailable or the file is too broken to review.
    if (!result.tree) return { file, tree: null, tokens: null, parseStatus: 'failed' };
    return { file, tree: result.tree, tokens: null, parseStatus: result.tree.rootNode.hasError ? 'partial' : 'ok' };
  },

  normalize(parsed, ctx) {
    const frameworks = detectRubyFrameworks(parsed.file);
    return parsed.tree ? normalizeRuby(parsed, frameworks, ctx) : unparsedRuby(parsed.file, frameworks, ctx, 'failed');
  },

  collectHelpers: (parsed) => (parsed.tree ? collectRubyHelpers(parsed.tree.rootNode, parsed.file.path) : []),

  mayHoldSteps: (text, filePath) => filePath.split('/').includes(STEP_FOLDER) || STEP_CODE_HINT.test(text),
  stepDefinitions: rubyStepDefinitions,
};
