// A stand-in for the two LLM providers, on 127.0.0.1. Tests point ANTHROPIC_BASE_URL or
// OPENAI_BASE_URL at it, so the real request code runs and no real provider is ever called.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fixtureDir } from './llm.mjs';
import { repoRoot } from './schema.mjs';

const PATHS = { '/v1/messages': 'anthropic', '/v1/chat/completions': 'openai' };
/** A key that has the shape of no real key. It is in a request header and must show up nowhere else. */
export const FAKE_KEY = 'fixture-key-not-a-real-one';

/** The stored response of a provider for one file of the fixture project, as an object. */
export function recorded(provider, file) {
  return JSON.parse(fs.readFileSync(path.join(fixtureDir, 'replies', provider, `${file.replaceAll('/', '__')}.json`), 'utf8'));
}
/** The review inside a stored response. */
export const reviewIn = (provider, file) => JSON.parse(provider === 'anthropic' ? recorded(provider, file).content[0].text : recorded(provider, file).choices[0].message.content);
/** A provider response that carries `text`. */
export function envelope(provider, text) {
  return provider === 'anthropic' ? { type: 'message', role: 'assistant', content: [{ type: 'text', text }] } : { choices: [{ index: 0, message: { role: 'assistant', content: text } }] };
}

/**
 * Starts the server. `respond({ provider, file, attempt, body, headers })` gives `{ status, json, text, delayMs }`
 * for each request; without it every file gets its stored response. `requests` lists what arrived.
 */
export async function fakeProvider(t, respond = ({ provider, file }) => ({ json: recorded(provider, file) })) {
  const requests = [];
  const attempts = new Map();
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const provider = PATHS[req.url] ?? null;
      const body = JSON.parse(raw);
      const user = provider === 'anthropic' ? body.messages[0].content : body.messages?.[1]?.content ?? '';
      const file = /^File: (.+)$/m.exec(user)?.[1] ?? null;
      const attempt = (attempts.get(file) ?? 0) + 1;
      attempts.set(file, attempt);
      const request = { provider, url: req.url, method: req.method, headers: req.headers, body, file, attempt, user };
      requests.push(request);
      const { status = 200, json, text, delayMs = 0 } = provider === null ? { status: 404, json: { error: { message: 'no such path' } } } : respond(request);
      // A late answer must not keep the test process alive after the test is over.
      setTimeout(() => {
        if (res.destroyed) return;
        res.writeHead(status, { 'content-type': json === undefined ? 'text/plain' : 'application/json' });
        res.end(json === undefined ? text ?? '' : JSON.stringify(json));
      }, delayMs).unref();
    });
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  return { requests, host: `127.0.0.1:${port}`, env: { ANTHROPIC_BASE_URL: origin, OPENAI_BASE_URL: `${origin}/v1`, ANTHROPIC_API_KEY: FAKE_KEY, OPENAI_API_KEY: FAKE_KEY } };
}

/** Unless a test says otherwise, both providers are at a port of this machine where nothing listens. No test run can reach a real one. */
const NOWHERE = { ANTHROPIC_BASE_URL: 'http://127.0.0.1:9', OPENAI_BASE_URL: 'http://127.0.0.1:9/v1' };

/** Runs the CLI without blocking this process, so a server in this process can answer it. */
export function runCli(args, cwd, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(repoRoot, 'dist', 'cli.js'), ...args], { cwd, env: { ...process.env, ...NOWHERE, ...env }, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}
