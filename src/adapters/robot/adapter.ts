// The Robot Framework adapter (SPEC.md Section 9.4). Line parser, no grammar.
import fs from 'node:fs';
import path from 'node:path';
import type { LanguageAdapter, SourceFile } from '../types.js';
import { robotProfile } from './detect.js';
import { hasTests, keywordsOf, parseRobot, readDoc, type RobotKeyword } from './normalize.js';

/** The folder the review runs in: `file.path` is relative to it. */
const rootOf = (file: SourceFile): string => path.resolve(path.dirname(file.absPath), ...file.path.split('/').slice(1).map(() => '..'));

/**
 * The file a `Resource` setting names, or null when it cannot be found or is outside the project.
 * Robot reads the path from the folder of the importing file, then from its module search path,
 * which is the project root in most setups. A path built from any other variable is not guessed.
 */
function resolveResource(source: string, fromDir: string, root: string): string | null {
  const value = source.replace(/\$\{curdir\}/gi, fromDir).replace(/\$\{execdir\}/gi, root).replace(/\$\{\/\}/g, '/');
  if (/[$@&%]\{/.test(value)) return null;
  for (const candidate of [path.resolve(fromDir, value), path.resolve(root, value)]) {
    const relative = path.relative(root, candidate);
    if (relative.startsWith('..') || path.isAbsolute(relative)) continue;
    if (fs.statSync(candidate, { throwIfNoEntry: false })?.isFile()) return candidate;
  }
  return null;
}

/** Parsed resource files, kept while the file on disk is unchanged, so a run reads each one once. */
const cache = new Map<string, { stamp: string; keywords: RobotKeyword[]; resources: string[] }>();

function loadResource(absPath: string, root: string): { keywords: RobotKeyword[]; resources: string[] } {
  const stat = fs.statSync(absPath);
  const stamp = `${stat.mtimeMs}:${stat.size}`;
  const hit = cache.get(absPath);
  if (hit?.stamp === stamp) return hit;
  const doc = readDoc(fs.readFileSync(absPath, 'utf8'));
  const relative = path.relative(root, absPath).split(path.sep).join('/');
  const entry = { stamp, keywords: keywordsOf(relative, doc), resources: parseRobot(relative, '', [], undefined, doc).resources.map((item) => item.source) };
  cache.set(absPath, entry);
  return entry;
}

/** The keywords of every resource the file imports, at any depth. `unresolved` is set when an import could not be read. */
function importedKeywords(file: SourceFile, sources: string[]): { keywords: RobotKeyword[]; unresolved: boolean; files: string[] } {
  const root = rootOf(file);
  const keywords: RobotKeyword[] = [];
  const seen = new Set<string>([file.absPath]);
  const files: string[] = [];
  let unresolved = false;
  const queue = sources.map((source) => ({ source, dir: path.dirname(file.absPath) }));
  while (queue.length > 0) {
    const { source, dir } = queue.shift()!;
    const found = resolveResource(source, dir, root);
    if (!found) {
      unresolved = true;
      continue;
    }
    if (seen.has(found)) continue;
    seen.add(found);
    files.push(path.relative(root, found).split(path.sep).join('/'));
    try {
      const entry = loadResource(found, root);
      keywords.push(...entry.keywords);
      queue.push(...entry.resources.map((next) => ({ source: next, dir: path.dirname(found) })));
    } catch {
      unresolved = true;
    }
  }
  return { keywords, unresolved, files };
}

const resourcesOf = (file: SourceFile): string[] => parseRobot(file.path, file.text).resources.map((item) => item.source);

export const robotAdapter: LanguageAdapter = {
  ...robotProfile,
  grammars: [],
  commentSyntax: { line: ['#'] },
  capabilities: ['tests', 'suites', 'hooks', 'modifiers', 'parameterized', 'assertions', 'assertion-operands', 'waits', 'selectors', 'try-blocks', 'resources', 'body-hash', 'helpers', 'reachability'],

  classifyFile: (file) => (!file.path.toLowerCase().endsWith('.resource') && hasTests(file.text) ? 'test' : 'support'),
  detectFrameworks: (file) => ({ runner: 'robot', libraries: parseRobot(file.path, file.text).file.libraries, confidence: 'high' }),
  parse: (file) => Promise.resolve({ file, tree: null, tokens: null, parseStatus: 'ok' }),
  normalize(parsed, ctx) {
    const { file } = parsed;
    const imported = importedKeywords(file, resourcesOf(file));
    // A keyword from an import that could not be read is unknown here. The helper index of the project may know it.
    const helper = (name: string): boolean => ctx.config.assertionHelpers.includes(name) || (imported.unresolved && ctx.helperIndex.has(name));
    return parseRobot(file.path, file.text, imported.keywords, helper).file;
  },
  collectHelpers(parsed) {
    const { file } = parsed;
    return parseRobot(file.path, file.text, importedKeywords(file, resourcesOf(file)).keywords).helpers;
  },
  supportFiles: (parsed) => importedKeywords(parsed.file, resourcesOf(parsed.file)).files,
};
