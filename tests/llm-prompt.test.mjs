// LLM mode without a provider (SPEC.md Sections 16.1 to 16.3 and 18, Milestone 21): which files
// take part, what is redacted, the prompt, and the `claude-code` mode that writes the prompt
// for the running Claude Code session and sends nothing.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import {
  createTreeSitterService, normalizedSummary, planLlmReview, promptDocument, resolveConfig, runReview, skipNotices, subjectPath, summaryLine, SYSTEM_PROMPT, userMessage,
} from '../dist/index.js';
import { llmProject, SECRET_TEXTS } from './helpers/llm.mjs';
import { repoRoot } from './helpers/schema.mjs';

const cliPath = path.join(repoRoot, 'dist', 'cli.js');
const schemaText = fs.readFileSync(path.join(repoRoot, 'schemas', 'llm-output.schema.json'), 'utf8');
const run = (args, cwd, { env = {}, nodeArgs = [] } = {}) => spawnSync(process.execPath, [...nodeArgs, cliPath, ...args], { cwd, encoding: 'utf8', windowsHide: true, shell: false, env: { ...process.env, ...env } });
const parser = createTreeSitterService();
/** The static review of the fixture project, then the plan for the LLM. */
async function planFor(dir, llm = {}, extra = {}) {
  const { config } = resolveConfig({ llm, ...extra });
  const { report, models } = await runReview({ root: dir, config, git: false, parser });
  return { config, report, models, plan: await planLlmReview({ root: dir, config, report, models, parser }) };
}
const FILES = ['tests/cart.test.ts', 'spec/CartSpec.scala', 'src/test/java/shop/LoginTest.java', 'tests/test_login.py'];

test('the system prompt is the one of Section 16.3, and the user message has its parts in order', async (t) => {
  assert.match(SYSTEM_PROMPT, /^You are a senior QA engineer reviewing automated tests before merge\. The tests can be in any programming language and any test framework\./);
  assert.equal(SYSTEM_PROMPT.split('\n').length, 9);
  assert.ok(SYSTEM_PROMPT.endsWith('- Reply with JSON only, matching the schema. No text outside the JSON.'));
  const { plan } = await planFor(llmProject(t));
  const typescript = userMessage(plan.entries[0], schemaText).split('\n');
  assert.deepEqual(typescript.slice(0, 11), [
    'Language: TypeScript',
    'Framework: vitest (libraries: none)',
    'File: tests/cart.test.ts',
    'Static review: full',
    'Normalized summary:',
    "L11-L13 test 'adds the prices': 1 assertion (equality), 0 fixed waits, mocks: none, skip: no",
    "L15-L19 test 'logs in with the saved user': 0 assertions, 1 fixed wait (3000 ms), mocks: login, skip: no",
    'Static findings already reported:',
    'QCR-N001 11 All 2 tests of this file are happy paths. Cases to think about: cart with an empty cart; cart with a missing postal code; cart with a payment that is declined.',
    'QCR-A001 15 This test has no assertion, so it passes whatever the code does.',
    'QCR-W001 18 Hard wait of 3000 ms.',
  ]);
  assert.deepEqual([typescript[11], typescript[12], typescript[20], typescript[31]], ['Test file with line numbers:', "1: import { expect, it, vi } from 'vitest';", "9: const label = 'Total price';", 'JSON schema for your reply:']);
  assert.deepEqual(JSON.parse(typescript.slice(32).join('\n')), JSON.parse(schemaText));
  // A file with no static adapter: the hint is the language, the summary is "not available", and QCR-X003 is not repeated.
  const scala = userMessage(plan.entries[1], schemaText).split('\n');
  assert.deepEqual(scala.slice(0, 9), [
    'Language: Scala', 'Framework: unknown (libraries: none)', 'File: spec/CartSpec.scala', 'Static review: none (no static adapter)',
    'Normalized summary:', 'not available', 'Static findings already reported:', 'none', 'Test file with line numbers:',
  ]);
  assert.match(userMessage(plan.entries[2], schemaText), /^Language: Java\nFramework: junit5 \(libraries: none\)\nFile: src\/test\/java\/shop\/LoginTest\.java\nStatic review: full\nNormalized summary:\nL12-L20 test 'LoginTest > logsIn': 1 assertion \(equality\), 0 fixed waits, mocks: none, skip: no\nStatic findings already reported:\nnone\n/);
});

test('the normalized summary says only what the adapter read: skips, focus, many mocks, and facts that were not read', async (t) => {
  const { models } = await planFor(llmProject(t));
  const [first] = models.find((file) => file.path === 'tests/cart.test.ts').tests;
  const wait = (ms) => ({ kind: 'fixed-sleep', ms, text: '', span: first.span });
  const mock = (target) => ({ target });
  const all = ['assertions', 'waits', 'mocks', 'modifiers'];
  assert.equal(summaryLine({ ...first, waits: [wait(500), wait(null), { ...wait(9), kind: 'condition' }], skip: { unconditional: true, conditional: false, reason: null } }, all),
    "L11-L13 test 'adds the prices': 1 assertion (equality), 2 fixed waits (500 ms, unknown length), mocks: none, skip: yes");
  assert.equal(summaryLine({ ...first, mocks: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'a'].map(mock), modifiers: ['only'], skip: { unconditional: false, conditional: true, reason: null } }, all),
    "L11-L13 test 'adds the prices': 1 assertion (equality), 0 fixed waits, mocks: a, b, c, d, e and 2 more, skip: on a condition, focused: yes");
  // The lexical fallback reads no mocks. With no capability at all nothing is claimed.
  assert.equal(summaryLine(first, ['tests', 'assertions', 'waits', 'modifiers']), "L11-L13 test 'adds the prices': 1 assertion (equality), 0 fixed waits, mocks: not read, skip: no");
  assert.equal(summaryLine(first, []), "L11-L13 test 'adds the prices': assertions: not read, fixed waits: not read, mocks: not read, skip: not read");
  assert.equal(normalizedSummary({ tests: [], capabilities: [] }), 'not available');
});

test('files with static errors come first, then the files only the LLM can review, then the rest; limits leave files out with a notice', async (t) => {
  const dir = llmProject(t);
  const { plan } = await planFor(dir);
  assert.deepEqual(plan.entries.map((entry) => entry.file.path), FILES);
  assert.deepEqual([plan.skipped, plan.chars, plan.redactions > 15], [[], plan.entries.reduce((sum, entry) => sum + entry.source.length, 0), true]);
  // llm.maxFilesPerRun: the first files in that order are kept.
  const two = await planFor(dir, { maxFilesPerRun: 2 });
  assert.deepEqual([two.plan.entries.map((entry) => entry.file.path), two.plan.skipped], [FILES.slice(0, 2), [{ file: FILES[2], reason: 'over-limit' }, { file: FILES[3], reason: 'over-limit' }]]);
  assert.deepEqual(skipNotices(two.plan, two.config), ['2 more files are left out of the LLM review, because llm.maxFilesPerRun is 2: src/test/java/shop/LoginTest.java, tests/test_login.py']);
  // llm.maxCharsPerFile: a longer file is left out, and it does not use up a place.
  const short = await planFor(dir, { maxCharsPerFile: 540, maxFilesPerRun: 1 });
  assert.deepEqual(short.plan.entries.map((entry) => entry.file.path), ['spec/CartSpec.scala']);
  assert.deepEqual(skipNotices(short.plan, short.config), [
    'tests/cart.test.ts: left out of the LLM review, because it has 602 characters and llm.maxCharsPerFile is 540.',
    'tests/test_login.py: left out of the LLM review, because it has 690 characters and llm.maxCharsPerFile is 540.',
    '1 more file is left out of the LLM review, because llm.maxFilesPerRun is 1: src/test/java/shop/LoginTest.java',
  ]);
  // llm.includeLlmOnlyFiles: false leaves the files with no static adapter out.
  const noTier3 = await planFor(dir, { includeLlmOnlyFiles: false });
  assert.deepEqual(noTier3.plan.entries.map((entry) => entry.file.path), FILES.filter((file) => !file.endsWith('.scala')));
  // A file that is gone since the static review is left out and named.
  const gone = await planFor(dir);
  fs.rmSync(path.join(dir, 'tests', 'test_login.py'));
  const after = await planLlmReview({ root: dir, config: gone.config, report: gone.report, models: gone.models, parser });
  assert.deepEqual(skipNotices(after, gone.config), ['tests/test_login.py: left out of the LLM review, because it cannot be read.']);
});

test('the subject module is added only when llm.includeSubject is on, it is redacted, and nothing outside the sources is ever taken', async (t) => {
  const dir = llmProject(t);
  const off = await planFor(dir);
  assert.ok(off.plan.entries.every((entry) => entry.subject === null));
  const on = await planFor(dir, { includeSubject: true });
  const [typescript, ...others] = on.plan.entries;
  assert.equal(typescript.subject.path, 'src/cart.ts');
  assert.match(typescript.subject.source, /const adminEmail = '<redacted>';/);
  assert.ok(others.every((entry) => entry.subject === null));
  assert.equal(on.plan.chars, on.plan.entries.reduce((sum, entry) => sum + entry.source.length, 0) + typescript.subject.source.length);
  const message = userMessage(typescript, schemaText);
  assert.match(message, /\nSubject module: src\/cart\.ts\n1: \/\/ The module under test of tests\/cart\.test\.ts\.\n2: const adminEmail = '<redacted>';\n[\s\S]*\nTest file with line numbers:\n1: import/);
  assert.match(promptDocument(on.plan.entries, schemaText), /\nSubject module: `src\/cart\.ts`\n\n```text\n1: \/\/ The module under test/);
  // A subject over the size limit is left out, and the test file is still reviewed.
  fs.appendFileSync(path.join(dir, 'src', 'cart.ts'), `// ${'a long comment '.repeat(50)}\n`);
  const small = await planFor(dir, { includeSubject: true, maxCharsPerFile: 650 });
  assert.deepEqual(small.plan.entries.filter((entry) => entry.file.path === 'tests/cart.test.ts').map((entry) => entry.subject), [null]);

  // Where the subject is looked for. Config files, manifests, .env files and paths outside the root are never it.
  const model = (file, module) => ({ path: file, subject: module === null ? null : { module, via: 'filename' } });
  fs.mkdirSync(path.join(dir, 'src', 'shop'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests', 'lib'), { recursive: true });
  for (const name of ['src/shop/cart.py', 'tests/lib/index.ts', 'tests/settings.json', 'tests/.env', 'tests/vitest.config.ts']) fs.writeFileSync(path.join(dir, name), 'x = 1\n');
  fs.writeFileSync(path.join(path.dirname(dir), 'outside.ts'), 'export {};\n');
  t.after(() => fs.rmSync(path.join(path.dirname(dir), 'outside.ts'), { force: true }));
  assert.deepEqual([
    subjectPath(dir, model('tests/cart.test.ts', '../src/cart')), subjectPath(dir, model('tests/test_cart.py', 'shop.cart')), subjectPath(dir, model('tests/cart.test.ts', './lib')),
    subjectPath(dir, model('tests/cart.test.ts', './settings.json')), subjectPath(dir, model('tests/cart.test.ts', './.env')), subjectPath(dir, model('tests/cart.test.ts', './vitest.config')),
    subjectPath(dir, model('tests/cart.test.ts', '../../outside')), subjectPath(dir, model('tests/cart.test.ts', './cart.test')), subjectPath(dir, model('tests/cart.test.ts', 'vitest')),
    subjectPath(dir, model('src/test/java/shop/LoginTest.java', 'Login')), subjectPath(dir, model('tests/cart.test.ts', './missing')), subjectPath(dir, model('tests/cart.test.ts', null)),
  ], ['src/cart.ts', 'src/shop/cart.py', 'tests/lib/index.ts', null, null, null, null, null, null, null, null, null]);
});

test('claude-code mode writes llm-prompt.md with the normalized summaries and the redacted sources, and the report says which mode ran', (t) => {
  const dir = llmProject(t);
  const result = run(['--llm', 'claude-code'], dir);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stderr, 'qa-core-review: the prompt for the deep review is in .qa-core/review/llm-prompt.md. Nothing was sent. Ask Claude Code to read it and do the review it describes.\n');
  assert.match(result.stdout, /^qa-core-review \S+ . 4 files . 5 tests . static rules and claude-code . Java, Python, Scala, TypeScript\n/);
  assert.match(result.stdout, /\nReports: \.qa-core\/review\/report\.json, \.qa-core\/review\/llm-prompt\.md\n$/);
  const prompt = fs.readFileSync(path.join(dir, '.qa-core', 'review', 'llm-prompt.md'), 'utf8');
  assert.deepEqual(prompt.split('\n').filter((line) => line.startsWith('## ')), ['## What to do', ...FILES.map((file) => `## ${file}`), '## Fields to cover for each file']);
  for (const line of [
    'Written by `qa-core-review --llm claude-code`. This file is a prompt for the Claude Code session that is running now. The tool sent nothing anywhere.',
    "L11-L13 test 'adds the prices': 1 assertion (equality), 0 fixed waits, mocks: none, skip: no",
    "L15-L19 test 'logs in with the saved user': 0 assertions, 1 fixed wait (3000 ms), mocks: login, skip: no",
    "L12-L20 test 'LoginTest > logsIn': 1 assertion (equality), 0 fixed waits, mocks: none, skip: no",
    "L11-L13 test 'test_login_returns_a_session': 1 assertion (status), 0 fixed waits, mocks: none, skip: no",
    'QCR-A001 15 This test has no assertion, so it passes whatever the code does.',
    'Static review: none (no static adapter)', 'not available',
    '8:   test("adds an item") {', '16:     Thread.sleep(500)',
    'Review 4 files below, one at a time. For each file, tell the user what you found as a short list: `file:line`, the severity (error, warn or info), what is wrong, and the fix. Then list the missing cases, and any static finding you disagree with and why. The schema at the end names the fields to cover for each file. Do not edit any file unless the user asks.',
  ]) assert.ok(prompt.split('\n').includes(line), line);
  // The rules of the system prompt are there. The one about a JSON-only reply is for a provider, not for a chat.
  assert.ok(prompt.includes('- For missing cases, name the exact scenario (input and expected result), not a category.') && !prompt.includes('Reply with JSON only'));
  assert.deepEqual(JSON.parse(prompt.split('```json\n')[1].split('\n```')[0]), JSON.parse(schemaText));
  // No secret of the project is in the prompt, on stdout or in the report.
  const report = fs.readFileSync(path.join(dir, '.qa-core', 'review', 'report.json'), 'utf8');
  for (const secret of SECRET_TEXTS) assert.ok(!prompt.includes(secret), `the prompt holds ${secret}`);
  assert.equal(prompt.split('<redacted>').length - 1 > 15, true);

  // The report: the mode, no finding from an LLM, and QCR-X003 is gone for the file that is in the prompt.
  const parsed = JSON.parse(report);
  assert.deepEqual([parsed.mode.llm, parsed.findings.filter((finding) => finding.source !== 'static'), parsed.findings.filter((finding) => finding.ruleId === 'QCR-X003')], ['claude-code', [], []]);
  assert.deepEqual([parsed.summary.infos, parsed.summary.llmOnlyFiles, parsed.files.find((file) => file.file === 'spec/CartSpec.scala').parseStatus], [3, 1, 'llm-only']);
  // Without the mode the same run reports QCR-X003 and writes no prompt. A prompt from an earlier run is not touched.
  const off = run(['--llm', 'off', '--stdout', 'json'], dir);
  assert.deepEqual([JSON.parse(off.stdout).mode.llm, JSON.parse(off.stdout).findings.filter((finding) => finding.ruleId === 'QCR-X003').length, off.stderr], ['off', 1, '']);
});

test('claude-code mode: the mode can come from the config, the flag wins, limits are said in the prompt, and a fence in a file cannot break the document', (t) => {
  const dir = llmProject(t);
  fs.writeFileSync(path.join(dir, 'qa-core-review.config.json'), JSON.stringify({ llm: { mode: 'claude-code', maxFilesPerRun: 1, includeLlmOnlyFiles: false } }));
  fs.appendFileSync(path.join(dir, 'tests', 'cart.test.ts'), "\nconst doc = `\n````md\n## not a heading of the prompt\n````\n`;\n");
  const result = run(['--output', 'out', '--format', 'json'], dir);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /\nReports: out\/report\.json, out\/llm-prompt\.md\n$/);
  const notice = '2 more files are left out of the LLM review, because llm.maxFilesPerRun is 1: src/test/java/shop/LoginTest.java, tests/test_login.py';
  assert.ok(result.stderr.startsWith(`qa-core-review: ${notice}\n`));
  const prompt = fs.readFileSync(path.join(dir, 'out', 'llm-prompt.md'), 'utf8');
  assert.ok(prompt.includes(`\n- ${notice}\n`) && prompt.includes('Review 1 file below, one at a time.'));
  // A code fence and a heading inside the file stay inside their block: every line of source starts with its number.
  assert.ok(prompt.includes('\n22: ````md\n23: ## not a heading of the prompt\n24: ````\n'));
  assert.deepEqual(prompt.split('\n').filter((line) => line.startsWith('## ')), ['## What to do', '## tests/cart.test.ts', '## Fields to cover for each file']);
  assert.equal(prompt.split('\n').filter((line) => line.startsWith('```')).length, 6);
  // The Scala file is not in the prompt, so its QCR-X003 stays in the report.
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'report.json'), 'utf8'));
  assert.deepEqual([report.mode.llm, report.findings.filter((finding) => finding.ruleId === 'QCR-X003').map((finding) => finding.location.file)], ['claude-code', ['spec/CartSpec.scala']]);
  // --llm off on the command line wins over the config.
  assert.equal(JSON.parse(run(['--llm', 'off', '--stdout', 'json'], dir).stdout).mode.llm, 'off');
  // With no test file in the run the prompt says so, and an old prompt is not left behind.
  const empty = run(['--llm', 'claude-code', '--output', 'out', 'pom.xml'], dir);
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(fs.readFileSync(path.join(dir, 'out', 'llm-prompt.md'), 'utf8'), /\nReview 0 files below, one at a time\.[^\n]*\n\nNo test file to review in this run\.\n/);
  const wrong = run(['--llm', 'gemini'], dir);
  assert.deepEqual([wrong.status, wrong.stdout], [2, '']);
  assert.match(wrong.stderr, /--llm must be off, anthropic, openai or claude-code, not "gemini"/);
  // The two provider modes are not in this build yet. Asking for one is refused before anything is read or sent.
  for (const mode of ['anthropic', 'openai']) {
    const later = run(['--llm', mode, '--output', 'later'], dir, { env: { ANTHROPIC_API_KEY: 'not-a-key', OPENAI_API_KEY: 'not-a-key', QA_CORE_REVIEW_SEND_CODE: '1' } });
    assert.deepEqual([later.status, later.stdout, fs.existsSync(path.join(dir, 'later'))], [2, '', false]);
    assert.match(later.stderr, new RegExp(`LLM mode "${mode}" is not available yet in this development build\\. Use --llm claude-code or --llm off`));
  }
});

test('privacy rule 1: in off and claude-code mode a full review over Tier 1 and Tier 3 files makes no network call', (t) => {
  const dir = llmProject(t);
  const log = path.join(dir, 'network.log');
  const preload = ['--import', pathToFileURL(path.join(repoRoot, 'tests', 'helpers', 'no-network-preload.mjs')).href];
  // A key in the environment changes nothing: these modes never read one.
  const env = { QCR_NETWORK_LOG: log, ANTHROPIC_API_KEY: 'not-a-key', OPENAI_API_KEY: 'not-a-key', QA_CORE_REVIEW_SEND_CODE: '1' };
  for (const mode of ['off', 'claude-code']) {
    fs.writeFileSync(log, '');
    const result = run(['--llm', mode, '--format', 'pretty,json,sarif,markdown,junit', '--dump-model'], dir, { env, nodeArgs: preload });
    assert.equal(result.status, 1, `${mode}: ${result.stderr}`);
    assert.equal(fs.readFileSync(log, 'utf8'), '', mode);
    const report = JSON.parse(fs.readFileSync(path.join(dir, '.qa-core', 'review', 'report.json'), 'utf8'));
    assert.deepEqual([report.mode.llm, report.files.map((file) => [file.file, file.tier])], [mode, [['spec/CartSpec.scala', 3], ['src/test/java/shop/LoginTest.java', 1], ['tests/cart.test.ts', 1], ['tests/test_login.py', 1]]]);
    assert.ok(!(result.stdout + result.stderr).includes('not-a-key'));
  }
  // The guard itself works: a fetch in such a process is logged and throws.
  const probe = spawnSync(process.execPath, [...preload, '-e', 'fetch("https://api.example.test/x")'], { encoding: 'utf8', env: { ...process.env, QCR_NETWORK_LOG: log } });
  assert.notEqual(probe.status, 0);
  assert.equal(fs.readFileSync(log, 'utf8'), 'fetch https://api.example.test/x\n');
});
