// LLM mode with a provider (SPEC.md Sections 16.1 to 16.3 and 18, Milestone 21): consent, the
// requests, and what a reply becomes in the report. No real provider is called: the base URL
// of each provider points at tests/helpers/fake-llm.mjs on 127.0.0.1, which answers with the
// stored replies of tests/fixtures/llm/replies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  anthropic, DEFAULT_MODELS, endpointOf, llmRules, openai, parseReply, RETRY_PROMPT, SUPPORTED_KEYWORDS, SYSTEM_PROMPT, validateSchema,
} from '../dist/index.js';
import { askOnTerminal, review } from '../dist/commands/review.js';
import { envelope, FAKE_KEY, fakeProvider, recorded, reviewIn, runCli } from './helpers/fake-llm.mjs';
import { llmProject, SECRET_TEXTS } from './helpers/llm.mjs';
import { readJson, schemaErrors, validatorFor } from './helpers/schema.mjs';

const FILES = ['tests/cart.test.ts', 'spec/CartSpec.scala', 'src/test/java/shop/LoginTest.java', 'tests/test_login.py'];
const schema = readJson('schemas', 'llm-output.schema.json');
const reportOf = (dir, output = '.qa-core/review') => JSON.parse(fs.readFileSync(path.join(dir, output, 'report.json'), 'utf8'));
const line = (finding) => `${finding.location.file}:${finding.location.startLine} ${finding.ruleId} ${finding.severity} ${finding.ruleName}`;
const fromLlm = (report) => report.findings.filter((finding) => finding.source === 'llm');
/** A review with no finding, missing case or disagreement. */
const NOTHING = JSON.stringify({ findings: [], missingCases: [], disagreements: [] });

/** Runs the review command in this process with a stand-in for the terminal, and returns what it printed. */
async function inProcess(argv, io) {
  const printed = { stdout: '', stderr: '' };
  const real = { stdout: process.stdout.write, stderr: process.stderr.write };
  process.stdout.write = (chunk) => ((printed.stdout += chunk), true);
  process.stderr.write = (chunk) => ((printed.stderr += chunk), true);
  try {
    // A usage error is thrown to the caller, which is cli.ts in a real run. It prints the message and exits with 2.
    const status = await review(argv, io).catch((error) => ((printed.stderr += `${error.name}: ${error.message}`), 2));
    return { ...printed, status };
  } finally {
    Object.assign(process.stdout, { write: real.stdout });
    Object.assign(process.stderr, { write: real.stderr });
  }
}

test('anthropic mode: the stored replies become QCR-L001 and QCR-L002, a file with no static rules gets its tests and verdicts, and the key stays in the header', async (t) => {
  const dir = llmProject(t);
  const fake = await fakeProvider(t);
  const result = await runCli(['--llm', 'anthropic', '--yes-send-code', '--format', 'pretty,json,sarif,markdown,junit'], dir, fake.env);
  assert.equal(result.status, 1, result.stderr);
  // Rule 2 of Section 16.2: before sending, which files, how many characters and which host.
  assert.deepEqual(result.stderr.split('\n'), [
    `qa-core-review: LLM review (anthropic, model claude-sonnet-5-5): 4 files, 1936 characters, to ${fake.host}, with 22 values redacted:`,
    '  tests/cart.test.ts (549 characters)', '  spec/CartSpec.scala (395 characters)', '  src/test/java/shop/LoginTest.java (486 characters)', '  tests/test_login.py (506 characters)', '',
  ]);
  const report = reportOf(dir);
  assert.deepEqual(schemaErrors('report.schema.json', report), []);
  assert.deepEqual([report.mode.llm, report.llm.model, report.llm.files, report.rulesRun.slice(-3)], ['anthropic', 'claude-sonnet-5-5', FILES, ['QCR-L000', 'QCR-L001', 'QCR-L002']]);
  assert.deepEqual(fromLlm(report).map(line), [
    'spec/CartSpec.scala:15 QCR-L001 warn llm-finding/no-assertion',
    'spec/CartSpec.scala:16 QCR-L001 warn llm-finding/flaky-timing',
    'src/test/java/shop/LoginTest.java:7 QCR-L002 info llm-missing-case',
    'tests/cart.test.ts:1 QCR-L002 info llm-missing-case',
    'tests/cart.test.ts:12 QCR-L001 warn llm-finding/weak-assertion',
    // The model said "error". An LLM finding is at most a warning, so the exit code does not depend on a model.
    'tests/cart.test.ts:17 QCR-L001 warn llm-finding/wrong-target',
    'tests/test_login.py:1 QCR-L002 info llm-missing-case',
    'tests/test_login.py:1 QCR-L002 info llm-missing-case',
    'tests/test_login.py:13 QCR-L001 info llm-finding/weak-assertion',
  ]);
  // The finding on line 99 of a 19-line file is dropped. Every finding has the fields of any other finding.
  const wrongTarget = report.findings.find((finding) => finding.ruleName === 'llm-finding/wrong-target');
  const { id, testId, ...rest } = wrongTarget;
  assert.deepEqual(rest, {
    ruleId: 'QCR-L001', ruleName: 'llm-finding/wrong-target', severity: 'warn', source: 'llm',
    message: 'The test calls a mock it made itself and never calls the login code, so it cannot fail.',
    // The evidence is the line as it was sent, so it holds nothing that redaction took out.
    evidence: 'login({ user: \'ana\', secret: "<redacted>", mail: \'<redacted>\' });', fix: 'Call the real login function and assert on the session it returns.',
    location: { file: 'tests/cart.test.ts', startLine: 17, startColumn: 3, endLine: 17, endColumn: 68 }, confidence: 'medium', suppressed: false,
    docsUrl: 'https://github.com/sprintsynergyio/qa-core-review/blob/main/docs/rules.md#qcr-l001',
  });
  const typescript = report.files.find((file) => file.file === 'tests/cart.test.ts');
  assert.deepEqual([/^[0-9a-f]{16}$/.test(id), typescript.tests.find((entry) => entry.id === testId).title], [true, 'logs in with the saved user']);
  assert.deepEqual(typescript.tests.map((entry) => [entry.title, entry.verdict, entry.findingIds.length]), [['adds the prices', 'review', 1], ['logs in with the saved user', 'fail', 3]]);
  const missing = report.findings.find((finding) => finding.ruleId === 'QCR-L002' && finding.location.file.endsWith('LoginTest.java'));
  // "LoginTest" is a suite of the file, so the missing case sits on its line. With no such suite it is on line 1.
  assert.deepEqual([missing.message, missing.fix, missing.location.startLine, missing.testId, missing.evidence], [
    'A case is not tested: new Login().with("ana", "") with an empty password', 'Add a test for it. Expected result: an IllegalArgumentException', 7, null, 'new Login().with("ana", "") with an empty password',
  ]);

  // The Scala file has no static rules. The tests the model named are tests of the report now, each with a verdict.
  // The entry inside the first test and the one past the end of the file are dropped.
  const scala = report.files.find((file) => file.file === 'spec/CartSpec.scala');
  assert.deepEqual([scala.parseStatus, scala.tier], ['llm-only', 3]);
  assert.deepEqual(scala.tests.map((entry) => [entry.title, entry.location.startLine, entry.location.endLine, entry.verdict, entry.findingIds.length]), [['adds an item', 8, 12, 'pass', 0], ['starts empty', 14, 17, 'review', 2]]);
  assert.deepEqual(report.findings.filter((finding) => finding.ruleId === 'QCR-X003'), []);
  assert.deepEqual([report.summary.tests, report.summary.pass, report.summary.review, report.summary.fail, report.summary.errors, report.summary.warnings, report.summary.infos], [7, 4, 2, 1, 1, 5, 8]);
  assert.deepEqual(report.summary.byLanguage.scala, { files: 1, tests: 2, errors: 0, warnings: 2 });
  // A disagreement is kept when the file has a static finding of that rule, and it removes nothing.
  assert.deepEqual(report.llm.disagreements, [{ file: 'tests/cart.test.ts', ruleId: 'QCR-W001', line: 18, reason: reviewIn('anthropic', 'tests/cart.test.ts').disagreements[0].reason }]);
  assert.equal(report.findings.filter((finding) => finding.ruleId === 'QCR-W001').length, 1);
  assert.match(result.stdout, /\nreview {2}spec\/CartSpec\.scala:14 {2}starts empty\n {2}QCR-L001 {2}warn {3}15:5 {2}The test makes a cart and never checks that it is empty\.\n/);
  assert.match(result.stdout, /static rules and anthropic . Java, Python, Scala, TypeScript\n/);
  assert.match(result.stdout, /\nBy language: Java 1 test, Python 2 tests, Scala 2 tests \(LLM only\), TypeScript 2 tests\.\n/);

  // The requests: one per file, to the Messages API, with the system prompt, the model and the redacted file.
  assert.deepEqual(fake.requests.map((request) => [request.method, request.url, request.attempt]).sort(), FILES.map(() => ['POST', '/v1/messages', 1]));
  assert.deepEqual(fake.requests.map((request) => request.file).sort(), [...FILES].sort());
  for (const request of fake.requests) {
    assert.deepEqual([request.headers['x-api-key'], request.headers['anthropic-version'], request.headers['content-type'], request.headers.authorization], [FAKE_KEY, '2023-06-01', 'application/json', undefined]);
    assert.deepEqual([Object.keys(request.body).sort(), request.body.model, request.body.system, request.body.messages.length, request.body.messages[0].role], [['max_tokens', 'messages', 'model', 'system'], 'claude-sonnet-5-5', SYSTEM_PROMPT, 1, 'user']);
    assert.deepEqual(JSON.parse(request.user.split('JSON schema for your reply:\n')[1]), schema);
    for (const secret of SECRET_TEXTS) assert.ok(!JSON.stringify(request.body).includes(secret), `${request.file}: the request holds ${secret}`);
  }
  assert.match(fake.requests.find((request) => request.file === 'spec/CartSpec.scala').user, /^Language: Scala\n[^]*\nStatic review: none \(no static adapter\)\nNormalized summary:\nnot available\nStatic findings already reported:\nnone\nTest file with line numbers:\n1: import org\.scalatest/);
  // Rule 5: the key is in no output and in no report file.
  const outputs = [result.stdout, result.stderr, ...fs.readdirSync(path.join(dir, '.qa-core', 'review')).map((name) => fs.readFileSync(path.join(dir, '.qa-core', 'review', name), 'utf8'))];
  assert.equal(outputs.length, 6);
  assert.ok(outputs.every((text) => !text.includes(FAKE_KEY)));
});

test('openai mode: Chat Completions with a JSON reply, the same mapping, and the default model or a named one', async (t) => {
  const dir = llmProject(t);
  // With no model named, each provider gets its default.
  assert.deepEqual(DEFAULT_MODELS, { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol' });
  const first = await fakeProvider(t);
  const unnamed = await runCli(['--llm', 'openai', '--yes-send-code', '--quiet', 'tests/test_login.py'], dir, first.env);
  assert.match(unnamed.stderr, /^qa-core-review: LLM review \(openai, model gpt-6\.2-sol\): 1 file/);
  assert.deepEqual(first.requests.map((request) => request.body.model), ['gpt-6.2-sol']);

  // A model in the config wins over the default.
  const fake = await fakeProvider(t);

  fs.writeFileSync(path.join(dir, 'qa-core-review.config.json'), JSON.stringify({ llm: { mode: 'openai', model: 'fixture-model' } }));
  const result = await runCli(['--quiet'], dir, { ...fake.env, QA_CORE_REVIEW_SEND_CODE: '1' });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, new RegExp(`^qa-core-review: LLM review \\(openai, model fixture-model\\): 4 files, 1936 characters, to ${fake.host}, with 22 values redacted:\\n`));
  const report = reportOf(dir);
  assert.deepEqual([report.mode.llm, report.llm.model, report.llm.files], ['openai', 'fixture-model', FILES]);
  assert.deepEqual(fromLlm(report).map(line).filter((entry) => entry.startsWith('tests/cart')), [
    'tests/cart.test.ts:1 QCR-L002 info llm-missing-case', 'tests/cart.test.ts:12 QCR-L001 warn llm-finding/weak-assertion', 'tests/cart.test.ts:17 QCR-L001 warn llm-finding/wrong-target',
  ]);
  assert.deepEqual([fromLlm(report).length, report.summary.tests, report.files.find((file) => file.file === 'spec/CartSpec.scala').tests.length], [9, 7, 2]);
  assert.deepEqual(fake.requests.map((request) => [request.method, request.url]), FILES.map(() => ['POST', '/v1/chat/completions']));
  for (const request of fake.requests) {
    assert.deepEqual([request.headers.authorization, request.headers['x-api-key']], [`Bearer ${FAKE_KEY}`, undefined]);
    assert.deepEqual([Object.keys(request.body).sort(), request.body.model, request.body.response_format, request.body.messages.map((message) => message.role), request.body.messages[0].content],
      [['messages', 'model', 'response_format'], 'fixture-model', { type: 'json_object' }, ['system', 'user'], SYSTEM_PROMPT]);
  }
  assert.ok(![result.stdout, result.stderr, JSON.stringify(report)].some((text) => text.includes(FAKE_KEY)));
  // --llm-model wins over the config, and --llm off over the mode of the config.
  fake.requests.length = 0;
  await runCli(['--llm-model', 'other-model', '--yes-send-code', 'tests/test_login.py'], dir, fake.env);
  assert.deepEqual([fake.requests.map((request) => request.body.model), reportOf(dir).llm], [['other-model'], { model: 'other-model', files: ['tests/test_login.py'], disagreements: [] }]);
  const off = await runCli(['--llm', 'off', '--stdout', 'json'], dir, fake.env);
  assert.deepEqual([JSON.parse(off.stdout).mode.llm, JSON.parse(off.stdout).llm, fake.requests.length], ['off', undefined, 1]);
});

test('consent: a run with no terminal needs --yes-send-code or QA_CORE_REVIEW_SEND_CODE=1, and a run on a terminal asks first', async (t) => {
  const dir = llmProject(t);
  const fake = await fakeProvider(t);
  // No terminal and no consent: exit 2 before a file is read, and nothing is sent.
  const refused = await runCli(['--llm', 'anthropic', '--output', 'refused'], dir, fake.env);
  assert.deepEqual([refused.status, refused.stdout, fake.requests.length, fs.existsSync(path.join(dir, 'refused'))], [2, '', 0, false]);
  assert.equal(refused.stderr.split('\n')[0], `qa-core-review: LLM mode "anthropic" sends test code to ${fake.host}. This run has no terminal to ask you on, so confirm it with --yes-send-code or QA_CORE_REVIEW_SEND_CODE=1`);
  // Only "1" is consent.
  assert.equal((await runCli(['--llm', 'anthropic'], dir, { ...fake.env, QA_CORE_REVIEW_SEND_CODE: 'true' })).status, 2);
  assert.equal((await runCli(['--llm', 'anthropic', '--quiet'], dir, { ...fake.env, QA_CORE_REVIEW_SEND_CODE: '1' })).status, 1);
  assert.equal(fake.requests.length, 4);

  // On a terminal the question comes after the list of what would be sent. Anything but y or yes sends nothing.
  for (const [answer, sends] of [['n', false], ['', false], ['no way', false], ['y', true], [' YES ', true]]) {
    fake.requests.length = 0;
    const questions = [];
    const result = await inProcess(['--llm', 'anthropic', '--root', dir, '--quiet'], { interactive: true, env: fake.env, ask: (question) => (questions.push(question), Promise.resolve(answer)) });
    assert.deepEqual(questions, [`Send 4 files to ${fake.host}? (y/N) `], answer);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, new RegExp(`^qa-core-review: LLM review \\(anthropic, model claude-sonnet-5-5\\): 4 files, 1936 characters, to ${fake.host}, with 22 values redacted:\\n {2}tests/cart\\.test\\.ts \\(549 characters\\)\\n`));
    assert.deepEqual([fake.requests.length, reportOf(dir).mode.llm, result.stderr.includes('qa-core-review: Nothing was sent. The report has the static findings only.\n'), fromLlm(reportOf(dir)).length],
      sends ? [4, 'anthropic', false, 9] : [0, 'off', true, 0], answer);
  }
  // With the flag, or the variable, a terminal is not asked. With one file the question says "1 file".
  const asked = [];
  const ask = (question) => (asked.push(question), Promise.resolve('n'));
  await inProcess(['--llm', 'anthropic', '--root', dir, '--quiet', '--yes-send-code'], { interactive: true, env: fake.env, ask });
  await inProcess(['--llm', 'anthropic', '--root', dir, '--quiet'], { interactive: true, env: { ...fake.env, QA_CORE_REVIEW_SEND_CODE: '1' }, ask });
  assert.deepEqual(asked, []);
  await inProcess(['--llm', 'anthropic', '--root', dir, '--quiet', path.join(dir, 'tests', 'test_login.py')], { interactive: true, env: fake.env, ask });
  assert.deepEqual(asked, [`Send 1 file to ${fake.host}? (y/N) `]);
  // The real question is written to stderr, so stdout stays free for the report, and one line is read from stdin.
  assert.equal(typeof askOnTerminal, 'function');
  const { spawnSync } = await import('node:child_process');
  const asking = spawnSync(process.execPath, ['--input-type=module', '-e', `import { askOnTerminal } from ${JSON.stringify(new URL('../dist/commands/review.js', import.meta.url).href)}; console.log(JSON.stringify(await askOnTerminal('Send 4 files to host? (y/N) ')));`], { input: 'y\nmore\n', encoding: 'utf8' });
  assert.deepEqual([asking.status, asking.stdout, asking.stderr], [0, '"y"\n', 'Send 4 files to host? (y/N) ']);
  // With no terminal and no consent the command refuses. (The default, read from stdin and stderr, is what the first lines of this test ran.)
  const noTerminal = await inProcess(['--llm', 'anthropic', '--root', dir], { interactive: false, env: fake.env });
  assert.deepEqual([noTerminal.status, noTerminal.stdout], [2, '']);
  assert.match(noTerminal.stderr, /This run has no terminal to ask you on/);
  // Nothing to send: no question, no request. The report still says which mode ran.
  fake.requests.length = 0;
  const empty = await inProcess(['--llm', 'anthropic', '--root', dir, '--quiet', path.join(dir, 'pom.xml')], { interactive: true, env: fake.env, ask });
  assert.deepEqual([empty.status, empty.stderr, fake.requests.length, asked.length, reportOf(dir).llm], [0, 'qa-core-review: LLM review (anthropic): no test file to send.\n', 0, 1, { model: 'claude-sonnet-5-5', files: [], disagreements: [] }]);
});

test('a call that cannot work is refused before anything is read: no key, a base URL that is not safe', async (t) => {
  const dir = llmProject(t);
  const usage = async (args, env, message) => {
    const result = await runCli([...args, '--yes-send-code', '--output', 'never'], dir, { ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9', OPENAI_BASE_URL: 'http://127.0.0.1:9/v1', ...env });
    assert.deepEqual([result.status, result.stdout, fs.existsSync(path.join(dir, 'never'))], [2, '', false], result.stderr);
    assert.ok(result.stderr.startsWith(`qa-core-review: ${message}\n`), result.stderr);
    assert.ok(!result.stderr.includes(FAKE_KEY));
  };
  await usage(['--llm', 'anthropic'], {}, 'LLM mode "anthropic" needs your key in the ANTHROPIC_API_KEY environment variable');
  await usage(['--llm', 'openai', '--llm-model', 'm'], { OPENAI_API_KEY: '  ' }, 'LLM mode "openai" needs your key in the OPENAI_API_KEY environment variable');
  await usage(['--llm', 'anthropic'], { ANTHROPIC_API_KEY: FAKE_KEY, ANTHROPIC_BASE_URL: 'http://proxy.example.test' }, 'ANTHROPIC_BASE_URL must start with https:// (http:// is allowed for localhost only)');
  await usage(['--llm', 'openai', '--llm-model', 'm'], { OPENAI_API_KEY: FAKE_KEY, OPENAI_BASE_URL: 'not a url' }, 'OPENAI_BASE_URL is not a URL');
  await usage(['--llm', 'anthropic'], { ANTHROPIC_API_KEY: FAKE_KEY, ANTHROPIC_BASE_URL: `https://user:${FAKE_KEY}@proxy.example.test` }, 'ANTHROPIC_BASE_URL must not hold a user name or a password');
  // Where the requests go: the provider itself, or a base URL from the environment. A slash at the end does not matter.
  assert.deepEqual([
    endpointOf(anthropic, {}).href, endpointOf(openai, {}).href, endpointOf(anthropic, { ANTHROPIC_BASE_URL: 'https://proxy.example.test/llm/' }).href,
    endpointOf(openai, { OPENAI_BASE_URL: 'http://localhost:4000/v1' }).href, endpointOf(openai, { OPENAI_BASE_URL: 'http://[::1]:4000/v1/' }).href, endpointOf(anthropic, { ANTHROPIC_BASE_URL: '  ' }).href,
  ], [
    'https://api.anthropic.com/v1/messages', 'https://api.openai.com/v1/chat/completions', 'https://proxy.example.test/llm/v1/messages',
    'http://localhost:4000/v1/chat/completions', 'http://[::1]:4000/v1/chat/completions', 'https://api.anthropic.com/v1/messages',
  ]);
  assert.throws(() => endpointOf(openai, { OPENAI_BASE_URL: 'ftp://localhost/v1' }), /OPENAI_BASE_URL must start with https:\/\//);
});

test('a reply that is not valid JSON for the schema is asked for once more, then the file gets QCR-L000; the run goes on', async (t) => {
  const dir = llmProject(t);
  const good = recorded('anthropic', 'tests/test_login.py');
  const fake = await fakeProvider(t, ({ provider, file, attempt }) => {
    // The TypeScript file: text that is not JSON, then a good reply. The Java file: wrong for the schema twice.
    if (file === 'tests/cart.test.ts') return { json: attempt === 1 ? envelope(provider, 'Here is my review: the tests look fine.') : recorded(provider, file) };
    if (file.endsWith('LoginTest.java')) return { json: envelope(provider, JSON.stringify({ findings: [{ line: 'twelve', category: 'other', severity: 'warn', message: 'm', fix: 'f' }], missingCases: [], disagreements: [] })) };
    // The Scala file: JSON in a code fence with a sentence in front is still read. The Python file: its stored reply.
    if (file.endsWith('.scala')) return { json: envelope(provider, `Sure.\n\`\`\`json\n${recorded(provider, file).content[0].text}\n\`\`\`\n`) };
    return { json: good };
  });
  const result = await runCli(['--llm', 'anthropic', '--yes-send-code', '--quiet'], dir, fake.env);
  assert.equal(result.status, 1, result.stderr);
  const report = reportOf(dir);
  assert.deepEqual(fake.requests.map((request) => `${request.file} ${request.attempt}`).sort(), [
    'spec/CartSpec.scala 1', 'src/test/java/shop/LoginTest.java 1', 'src/test/java/shop/LoginTest.java 2', 'tests/cart.test.ts 1', 'tests/cart.test.ts 2', 'tests/test_login.py 1',
  ]);
  // The second request carries the first reply and the sentence of the spec.
  const retry = fake.requests.find((request) => request.file === 'tests/cart.test.ts' && request.attempt === 2);
  assert.deepEqual(retry.body.messages.map((message) => [message.role, message.content.slice(0, 40)]), [
    ['user', 'Language: TypeScript\nFramework: vitest ('], ['assistant', 'Here is my review: the tests look fine.'], ['user', RETRY_PROMPT.slice(0, 40)],
  ]);
  assert.equal(RETRY_PROMPT, 'Your last reply was not valid JSON for the schema. Reply with JSON only.');
  assert.deepEqual(fromLlm(report).filter((finding) => finding.location.file === 'tests/cart.test.ts').length, 3);
  assert.deepEqual(report.files.find((file) => file.file === 'spec/CartSpec.scala').tests.map((entry) => entry.title), ['adds an item', 'starts empty']);
  const unavailable = report.findings.filter((finding) => finding.ruleId === 'QCR-L000');
  assert.deepEqual(unavailable.map((finding) => [line(finding), finding.message, finding.testId, finding.confidence, finding.fix]), [[
    'src/test/java/shop/LoginTest.java:1 QCR-L000 info llm-unavailable',
    'The LLM review of this file did not run: the reply was not valid JSON for the schema, also after one retry (/findings/0/line must be a whole number).', null, 'medium',
    'The static findings do not depend on it. Run the review again, or see docs/llm.md for what each reason means.',
  ]]);
  // The file was sent, so it is in the list, and its static review is whole.
  assert.deepEqual([report.llm.files, report.files.find((file) => file.file.endsWith('LoginTest.java')).tests[0].verdict], [FILES, 'pass']);
  assert.deepEqual(schemaErrors('report.schema.json', report), []);
});

test('the run never fails because of the provider: HTTP errors, a timeout, a dead host and an empty reply all end in QCR-L000 with the static result', async (t) => {
  const dir = llmProject(t);
  const staticOnly = await runCli(['--stdout', 'json'], dir);
  const staticReport = JSON.parse(staticOnly.stdout);
  const staticLines = staticReport.findings.filter((finding) => finding.ruleId !== 'QCR-X003').map(line);
  const check = async (fake, extra = []) => {
    // The same exit code and the same static findings as the same run with no LLM.
    const plain = extra.length === 0 ? staticOnly : await runCli(['--stdout', 'json', ...extra], dir);
    const result = await runCli(['--llm', 'anthropic', '--yes-send-code', '--quiet', ...extra], dir, fake.env);
    assert.equal(result.status, plain.status, result.stderr);
    const report = reportOf(dir);
    assert.deepEqual(report.findings.filter((finding) => finding.source === 'static' && finding.ruleId !== 'QCR-X003').map(line), extra.length === 0 ? staticLines : JSON.parse(plain.stdout).findings.filter((finding) => finding.ruleId !== 'QCR-X003').map(line));
    assert.deepEqual(schemaErrors('report.schema.json', report), []);
    assert.ok(![result.stdout, result.stderr, JSON.stringify(report)].some((text) => text.includes(FAKE_KEY)));
    return { result, report, reasons: report.findings.filter((finding) => finding.ruleId === 'QCR-L000').map((finding) => `${finding.location.file}: ${finding.evidence}`) };
  };

  // HTTP 500 for one file: that file gets QCR-L000, the others are reviewed. A message in the error body is shown.
  const flaky = await fakeProvider(t, ({ provider, file }) => (file === 'tests/test_login.py' ? { status: 500, json: { type: 'error', error: { type: 'api_error', message: 'Overloaded,\n try again' } } } : { json: recorded(provider, file) }));
  const one = await check(flaky);
  assert.deepEqual(one.reasons, [`tests/test_login.py: ${flaky.host} answered with HTTP 500 (Overloaded, try again)`]);
  assert.deepEqual([flaky.requests.length, fromLlm(one.report).filter((finding) => finding.ruleId === 'QCR-L001').length], [4, 4]);

  // HTTP 401: the key is wrong, so the files still waiting are not sent. An error body that repeats the key is masked.
  const denied = await fakeProvider(t, ({ headers }) => ({ status: 401, json: { error: { message: `invalid x-api-key ${headers['x-api-key']}` } } }));
  const two = await check(denied);
  assert.ok(two.reasons.length >= 1 && two.reasons.every((reason) => reason.endsWith(`${denied.host} answered with HTTP 401 (invalid x-api-key ***)`)), two.reasons.join('\n'));
  assert.deepEqual(two.report.llm.files.length, denied.requests.length);
  // One file at a time shows the stop exactly: the first file fails, the other three are named and keep QCR-X003 where they had it.
  fs.writeFileSync(path.join(dir, 'qa-core-review.config.json'), JSON.stringify({ llm: { maxFilesPerRun: 20 } }));
  const single = await fakeProvider(t, () => ({ status: 403, text: 'Forbidden' }));
  const three = await check(single, ['spec/CartSpec.scala']);
  assert.deepEqual([three.reasons, three.report.findings.filter((finding) => finding.ruleId === 'QCR-X003').length], [[`spec/CartSpec.scala: ${single.host} answered with HTTP 403`], 0]);

  // No reply in time (llm.timeoutMs).
  fs.writeFileSync(path.join(dir, 'qa-core-review.config.json'), JSON.stringify({ llm: { timeoutMs: 1000 } }));
  const slow = await fakeProvider(t, ({ provider, file }) => ({ json: recorded(provider, file), delayMs: file === 'tests/cart.test.ts' ? 8000 : 0 }));
  const four = await check(slow);
  assert.deepEqual(four.reasons, [`tests/cart.test.ts: no reply from ${slow.host} within 1000 ms`]);
  fs.rmSync(path.join(dir, 'qa-core-review.config.json'));

  // A reply with no text, and a body that is not JSON.
  const hollow = await fakeProvider(t, ({ file }) => (file.endsWith('.py') ? { text: '<html>gateway</html>' } : { json: { type: 'message', content: [{ type: 'tool_use', id: 'x', name: 'y', input: {} }] } }));
  const five = await check(hollow);
  assert.deepEqual(five.reasons.sort(), FILES.map((file) => `${file}: the reply of ${hollow.host} had no text`).sort());

  // Nothing listens at the address: one QCR-L000, and a notice names the files that were not sent after that.
  const six = await check({ env: { ...hollow.env, ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' } }, ['tests/cart.test.ts', 'tests/test_login.py', '--rules', 'QCR-L000,QCR-A001']);
  assert.equal(six.reasons.length >= 1 && six.reasons.every((reason) => /: the request to 127\.0\.0\.1:9 failed \(.+\)$/.test(reason)), true, six.reasons.join('\n'));
  assert.deepEqual(six.report.llm.files.length + (/(\d) files? (was|were) not sent after that error/.exec(six.result.stderr)?.[1] ?? 0) * 1, 2);
});

test('settings: llm.allowErrors, rules that are off, a suppression, diff mode, the size limit, the subject and redaction off', async (t) => {
  const dir = llmProject(t);
  const fake = await fakeProvider(t);
  const config = (value) => fs.writeFileSync(path.join(dir, 'qa-core-review.config.json'), JSON.stringify(value));
  const lines = async (args = []) => {
    fake.requests.length = 0;
    const result = await runCli(['--llm', 'anthropic', '--yes-send-code', '--quiet', ...args], dir, fake.env);
    return { result, report: reportOf(dir), lines: fromLlm(reportOf(dir)).map(line) };
  };
  // llm.allowErrors: the "error" of the model is kept, and it counts for the verdict.
  config({ llm: { allowErrors: true } });
  const allowed = await lines(['tests/cart.test.ts']);
  assert.deepEqual(allowed.lines, ['tests/cart.test.ts:1 QCR-L002 info llm-missing-case', 'tests/cart.test.ts:12 QCR-L001 warn llm-finding/weak-assertion', 'tests/cart.test.ts:17 QCR-L001 error llm-finding/wrong-target']);
  // A level in the config is the level of every finding of the rule. A rule that is off gives nothing, from the config or from --disable.
  config({ rules: { 'QCR-L001': 'info', 'QCR-L002': 'off' } });
  assert.deepEqual((await lines(['tests/cart.test.ts'])).lines, ['tests/cart.test.ts:12 QCR-L001 info llm-finding/weak-assertion', 'tests/cart.test.ts:17 QCR-L001 info llm-finding/wrong-target']);
  config({ rules: { 'QCR-L002': 'warn' } });
  const disabled = await lines(['tests/cart.test.ts', '--disable', 'QCR-L001']);
  assert.deepEqual([disabled.lines, disabled.report.rulesRun.slice(-2)], [['tests/cart.test.ts:1 QCR-L002 warn llm-missing-case'], ['QCR-L000', 'QCR-L002']]);
  assert.deepEqual((await lines(['tests/cart.test.ts', '--rules', 'QCR-L001,QCR-W001'])).report.rulesRun, ['QCR-W001', 'QCR-L001']);
  fs.rmSync(path.join(dir, 'qa-core-review.config.json'));

  // A suppression comment with a reason covers an LLM finding like any other.
  const cart = path.join(dir, 'tests', 'cart.test.ts');
  const original = fs.readFileSync(cart, 'utf8');
  fs.writeFileSync(cart, original.replace("  expect(total([1, 2])).toBe(3);", "  // qa-core-review-disable-next-line QCR-L001 -- decimals are covered in money.test.ts\n  expect(total([1, 2])).toBe(3);"));
  const answers = await fakeProvider(t, ({ provider }) => ({ json: envelope(provider, JSON.stringify({ findings: [{ line: 13, category: 'weak-assertion', severity: 'warn', message: 'One sum only.', fix: 'Add decimals.' }], missingCases: [], disagreements: [] })) }));
  await runCli(['--llm', 'anthropic', '--yes-send-code', '--quiet', 'tests/cart.test.ts'], dir, answers.env);
  assert.deepEqual(fromLlm(reportOf(dir)).map((finding) => [line(finding), finding.suppressed]), [['tests/cart.test.ts:13 QCR-L001 warn llm-finding/weak-assertion', true]]);
  assert.equal(reportOf(dir).summary.suppressed, 1);
  fs.writeFileSync(cart, original);

  // A file over llm.maxCharsPerFile is not sent and gets QCR-L000, in a provider mode and in claude-code mode.
  config({ llm: { maxCharsPerFile: 540 } });
  const long = await lines();
  assert.deepEqual(fake.requests.map((request) => request.file).sort(), ['spec/CartSpec.scala', 'src/test/java/shop/LoginTest.java']);
  assert.deepEqual(long.report.findings.filter((finding) => finding.ruleId === 'QCR-L000').map((finding) => `${finding.location.file}: ${finding.message}`), [
    'tests/cart.test.ts: The LLM review of this file did not run: the file has 602 characters and llm.maxCharsPerFile is 540.',
    'tests/test_login.py: The LLM review of this file did not run: the file has 690 characters and llm.maxCharsPerFile is 540.',
  ]);
  assert.equal(long.result.stderr.includes('left out'), false);
  const prompt = await runCli(['--llm', 'claude-code', '--quiet'], dir, fake.env);
  assert.deepEqual([reportOf(dir).findings.filter((finding) => finding.ruleId === 'QCR-L000').length, prompt.stderr.includes('left out')], [2, false]);
  assert.match(fs.readFileSync(path.join(dir, '.qa-core', 'review', 'llm-prompt.md'), 'utf8'), /\n- tests\/cart\.test\.ts: left out of the LLM review, because it has 602 characters and llm\.maxCharsPerFile is 540\.\n/);
  config({ llm: { maxCharsPerFile: 540 }, rules: { 'QCR-L000': 'off' } });
  assert.deepEqual([(await lines()).report.findings.filter((finding) => finding.ruleId === 'QCR-L000'), (await runCli(['--llm', 'claude-code', '--stdout', 'json'], dir, fake.env)).stdout.includes('QCR-L000')], [[], false]);

  // llm.includeSubject sends the module under test with its test file. llm.redact: false sends the files as they are.
  config({ llm: { includeSubject: true, redact: false } });
  const subject = await lines(['tests/cart.test.ts']);
  assert.match(subject.result.stderr, /: 1 file, \d+ characters, to [\d.:]+, not redacted:\n {2}tests\/cart\.test\.ts \(602 characters\) with src\/cart\.ts \(\d+ characters\)\n/);
  assert.match(fake.requests[0].user, /\nSubject module: src\/cart\.ts\n1: \/\/ The module under test of tests\/cart\.test\.ts\.\n2: const adminEmail = 'owner@example\.test';\n/);
  assert.ok(fake.requests[0].user.includes("4: const password = 'hunter2-not-real';"));
  fs.rmSync(path.join(dir, 'qa-core-review.config.json'));
});

test('diff mode: only the findings in changed tests are kept, and only the changed tests of a file with no static rules', async (t) => {
  const dir = llmProject(t);
  const { execFileSync } = await import('node:child_process');
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.test', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.test' } });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'start');
  // One line changes in the second TypeScript test and one in the second Scala test.
  const edit = (file, from, to) => fs.writeFileSync(path.join(dir, file), fs.readFileSync(path.join(dir, file), 'utf8').replace(from, to));
  edit('tests/cart.test.ts', 'setTimeout(resolve, 3000)', 'setTimeout(resolve, 2000)');
  edit('spec/CartSpec.scala', 'Thread.sleep(500)', 'Thread.sleep(400)');
  const fake = await fakeProvider(t);
  const result = await runCli(['--llm', 'anthropic', '--yes-send-code', '--quiet', '--diff', 'HEAD'], dir, fake.env);
  assert.equal(result.status, 1, result.stderr);
  const report = reportOf(dir);
  assert.deepEqual(fake.requests.map((request) => request.file).sort(), ['spec/CartSpec.scala', 'tests/cart.test.ts']);
  // Kept: the findings in the two changed tests, and the missing case of the changed file. Not kept: the finding on line 12, in a test that did not change.
  assert.deepEqual(fromLlm(report).map(line), [
    'spec/CartSpec.scala:15 QCR-L001 warn llm-finding/no-assertion', 'spec/CartSpec.scala:16 QCR-L001 warn llm-finding/flaky-timing',
    'tests/cart.test.ts:1 QCR-L002 info llm-missing-case', 'tests/cart.test.ts:17 QCR-L001 warn llm-finding/wrong-target',
  ]);
  assert.deepEqual(report.files.map((file) => [file.file, file.tests.map((entry) => entry.title)]), [['spec/CartSpec.scala', ['starts empty']], ['tests/cart.test.ts', ['logs in with the saved user']]]);
  assert.deepEqual([report.mode, report.summary.tests], [{ diffBase: 'HEAD', llm: 'anthropic' }, 2]);
});

test('the reply schema: the stored replies are valid, the checker of the tool agrees with ajv, and the text of a reply is found in each provider shape', () => {
  const ajv = validatorFor('llm-output.schema.json');
  for (const provider of ['anthropic', 'openai']) {
    for (const file of FILES) {
      const value = reviewIn(provider, file);
      assert.deepEqual([ajv(value), validateSchema(value, schema)], [true, []], `${provider} ${file}`);
      assert.deepEqual(reviewIn('openai', file), reviewIn('anthropic', file));
    }
  }
  // Every keyword of the schema is one the checker knows.
  const keywords = new Set();
  JSON.stringify(schema, (key, value) => { if (value && typeof value === 'object' && !Array.isArray(value)) for (const name of Object.keys(value)) keywords.add(name); return value; });
  const names = ['tests', 'findings', 'missingCases', 'disagreements', 'title', 'startLine', 'endLine', 'line', 'category', 'severity', 'message', 'fix', 'describe', 'scenario', 'expected', 'ruleId', 'reason'];
  assert.deepEqual([...keywords].filter((keyword) => !names.includes(keyword) && !SUPPORTED_KEYWORDS.includes(keyword)), []);
  const base = { findings: [], missingCases: [], disagreements: [] };
  const finding = { line: 3, category: 'other', severity: 'warn', message: 'm', fix: 'f' };
  const cases = [
    [base, null], [{ ...base, tests: [{ title: 't', startLine: 1, endLine: 2 }] }, null], [{ ...base, findings: [finding] }, null],
    [{ findings: [], missingCases: [] }, 'the reply is missing the required key "disagreements"'],
    [{ ...base, extra: 1 }, '/extra unknown key "extra"'],
    [{ ...base, findings: Array.from({ length: 11 }, () => finding) }, '/findings must have at most 10 items'],
    [{ ...base, findings: [{ ...finding, line: 0 }] }, '/findings/0/line must be at least 1'],
    [{ ...base, findings: [{ ...finding, category: 'style' }] }, '/findings/0/category must be one of "no-assertion", "weak-assertion", "cannot-fail", "wrong-target", "over-mocking", "flaky-timing", "brittle-selector", "swallowed-error", "missing-cleanup", "skipped-or-focused", "other"'],
    [{ ...base, findings: [{ ...finding, message: 'x'.repeat(301) }] }, '/findings/0/message must have at most 300 characters'],
    [{ ...base, missingCases: [{ describe: 'd', scenario: 's' }] }, '/missingCases/0 is missing the required key "expected"'],
    [{ ...base, tests: [{ title: 'x'.repeat(201), startLine: 1, endLine: 1 }] }, '/tests/0/title must have at most 200 characters'],
    [{ ...base, disagreements: [{ ruleId: 7, line: 1, reason: 'r' }] }, '/disagreements/0/ruleId must be a string'],
    [[], 'the reply must be an object'],
  ];
  for (const [value, problem] of cases) {
    const parsed = parseReply(JSON.stringify(value));
    assert.deepEqual(['reply' in parsed ? null : parsed.problem, ajv(value)], [problem, problem === null], JSON.stringify(value).slice(0, 80));
  }
  assert.deepEqual([parseReply('no json here'), parseReply(''), parseReply('{ "findings": [')], [{ problem: 'it is not JSON' }, { problem: 'it is not JSON' }, { problem: 'it is not JSON' }]);
  assert.deepEqual(parseReply(`\`\`\`json\n${NOTHING}\n\`\`\``), { reply: JSON.parse(NOTHING) });
  assert.deepEqual(parseReply(`My review:\n${NOTHING}\nThat is all.`), { reply: JSON.parse(NOTHING) });

  // Where the text of a reply is, per provider, and what is not a reply.
  assert.deepEqual([anthropic.text(recorded('anthropic', FILES[0])) === recorded('anthropic', FILES[0]).content[0].text, anthropic.text({ content: [{ type: 'text', text: 'a' }, { type: 'thinking' }, { type: 'text', text: 'b' }] }),
    anthropic.text({ content: [] }), anthropic.text({ content: 'x' }), anthropic.text(null)], [true, 'ab', null, null, null]);
  assert.deepEqual([openai.text(recorded('openai', FILES[0])) === recorded('openai', FILES[0]).choices[0].message.content, openai.text({ choices: [] }), openai.text({ choices: [{ message: { content: null } }] }), openai.text({ choices: [7] }), openai.text('x')],
    [true, null, null, null, null]);
  assert.deepEqual(llmRules.map((rule) => rule.id), ['QCR-L000', 'QCR-L001', 'QCR-L002']);
});
