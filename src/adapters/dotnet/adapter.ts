// The C#/.NET adapter (SPEC.md Section 9.4): NUnit, xUnit and MSTest, with Playwright for .NET and
// Selenium as libraries, and FluentAssertions, Shouldly, Moq and NSubstitute in the vocabulary.
import { JAVA_LEXICAL, scanLines } from '../../parse/lexical.js';
import type { LanguageAdapter } from '../types.js';
import { dotnetProfile } from './detect.js';
import { DOTNET_CAPABILITIES, collectHelpers, detectDotnetFrameworks, normalizeDotnet, normalizeDotnetLexical, supportFilesOf } from './normalize.js';
import { dotnetStepDefinitions } from './steps.js';
import { STEP_CODE_HINT, TEST_ATTRIBUTES } from './vocab.js';

/** A test attribute as it is written, in code and not in a string or a comment: `[Test]`, `[Fact(Skip = "x")]`, `[Test, Explicit]`. */
const DECLARES = new RegExp(`[[,]\\s*(?:[\\w.]+\\.)?(?:${Object.keys(TEST_ATTRIBUTES).join('|')})(?:Attribute)?\\s*[\\](,]`);

export const dotnetAdapter: LanguageAdapter = {
  ...dotnetProfile,
  grammars: ['csharp'],
  commentSyntax: { line: ['//'], block: [['/*', '*/']] },
  capabilities: [...DOTNET_CAPABILITIES],

  /** A file with no test attribute is a support file: a page object, a base class, a fixture. */
  classifyFile: (file) => (scanLines(file.text, JAVA_LEXICAL).some((line) => DECLARES.test(line.codeNoStrings)) ? 'test' : 'support'),
  detectFrameworks: (file) => detectDotnetFrameworks(file),

  async parse(file, ctx) {
    const result = await ctx.parser.parseForReview('csharp', file.text);
    if (!result.tree) return { file, tree: null, tokens: null, parseStatus: 'failed' };
    return { file, tree: result.tree, tokens: null, parseStatus: result.tree.rootNode.hasError ? 'partial' : 'ok' };
  },
  normalize(parsed, ctx) {
    const frameworks = detectDotnetFrameworks(parsed.file);
    return parsed.tree ? normalizeDotnet(parsed, frameworks, ctx) : normalizeDotnetLexical(parsed.file, frameworks, ctx);
  },
  collectHelpers: (parsed) => (parsed.tree ? collectHelpers(parsed.tree.rootNode, parsed.file.path, detectDotnetFrameworks(parsed.file).runner) : []),
  supportFiles: (parsed) => (parsed.tree ? supportFilesOf(parsed.file, parsed.tree.rootNode) : []),

  mayHoldSteps: (text) => STEP_CODE_HINT.test(text),
  stepDefinitions: dotnetStepDefinitions,
};
