// The Kotlin adapter (SPEC.md Section 9.4): JUnit 5 (and JUnit 4 and TestNG, whose vocabulary it
// shares with the Java adapter), kotlin.test and Kotest, with MockK, AssertJ, Selenium and REST Assured.
import type { LanguageAdapter } from '../types.js';
import { declaresTests, detectKotlinFrameworks, kotlinProfile } from './detect.js';
import { collectHelpers, KOTLIN_CAPABILITIES, normalizeKotlin, normalizeKotlinLexical } from './normalize.js';

export const kotlinAdapter: LanguageAdapter = {
  ...kotlinProfile,
  grammars: ['kotlin'],
  commentSyntax: { line: ['//'], block: [['/*', '*/']] },
  capabilities: [...KOTLIN_CAPABILITIES],

  /** A file with no test annotation and no spec is a support file: a page object, a base class, a helper. */
  classifyFile: (file) => (declaresTests(file) ? 'test' : 'support'),
  detectFrameworks: (file) => detectKotlinFrameworks(file),

  async parse(file, ctx) {
    const result = await ctx.parser.parseForReview('kotlin', file.text);
    if (!result.tree) return { file, tree: null, tokens: null, parseStatus: 'failed' };
    return { file, tree: result.tree, tokens: null, parseStatus: result.tree.rootNode.hasError ? 'partial' : 'ok' };
  },
  normalize(parsed, ctx) {
    const frameworks = detectKotlinFrameworks(parsed.file);
    return parsed.tree ? normalizeKotlin(parsed, frameworks, ctx) : normalizeKotlinLexical(parsed.file, frameworks, ctx);
  },
  collectHelpers: (parsed) => (parsed.tree ? collectHelpers(parsed.tree.rootNode, parsed.file.path, detectKotlinFrameworks(parsed.file).runner) : []),
};
