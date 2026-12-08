// The Postman and Newman adapter (SPEC.md Section 9.4): collections in JSON, with test scripts
// parsed by the JS grammar. Suppression is config-only: JSON has no comments, and a comment in a
// script is part of the script, not a suppression.
import type { NFile } from '../../model/types.js';
import type { LanguageAdapter, ParsedFile } from '../types.js';
import { isCollectionFile, postmanProfile } from './detect.js';
import { POSTMAN_CAPABILITIES, readCollection } from './normalize.js';

/** The model of each parsed file. The scripts are read while they are parsed, so their trees can be freed at once. */
const models = new WeakMap<ParsedFile, NFile>();

export const postmanAdapter: LanguageAdapter = {
  ...postmanProfile,
  grammars: ['javascript'],
  commentSyntax: { line: [] },
  capabilities: [...POSTMAN_CAPABILITIES],

  classifyFile: (file) => (isCollectionFile(file) ? 'test' : 'ignore'),
  detectFrameworks: () => ({ runner: 'postman', libraries: [], confidence: 'high' }),
  async parse(file, ctx) {
    const model = await readCollection(file.path, file.text, ctx.parser, ctx.config);
    const parsed: ParsedFile = { file, tree: null, tokens: null, parseStatus: model.parseStatus };
    models.set(parsed, model);
    return parsed;
  },
  normalize(parsed) {
    const model = models.get(parsed);
    if (!model) throw new Error(`${parsed.file.path} was not parsed by the postman adapter`);
    return structuredClone(model);
  },
};
