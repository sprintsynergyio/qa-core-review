// The Go adapter (SPEC.md Section 9.4): golden models, vocabulary, capabilities, the Go idioms
// the normalizer must read, detection and robustness. Rule fixtures live in tests/rules.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as V from '../../dist/adapters/go/vocab.js';
import { builtinAdapters, goAdapter, resolveConfig, runReview } from '../../dist/index.js';
import { capabilityFilled, fixtureRoot, normalizeProject, normalizeText } from '../helpers/adapter-suite.mjs';
import { expectGolden } from '../helpers/golden.mjs';
import { repoRoot, schemaErrors } from '../helpers/schema.mjs';

const FOLDERS = { 'go-testing': ['shop/cart_test.go', 'shop/helpers_test.go'], testify: ['store/checks_test.go', 'store/suite_test.go'] };
const model = (body, imports = '"testing"') => normalizeText(goAdapter, 'shop/x_test.go', `package shop\n\nimport (\n${imports}\n)\n\n${body}\n`);
const testOf = async (body, imports) => (await model(body, imports)).tests[0];
const cli = path.join(repoRoot, 'dist', 'cli.js');

/** Writes a small project, reviews it, and returns its findings as `rule file:line`. */
async function review(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-go-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries({ 'go.mod': 'module example.test/shop\n', ...files })) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  return report.findings.filter((finding) => finding.severity !== 'info').map((finding) => `${finding.ruleId} ${finding.location.file}:${finding.location.startLine}`).sort();
}

test('the go adapter is registered before the generic adapter and claims .go files', () => {
  assert.equal(builtinAdapters.at(-1).id, 'generic');
  assert.equal(builtinAdapters.filter((adapter) => adapter.extensions.includes('.go')).map((adapter) => adapter.id).join(','), 'go');
});

test('the golden fixtures match their models and the schema, and together fill every capability', async () => {
  const all = [];
  for (const [folder, files] of Object.entries(FOLDERS)) {
    const root = fixtureRoot('adapters', 'go', folder);
    const results = await normalizeProject(goAdapter, root);
    assert.deepEqual(results.map((entry) => entry.file), files);
    for (const { file, model: normalized } of results) {
      assert.deepEqual(schemaErrors('model.schema.json', normalized), [], file);
      expectGolden(normalized, path.join(root, `${file}.model.json`));
      assert.deepEqual([normalized.language, normalized.adapter, normalized.tier, normalized.runner, normalized.parseStatus], ['go', 'go', 2, 'go-testing', 'ok']);
    }
    all.push(...results);
  }
  for (const capability of goAdapter.capabilities) assert.ok(all.some((entry) => capabilityFilled(capability, entry.model)), capability);
});

test('every vocabulary entry appears in a golden fixture', () => {
  const text = Object.entries(FOLDERS).flatMap(([folder, files]) => files.map((file) => fs.readFileSync(fixtureRoot('adapters', 'go', folder, file), 'utf8'))).join('\n');
  const has = (entry, written = entry) => assert.ok(written instanceof RegExp ? written.test(text) : text.includes(written), entry);
  for (const pkg of [V.TESTING_PACKAGE, V.SUITE_PACKAGE, ...Object.keys(V.CHECK_PACKAGES), ...V.MOCK_PACKAGES]) has(pkg, `"${pkg}"`);
  for (const prefix of [V.TEST_PREFIX, V.MAIN_TEST, ...V.NOT_TESTS]) has(prefix, `func ${prefix}`);
  for (const type of V.T_TYPES) has(type, new RegExp(`testing\\.${type}\\b`));
  for (const name of [...Object.keys(V.FAIL_METHODS), ...V.SKIP_METHODS, V.RUN_METHOD, V.PARALLEL_METHOD, V.CLEANUP_METHOD, ...Object.keys(V.AUTO_MANAGED), V.SUITE_T,
    ...V.SUITE_CHECKERS, V.CHECKER_FACTORY, V.SUITE_RUN, ...Object.keys(V.TESTIFY_CHECKS), ...V.STOPPING_CHECKS, ...V.CONDITION_WAITS, ...V.COUNT_METHODS, V.MOCK_STUB,
    ...Object.keys(V.MOCK_CHECKS), V.GOMOCK_EXPECT, ...V.MOCK_REPLIES, ...V.OPTIONAL_CALLS, ...V.RELEASE_METHODS]) has(name, `.${name}(`);
  for (const name of Object.keys(V.SUITE_HOOKS)) has(name, `) ${name}(`);
  for (const name of [...V.COUNT_CALLS, ...V.ERROR_MATCHERS, `${V.TIME_PACKAGE}.${V.SLEEP_CALL}`, `${V.TIME_PACKAGE}.${V.AFTER_CALL}`, ...Object.keys(V.RESOURCE_CALLS), ...V.RELEASE_CALLS, V.ENV_SET, ...V.STOP_CALLS]) has(name, `${name}(`);
  for (const operator of Object.keys(V.COMPARISONS)) has(operator, ` ${operator} `);
  for (const field of V.STATUS_FIELDS) has(field, `.${field} `);
  for (const name of [...Object.keys(V.HTTP_STATUS), ...Object.keys(V.DURATIONS)]) has(name, `.${name}`);
  for (const comment of V.BUILD_CONSTRAINTS) has(comment, `${comment} `);
  has(V.STOPPING_PACKAGE, `/${V.STOPPING_PACKAGE}"`);
  assert.ok(text.includes(' ErrEmptyCart') && V.ERROR_SENTINEL.test('ErrEmptyCart') && V.ERROR_SENTINEL.test('pricing.ErrExpired'), 'ERROR_SENTINEL');
});

test('detection: a go.mod is one project, with testify when the module requires it', async (t) => {
  const findings = await review(t, { 'cart/cart_test.go': 'package cart\n\nimport "testing"\n\nfunc TestAdd(t *testing.T) {\n\tAdd(1)\n}\n', 'cart/cart.go': 'package cart\n\nfunc Add(n int) {}\n' });
  assert.deepEqual(findings, ['QCR-A001 cart/cart_test.go:5']);
  assert.deepEqual(goAdapter.detectFrameworks({ text: 'import "github.com/stretchr/testify/require"' }), { runner: 'go-testing', libraries: ['testify'], confidence: 'high' });
  assert.equal(goAdapter.classifyFile({ text: 'package x\n\nfunc helper(t *testing.T) {}\n' }), 'support');
  assert.equal(goAdapter.classifyFile({ text: 'package x\n\nfunc (s *CartSuite) TestAdd() {}\n' }), 'test');
});

test('the condition is the check: the if around a fail call is not a guard, a second condition or a loop over results is', async () => {
  const guarded = async (body) => (await testOf(`func TestX(t *testing.T) {\n${body}\n}`)).assertions.map((a) => [a.kind, a.guarded]);
  assert.deepEqual(await guarded('if got := Total(); got != 42 {\n t.Errorf("got %d", got)\n}'), [['equality', false]]);
  assert.deepEqual(await guarded('if err == nil {\n if got != want {\n t.Errorf("x")\n }\n}'), [['equality', true]]);
  assert.deepEqual(await guarded('for _, item := range List() {\n if item.Price <= 0 {\n t.Errorf("x")\n }\n}'), [['comparison', true]]);
  assert.deepEqual(await guarded('for _, n := range []int{1, 2} {\n if Double(n) != 2*n {\n t.Errorf("x")\n }\n}'), [['equality', false]]);
  // An if that fails on every branch only picks the message.
  assert.deepEqual(await guarded('if Match() != want {\n if want {\n t.Errorf("a")\n } else {\n t.Errorf("b")\n }\n}'), [['equality', false], ['equality', false]]);
  // A handler or a goroutine may never run. A subtest, a cleanup and a defer always do.
  assert.deepEqual(await guarded('go func() {\n t.Error("x")\n}()\ndefer func() {\n t.Error("y")\n}()'), [['fail-call', true], ['fail-call', false]]);
});

test('kinds and operands: the check is the opposite of the condition, errors are throws, statuses and aliases are read', async () => {
  const { assertions } = await testOf([
    'func TestX(t *testing.T) {', 'got, err := Get()', 'want := got', 'if err != nil {\n t.Fatal(err)\n}', 'if err == nil {\n t.Fatal("want an error")\n}',
    'if !errors.Is(err, ErrGone) {\n t.Fatal(err)\n}', 'if rec.Code != http.StatusNotFound {\n t.Fail()\n}', 'if len(got) < 0 {\n t.Error()\n}', 'if got != want {\n t.Error()\n}', 'if !ok {\n t.Error()\n}', '}',
  ].join('\n'), '"errors"\n"net/http"\n"testing"');
  assert.deepEqual(assertions.map((a) => [a.kind, a.negated, a.operator ?? null, a.actual?.normalized ?? null, a.expected?.normalized ?? null]), [
    ['nullness', false, null, 'err', null], ['throws', true, null, 'err', null], ['throws', false, null, 'err', 'ErrGone'], ['status', false, null, 'rec.Code', 'http.StatusNotFound'],
    ['comparison', false, '>=', 'len(got)', '0'], ['equality', false, null, 'got', 'got'], ['truthiness', false, null, 'ok', null],
  ]);
  assert.deepEqual(assertions[3].statusCodes, [404]);
  assert.equal(assertions[1].span.startLine, 15);
});

test('tests: Test functions, subtests by name, tables, suites; not benchmarks, examples, fuzz targets or the suite runner', async () => {
  const parsed = await model([
    'func TestA(t *testing.T) {\n t.Run("one", func(t *testing.T) { t.Error() })\n t.Run("zwei Größen", func(t *testing.T) { t.Error() })\n}',
    'func TestB(t *testing.T) {\n for _, tt := range cases {\n t.Run(tt.name, func(t *testing.T) { t.Error() })\n }\n}',
    'func Testify(t *testing.T) {}', 'func BenchmarkA(b *testing.B) {}', 'func ExampleA() {}', 'func FuzzA(f *testing.F) {}',
    'func TestSuite(t *testing.T) {\n suite.Run(t, new(CartSuite))\n}', 'func (s *CartSuite) TestC() {\n s.Equal(1, Total())\n}', 'func (s *CartSuite) helper(x int) {}',
  ].join('\n\n'), '"testing"\n"github.com/stretchr/testify/suite"');
  assert.deepEqual(parsed.tests.map((t) => [t.fullTitle, t.parameterized?.source ?? null]), [['TestA > one', null], ['TestA > zwei Größen', null], ['TestB', 'table'], ['CartSuite > TestC', null]]);
  assert.deepEqual(parsed.suites.map((s) => [s.title, s.testIds.length]), [['TestA', 2], ['CartSuite', 1]]);
});

test('helpers count when they check a value, not when they only stop on a setup error; closures kept in variables count too', async () => {
  const parsed = await model([
    'func mustOpen(t *testing.T) *DB {\n db, err := Open()\n if err != nil {\n t.Fatal(err)\n }\n return db\n}',
    'func checkTotal(tb testing.TB, want int) {\n if Total() != want {\n tb.Errorf("x")\n }\n}',
    'func TestA(t *testing.T) {\n mustOpen(t)\n}', 'func TestB(t *testing.T) {\n checkTotal(t, 1)\n}',
    'func TestC(t *testing.T) {\n check := func(want int) {\n if Total() != want {\n t.Errorf("x")\n }\n }\n check(1)\n}',
  ].join('\n\n'));
  assert.deepEqual(parsed.tests.map((t) => t.assertions.filter((a) => !a.guarded).map((a) => a.viaHelper)), [[], ['checkTotal'], ['check']]);
});

test('waits and resources: sleeps of the test, not of a handler; releases by defer, Cleanup, Close and after hooks', async () => {
  const t1 = await testOf([
    'func TestX(t *testing.T) {', 'time.Sleep(2 * time.Second)', 'srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {\n time.Sleep(time.Second)\n}))',
    'defer srv.Close()', 'db, _ := sql.Open("pgx", "")', 'os.Setenv("A", "1")', 't.Cleanup(func() { os.Unsetenv("A") })', 'select {\ncase <-done:\ncase <-time.After(time.Second):\n}', '}',
  ].join('\n'), '"database/sql"\n"net/http"\n"net/http/httptest"\n"os"\n"testing"\n"time"');
  assert.deepEqual(t1.waits.map((w) => [w.span.startLine, w.ms]), [[13, 2000]]);
  assert.deepEqual(t1.resources.map((r) => [r.kind, r.released]), [['server', true], ['connection', false], ['env', true]]);
});

test('an empty file, CRLF, a BOM, a syntax error and a file too broken to parse are read', async (t) => {
  const empty = await normalizeText(goAdapter, 'x_test.go', '');
  assert.deepEqual([empty.role, empty.tests.length], ['support', 0]);
  const file = 'package x\n\nimport "testing"\n\nfunc TestX(t *testing.T) {\n\tAdd(1)\n}\n';
  assert.deepEqual(await review(t, { 'a/crlf_test.go': file.replace(/\n/g, '\r\n'), 'b/bom_test.go': `\uFEFF${file}` }), ['QCR-A001 a/crlf_test.go:5', 'QCR-A001 b/bom_test.go:5']);
  const partial = await normalizeText(goAdapter, 'x_test.go', 'package x\n\nimport "testing"\n\nfunc TestX(t *testing.T) {\n\tt.Error("x"\n}\n\nfunc TestY(t *testing.T) {\n\tt.Error("y")\n}\n');
  assert.equal(partial.parseStatus, 'partial');
  const broken = await normalizeText(goAdapter, 'x_test.go', `package x\n\nfunc TestX(t *testing.T) {\n\ttime.Sleep(1)\n\tt.Errorf("x")\n}\n${') ) ( ( {{ ]] '.repeat(40)}\n`);
  assert.deepEqual([broken.parseStatus, broken.capabilities, broken.tests.map((test) => [test.title, test.assertions.length, test.waits.length])], ['partial', ['tests', 'assertions', 'waits'], [['TestX', 1, 1]]]);
});

test('the post-edit hook reviews a 1,000-line Go file in under 2 seconds from a cold start, with no Go installed', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-go-hook-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lines = ['package shop', '', 'import "testing"', ''];
  for (let i = 0; lines.length < 1000; i += 1) lines.push(`func TestAdd${i}(t *testing.T) {`, `\tif got := Add(${i}); got != ${i + 1} {`, '\t\tt.Errorf("got %d", got)', '\t}', '}', '');
  lines.push('func TestNoCheck(t *testing.T) {', '\tAdd(1)', '}');
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module shop\n');
  const file = path.join(dir, 'shop', 'long_test.go');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n'));
  const input = JSON.stringify({ cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file, content: '' } });
  const env = { ...process.env, PATH: '' };
  delete env.CLAUDE_PROJECT_DIR;
  const runs = Array.from({ length: 3 }, () => {
    const started = process.hrtime.bigint();
    const ran = spawnSync(process.execPath, [cli, 'hook', 'claude-post-edit'], { cwd: dir, input, encoding: 'utf8', windowsHide: true, shell: false, env });
    assert.equal(ran.status, 2, ran.stderr);
    assert.match(ran.stderr, /QCR-A001/);
    return Number(process.hrtime.bigint() - started) / 1e6;
  });
  t.diagnostic(`go: ${runs.map((ms) => `${Math.round(ms)} ms`).join(', ')} (${lines.length} lines)`);
  assert.ok(Math.min(...runs) < 2000);
});

test('messages and fixes are worded for Go, with Go examples', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-go-text-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'x_test.go'), 'package x\n\nimport (\n\t"testing"\n\t"time"\n)\n\nfunc TestX(t *testing.T) {\n\ttime.Sleep(time.Second)\n\tAdd(1)\n}\n');
  const { report } = await runReview({ root: dir, config: resolveConfig({}).config, git: false });
  const byRule = Object.fromEntries(report.findings.map((finding) => [finding.ruleId, finding]));
  assert.match(byRule['QCR-A001'].goodExample, /t\.Errorf/);
  assert.match(byRule['QCR-W001'].fix, /require\.Eventually/);
  assert.equal(byRule['QCR-W001'].message, 'Hard wait of 1000 ms.');
});
