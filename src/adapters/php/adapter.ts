// The PHP adapter (SPEC.md Section 9.4): PHPUnit, with PHPUnit mocks, Mockery and Prophecy, Laravel's test helpers and fakes,
// spatie snapshots, and php-webdriver, Laravel Dusk and Symfony Panther as browser libraries. Pest and Codeception files are listed for LLM review.
import { scanLines } from '../../parse/lexical.js';
import type { LanguageAdapter } from '../types.js';
import { phpProfile } from './detect.js';
import { collectHelpers, detectPhpFrameworks, normalizePhp, normalizePhpLexical, PHP_CAPABILITIES, PHP_LEXICAL, supportFilesOf } from './normalize.js';

/** A test method as it is written, in code and not in a string or a comment: `function testAdds(`, `#[Test]`. A docblock `@test` is in a comment. */
const DECLARES = /\bfunction\s+test\w*\s*\(|#\[\s*(?:\\?[\w\\]*\\)?Test\s*[\],(]/;

export const phpAdapter: LanguageAdapter = {
  ...phpProfile,
  grammars: ['php'],
  commentSyntax: { line: ['//', '#'], block: [['/*', '*/']] },
  capabilities: [...PHP_CAPABILITIES],

  /** A file with no test method is a support file: a base test case, a trait, a page object. */
  classifyFile: (file) => (scanLines(file.text, PHP_LEXICAL).some((line) => DECLARES.test(line.codeNoStrings)) || /@test\b/.test(file.text) ? 'test' : 'support'),
  detectFrameworks: (file) => detectPhpFrameworks(file),

  async parse(file, ctx) {
    const result = await ctx.parser.parseForReview('php', file.text);
    if (!result.tree) return { file, tree: null, tokens: null, parseStatus: 'failed' };
    return { file, tree: result.tree, tokens: null, parseStatus: result.tree.rootNode.hasError ? 'partial' : 'ok' };
  },
  normalize(parsed, ctx) {
    const frameworks = detectPhpFrameworks(parsed.file);
    return parsed.tree ? normalizePhp(parsed, frameworks, ctx) : normalizePhpLexical(parsed.file, frameworks, ctx);
  },
  collectHelpers: (parsed) => (parsed.tree ? collectHelpers(parsed.tree.rootNode, parsed.file) : []),
  supportFiles: (parsed) => (parsed.tree ? supportFilesOf(parsed.file, parsed.tree.rootNode) : []),
};
