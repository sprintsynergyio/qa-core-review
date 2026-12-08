// Parses one file in a fresh process and prints the time since the process started, so the
// number includes Node startup, loading the parser runtime, loading the grammar and the parse.
// It imports the parser modules only, not the package entry: the entry also loads every
// adapter, and that cost grows with each language and belongs to the post-edit hook budget
// (tests/hooks timing tests, 2 s), not to the parse budget of SPEC Milestone 2.
// Usage: node tests/helpers/parse-once.mjs <grammar> <file>
import fs from 'node:fs';
import { toLf } from '../../dist/parse/positions.js';
import { createTreeSitterService } from '../../dist/parse/treesitter.js';

const [grammar, file] = process.argv.slice(2);
const text = toLf(fs.readFileSync(file, 'utf8'));
const service = createTreeSitterService();
const result = await service.parseForReview(grammar, text);
const ms = performance.now();

console.log(JSON.stringify({
  ms,
  lines: text.split('\n').length,
  fallback: result.fallback,
  hasError: result.tree ? result.tree.rootNode.hasError : null,
  topLevelNodes: result.tree ? result.tree.rootNode.namedChildCount : 0,
}));
