// The Robot Framework adapter (SPEC.md Section 9.4). Line parser, no grammar.
import type { HelperDef, LanguageAdapter } from '../types.js';
import { robotProfile } from './detect.js';
import { parseRobot } from './normalize.js';

export const robotAdapter: LanguageAdapter = {
  ...robotProfile,
  grammars: [],
  commentSyntax: { line: ['#'] },
  capabilities: ['tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'resources', 'body-hash', 'helpers', 'reachability'],

  classifyFile(file) {
    if (file.path.toLowerCase().endsWith('.resource')) return 'support';
    return /\*{3}\s*(test cases|tasks)\s*\*{3}/i.test(file.text) ? 'test' : 'support';
  },
  detectFrameworks: () => ({ runner: 'robot', libraries: [], confidence: 'high' }),
  parse: (file) => Promise.resolve({ file, tree: null, tokens: null, parseStatus: 'ok' }),
  normalize(parsed) {
    return parseRobot(parsed.file.path, parsed.file.text).file;
  },
  collectHelpers(parsed): HelperDef[] {
    return parseRobot(parsed.file.path, parsed.file.text).helpers;
  },
  supportFiles(parsed) {
    return parseRobot(parsed.file.path, parsed.file.text).resources.map((source) => source.replace(/\\/g, '/'));
  },
};
