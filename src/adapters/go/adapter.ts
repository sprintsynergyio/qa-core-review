// The Go adapter (SPEC.md Section 9.4): the `testing` package, with testify `assert`,
// `require`, `suite` and `mock`, and gomock as libraries.
import { scanLines, type LexicalSyntax } from '../../parse/lexical.js';
import { testsFromPatterns } from '../generic/patterns.js';
import type { FrameworkGuess, LanguageAdapter, SourceFile } from '../types.js';
import { goProfile } from './detect.js';
import { collectGoHelpers, GO_CAPABILITIES, normalizeGo, readNames, unparsedGo } from './normalize.js';
import { TESTIFY_PACKAGE } from './vocab.js';

export const GO_LEXICAL: LexicalSyntax = {
  line: ['//'],
  block: [['/*', '*/']],
  strings: [{ open: '"', close: '"', multiline: false }, { open: '`', close: '`', multiline: true }, { open: "'", close: "'", multiline: false }],
};

/** Line patterns for a file with no syntax tree: tests, the lines that check, and fixed sleeps. */
const LEXICAL = {
  // `func TestX(t *testing.T)`, and `func (s *CartSuite) TestX()` of a testify suite.
  test: /^func\s+(?:\(\w+\s+\*?\w+\)\s+)?(?<title>Test(?![a-z])\w*)\s*\((?:\s*\w+\s+\*testing\.T\s*)?\)/,
  assertion: /\b\w+\.(?:Errorf?|Fatalf?|Fail|FailNow)\s*\(|\b(?:assert|require)\.[A-Z]\w*\s*\(|\.(?:Require|Assert)\(\)\.[A-Z]/,
  sleep: /\btime\.Sleep\s*\(/,
  skip: null,
  focus: null,
};
const DECLARES = new RegExp(LEXICAL.test.source, 'm');

/** A quick look at the text: does the file declare a test? Strings and comments do not count. */
const declaresTests = (file: SourceFile): boolean => DECLARES.test(scanLines(file.text, GO_LEXICAL).map((line) => line.codeNoStrings).join('\n'));

/** Every Go test is run by `go test`. testify is a library, used when the file imports it. */
export function detectGoFrameworks(file: SourceFile): FrameworkGuess {
  const imports = file.text.includes(`"${TESTIFY_PACKAGE}/`);
  return { runner: 'go-testing', libraries: imports ? ['testify'] : [], confidence: 'high' };
}

export const goAdapter: LanguageAdapter = {
  ...goProfile,
  grammars: ['go'],
  commentSyntax: { line: ['//'], block: [['/*', '*/']] },
  capabilities: [...GO_CAPABILITIES],

  /** A `_test.go` file with no test is a support file: helpers, fakes, a suite type whose tests are elsewhere. */
  classifyFile: (file) => (declaresTests(file) ? 'test' : 'support'),
  detectFrameworks: (file) => detectGoFrameworks(file),

  async parse(file, ctx) {
    const result = await ctx.parser.parseForReview('go', file.text);
    if (!result.tree) return { file, tree: null, tokens: null, parseStatus: 'failed' };
    return { file, tree: result.tree, tokens: null, parseStatus: result.tree.rootNode.hasError ? 'partial' : 'ok' };
  },

  normalize(parsed, ctx) {
    const frameworks = detectGoFrameworks(parsed.file);
    if (parsed.tree) return normalizeGo(parsed, frameworks, ctx);
    // With no tree the lexical scanner still finds the tests, the lines that check and the fixed sleeps.
    const model = unparsedGo(parsed.file, frameworks, ctx, 'failed');
    model.tests = testsFromPatterns(parsed.file.path, scanLines(parsed.file.text, GO_LEXICAL), LEXICAL);
    if (model.tests.length > 0) Object.assign(model, { role: 'test', parseStatus: 'partial', capabilities: ['tests', 'assertions', 'waits'] });
    return model;
  },

  collectHelpers(parsed) {
    if (!parsed.tree) return [];
    const root = parsed.tree.rootNode;
    return collectGoHelpers(root, parsed.file.path, readNames(root));
  },
};
