// Helpers for the LLM tests. The fixture files hold placeholders such as __AWS__ where a real
// file would hold a secret. The secrets are put together here, at run time, so no text with
// the shape of a real key is ever stored in the repo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { repoRoot } from './schema.mjs';

export const fixtureDir = path.join(repoRoot, 'tests', 'fixtures', 'llm');
const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Made-up values with the shapes that redaction looks for. None of them is a working credential. */
export const SECRETS = {
  __AWS__: `AKIA${'FAKE'.repeat(4)}`,
  __GITHUB__: `gh${'p_'}${'notARealToken0'.repeat(2)}`,
  __SLACK__: `xox${'b-'}000000-not-a-real-token`,
  __OPENAI__: `s${'k-'}not-a-real-key-0000000000`,
  __JWT__: `${base64url({ alg: 'none' })}.${base64url({ sub: 'fixture' })}.not-a-signature`,
  __PRIVATE_KEY__: ['-----BEGIN ', 'PRIVATE KEY-----\nnot-a-real-key-line-one\nnot-a-real-key-line-two\n-----END ', 'PRIVATE KEY-----'].join(''),
  __OPAQUE__: 'opaque-token-0123456789',
};
/** Every secret of the fixture project, including the plain ones that are in the files as they are. */
export const SECRET_TEXTS = [
  ...Object.values(SECRETS).flatMap((secret) => secret.split('\n').filter((line) => !line.startsWith('-----'))),
  'hunter2', 'open-sesame', 'key-part-one', 'key-part-two', 'abc123', 's-1', 'ana@example.test', 'owner@example.test', 'not-real',
];

export const withSecrets = (text) => Object.entries(SECRETS).reduce((out, [name, secret]) => out.replaceAll(name, secret), text);

/** A copy of tests/fixtures/llm/project in a temp folder, with the placeholders replaced by the made-up secrets. */
export function llmProject(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-llm-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const from = path.join(fixtureDir, 'project');
  for (const name of fs.readdirSync(from, { recursive: true })) {
    const source = path.join(from, name);
    if (!fs.statSync(source).isFile()) continue;
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), withSecrets(fs.readFileSync(source, 'utf8')));
  }
  return dir;
}
