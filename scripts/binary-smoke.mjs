// Builds the standalone binary for this machine and runs it with no Node on PATH (SPEC.md
// Section 15.2): --version, --help, detect, a review of the example projects, `init --ci`,
// `init --claude`, the review page of `ui` and the Claude Code post-edit hook.
// The detect output and report.json must match the npm build (dist/cli.js run by Node) on the
// same files. Only `createdAt` is left out of the report comparison: it is the time of the run.
// The binary is copied to a temp folder first, so it cannot find the repo's asset folders next
// to it and must use the assets embedded in it. Nothing is uploaded. Exits 0 only when every
// check passes.
//
// Usage: npm run binary:smoke (builds dist first). Pass --keep to leave the built binary in build-bin/.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSea } from './build-sea.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const exe = process.platform === 'win32' ? '.exe' : '';
const HOOK_BUDGET_MS = 2000;

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

/** The environment with every PATH folder that holds a Node executable removed. */
function envWithoutNode(env = process.env) {
  const key = Object.keys(env).find((name) => name.toUpperCase() === 'PATH') ?? 'PATH';
  const names = process.platform === 'win32' ? ['node.exe', 'node.cmd', 'node'] : ['node'];
  const kept = (env[key] ?? '').split(path.delimiter).filter((dir) => dir !== '' && !names.some((name) => fs.existsSync(path.join(dir, name))));
  return { env: { ...env, [key]: kept.join(path.delimiter) }, removed: (env[key] ?? '').split(path.delimiter).length - kept.length };
}

/** Starts `ui`, fetches the page at the address it prints, then stops it. */
function servedPage(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, shell: false });
    let out = '';
    let done = false;
    const finish = (error, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.kill();
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(() => finish(new Error(`ui printed no address within 30 s:\n${out}`)), 30_000);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => { out += chunk; });
    child.stdout.on('data', (chunk) => {
      out += chunk;
      const address = /Review page: (http:\/\/127\.0\.0\.1:\d+\/\S*)/.exec(out)?.[1];
      if (address) fetch(address).then(async (response) => (response.ok ? finish(null, await response.text()) : finish(new Error(`the review page answered ${response.status}`))), finish);
    });
    child.on('error', finish);
    child.on('exit', (code) => finish(new Error(`ui exited ${code} before the page was fetched:\n${out}`)));
  });
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-binary-'));
const built = [];
try {
  const started = Date.now();
  const binaryBuilt = await buildSea({ out: path.join(root, 'build-bin') });
  built.push(binaryBuilt);
  const size = fs.statSync(binaryBuilt).size;
  console.log(`built ${path.basename(binaryBuilt)} (${(size / 1024 / 1024).toFixed(1)} MB) in ${((Date.now() - started) / 1000).toFixed(1)} s`);

  const binDir = path.join(tmp, 'bin');
  fs.mkdirSync(binDir);
  const binary = path.join(binDir, `qa-core-review${exe}`);
  fs.copyFileSync(binaryBuilt, binary);
  fs.chmodSync(binary, 0o755);

  const { env, removed } = envWithoutNode();
  const noNode = spawnSync('node', ['--version'], { env, encoding: 'utf8', windowsHide: true, shell: false });
  expect(noNode.error?.code === 'ENOENT', `node can still be started with the smoke PATH (${removed} folders removed)`);

  const cwd = path.join(tmp, 'work');
  fs.mkdirSync(cwd);
  const viaBinary = (args) => spawnSync(binary, args, { cwd, env, encoding: 'utf8', windowsHide: true, shell: false });
  const viaNpm = (args) => spawnSync(process.execPath, [path.join(root, 'dist', 'cli.js'), ...args], { cwd, env, encoding: 'utf8', windowsHide: true, shell: false });

  const version = viaBinary(['--version']);
  expect(version.status === 0 && version.stdout.trim() === pkg.version, `--version printed "${version.stdout.trim()}" (exit ${version.status ?? version.error?.message}), expected ${pkg.version}:\n${version.stderr}`);
  expect(version.stderr === '', `--version printed on stderr, expected nothing:\n${version.stderr}`);
  const help = viaBinary(['--help']);
  expect(help.status === 0 && help.stdout.includes('Usage:'), `--help did not print usage (exit ${help.status}):\n${help.stderr}`);

  const examples = path.join(tmp, 'examples');
  fs.cpSync(path.join(root, 'example-project'), examples, { recursive: true });

  const detectArgs = ['detect', '--root', examples, '--format', 'json'];
  const detectBinary = viaBinary(detectArgs);
  const detectNpm = viaNpm(detectArgs);
  expect(detectBinary.status === 0 && detectNpm.status === 0, `detect exited ${detectBinary.status} (binary) and ${detectNpm.status} (npm):\n${detectBinary.stderr}${detectNpm.stderr}`);
  expect(detectBinary.stdout === detectNpm.stdout, `detect output differs between the binary and npm:\n${detectBinary.stdout}\n${detectNpm.stdout}`);

  const reportFile = path.join(examples, '.qa-core', 'review', 'report.json');
  const reviewOnce = (runner) => {
    fs.rmSync(path.join(examples, '.qa-core'), { recursive: true, force: true });
    const ran = runner(['review', '--root', examples, '--no-color']);
    expect(ran.status === 1, `the review of the example projects exited ${ran.status}, expected 1 (they hold tests with errors):\n${ran.stderr}`);
    const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
    delete report.createdAt;
    return report;
  };
  const fromBinary = reviewOnce(viaBinary);
  const fromNpm = reviewOnce(viaNpm);
  const languages = Object.keys(fromBinary.summary.byLanguage).sort().join(', ');
  expect(languages === 'java, python, typescript', `the binary read the example projects as ${languages}`);
  expect(fromBinary.files.every((file) => file.parseStatus === 'ok'), 'the binary did not parse every example file with its grammar');
  expect(JSON.stringify(fromBinary) === JSON.stringify(fromNpm), 'report.json from the binary differs from the npm run (createdAt left out)');

  // A template is an embedded asset too.
  const project = path.join(tmp, 'project');
  fs.mkdirSync(project);
  const ci = viaBinary(['init', '--ci', 'gitlab', '--root', project]);
  expect(ci.status === 0 && fs.readFileSync(path.join(project, '.gitlab-ci.yml'), 'utf8').includes('qa-core-review'), `init --ci gitlab exited ${ci.status}:\n${ci.stderr}`);
  // A project with no package.json: the /qa-review command runs the binary, as the hooks do.
  const claude = viaBinary(['init', '--claude', '--root', project]);
  const command = claude.status === 0 ? fs.readFileSync(path.join(project, '.claude', 'commands', 'qa-review.md'), 'utf8') : '';
  expect(command.includes('1. Run `qa-core-review --diff HEAD --stdout markdown`.') && !command.includes('npx'), `init --claude exited ${claude.status} or wrote a /qa-review command that does not run the binary:\n${claude.stderr}${command}`);

  // The review page is served from embedded assets.
  const page = await servedPage(binary, ['ui', '--no-open', '--no-color', '--root', examples], { cwd, env });
  expect(page === fs.readFileSync(path.join(root, 'ui', 'index.html'), 'utf8'), 'the review page served by the binary is not ui/index.html');

  // The Claude Code post-edit hook on one test file, within its time budget.
  const testFile = path.join(examples, 'python', 'tests', 'test_cart.py');
  const hookStart = process.hrtime.bigint();
  const hook = spawnSync(binary, ['hook', 'claude-post-edit'], { cwd, env, input: JSON.stringify({ cwd: examples, tool_input: { file_path: testFile } }), encoding: 'utf8', windowsHide: true, shell: false });
  const hookMs = Number(process.hrtime.bigint() - hookStart) / 1e6;
  expect(hook.status === 2 && hook.stderr.includes('QCR-'), `the post-edit hook on a test file with errors exited ${hook.status}, expected 2 with findings:\n${hook.stderr}`);
  expect(hookMs < HOOK_BUDGET_MS, `the post-edit hook took ${Math.round(hookMs)} ms, budget ${HOOK_BUDGET_MS} ms`);

  console.log(`binary smoke ok ${pkg.version} ${path.basename(binaryBuilt)}: --version, --help, detect and report.json match npm, init --ci, init --claude, review page, post-edit hook ${Math.round(hookMs)} ms (no Node on PATH, ${removed} PATH folders removed)`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  if (!process.argv.includes('--keep')) {
    for (const file of built) fs.rmSync(file, { force: true });
    fs.rmSync(path.join(root, 'build-bin'), { recursive: true, force: true });
  }
}
