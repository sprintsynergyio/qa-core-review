// The Robot Framework adapter (SPEC.md Section 9.4). Line parser, no grammar.
import fs from 'node:fs';
import path from 'node:path';
import type { HelperDef, LanguageAdapter, SourceFile } from '../types.js';
import { robotProfile } from './detect.js';
import { parseRobot } from './normalize.js';

/** Keyword names from `Resource` files, one step out. Paths are relative to the suite file, as Robot reads them. */
function resourceHelpers(file: SourceFile): Set<string> {
  const names = new Set<string>();
  const dir = path.dirname(file.absPath);
  for (const source of parseRobot(file.path, file.text).resources) {
    const abs = path.resolve(dir, source);
    let text = '';
    try {
      text = fs.readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    for (const helper of parseRobot(source, text).helpers) names.add(helper.name);
  }
  return names;
}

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
  normalize(parsed, ctx) {
    const external = resourceHelpers(parsed.file);
    return parseRobot(parsed.file.path, parsed.file.text, (name) => ctx.helperIndex.has(name) || external.has(name)).file;
  },
  collectHelpers(parsed): HelperDef[] {
    return parseRobot(parsed.file.path, parsed.file.text).helpers;
  },
  supportFiles(parsed) {
    const from = parsed.file.path.split('/').slice(0, -1);
    return parseRobot(parsed.file.path, parsed.file.text).resources.map((source) => {
      const parts = [...from];
      for (const part of source.replace(/\\/g, '/').split('/')) {
        if (part === '..') parts.pop();
        else if (part !== '.' && part !== '') parts.push(part);
      }
      return parts.join('/');
    });
  },
};
