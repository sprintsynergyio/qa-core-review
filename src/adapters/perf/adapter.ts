// The performance script adapter (SPEC.md Section 9.4, `perf`): k6 scripts in JavaScript and
// TypeScript, read with the JS grammars. A file is a k6 script when it imports a k6 module.
import { jsGrammarFor } from '../js/adapter.js';
import { supportFilesOf } from '../js/helpers.js';
import { readImports } from '../js/normalize.js';
import type { LanguageAdapter } from '../types.js';
import { perfProfile } from './detect.js';
import { collectK6Helpers, K6_CAPABILITIES, normalizeK6, unparsedK6 } from './normalize.js';
import { perfNoThresholds } from './rules/qcr-k001-perf-no-thresholds.js';

export const perfAdapter: LanguageAdapter = {
  ...perfProfile,
  grammars: ['javascript', 'typescript', 'tsx'],
  commentSyntax: { line: ['//'], block: [['/*', '*/']] },
  capabilities: [...K6_CAPABILITIES],
  rules: [perfNoThresholds],

  /** A script with a default function or exported options runs on its own. Other k6 modules hold helpers. */
  classifyFile: (file) => (/\bexport\s+(default\b|(const|let|var)\s+options\b)/.test(file.text) ? 'test' : 'support'),
  detectFrameworks: () => ({ runner: 'k6', libraries: [], confidence: 'high' }),

  async parse(file, ctx) {
    const result = await ctx.parser.parseForReview(jsGrammarFor(file.path), file.text);
    // No tree: the grammar is unavailable or the file is too broken to review.
    if (!result.tree) return { file, tree: null, tokens: null, parseStatus: 'failed' };
    return { file, tree: result.tree, tokens: null, parseStatus: result.tree.rootNode.hasError ? 'partial' : 'ok' };
  },

  normalize: (parsed, ctx) => (parsed.tree ? normalizeK6(parsed, ctx) : unparsedK6(parsed.file, 'failed')),
  collectHelpers: (parsed) => (parsed.tree ? collectK6Helpers(parsed.tree.rootNode, parsed.file.path) : []),
  supportFiles: (parsed) => (parsed.tree ? supportFilesOf(parsed.file, { runner: 'k6', libraries: [], confidence: 'high' }, readImports(parsed.tree.rootNode).imports) : []),
};
