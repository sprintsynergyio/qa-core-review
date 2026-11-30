// Runs a locally built Docker image of the tool (SPEC.md Section 15.3). Used by the Docker job
// in CI after `docker build`; the image is never pushed. Linux only (it uses the host uid).
//   1. --version, and the default user is not root;
//   2. a review of the example projects mounted at /src, whose report.json matches the npm build
//      (dist/cli.js) on the same files, leaving out createdAt (time of the run) and root
//      (/src in the container);
//   3. the same review with --user set to the host user, as docs/docker.md shows;
//   4. --diff in a git repo owned by another user than the container's: git refuses it unless
//      /src is a safe.directory, which the image sets in the system git config.
//
// Usage: npm run build && node scripts/docker-smoke.mjs <image>

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const image = process.argv[2];

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: 'utf8', windowsHide: true, shell: false, ...options });
}

function docker(args) {
  return run('docker', ['run', '--rm', ...args]);
}

function git(cwd, args) {
  const ran = run('git', ['-c', 'user.name=smoke', '-c', 'user.email=smoke@example.test', ...args], { cwd });
  expect(ran.status === 0, `git ${args.join(' ')} failed:\n${ran.stderr}`);
}

/** Lets the container user (uid 1000) write the report into a folder the host user owns. */
function openUp(dir) {
  fs.chmodSync(dir, 0o777);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) openUp(file);
    else fs.chmodSync(file, 0o666);
  }
}

/** Files the container wrote belong to its user; open them up from inside so the host can change or delete them. */
function reclaim(dir) {
  docker(['--user', '0', '--entrypoint', 'chmod', '-v', `${dir}:/work`, image, '-R', 'a+rwX', '/work']);
}

function readReport(dir) {
  const report = JSON.parse(fs.readFileSync(path.join(dir, '.qa-core', 'review', 'report.json'), 'utf8'));
  delete report.createdAt;
  delete report.root;
  return report;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-docker-'));
try {
  expect(image, 'Usage: node scripts/docker-smoke.mjs <image>');

  // 1. Version and user.
  const version = docker([image, '--version']);
  expect(version.status === 0 && version.stdout.trim() === pkg.version, `--version printed "${version.stdout.trim()}" (exit ${version.status}):\n${version.stderr}`);
  const uid = docker(['--entrypoint', 'id', image, '-u']);
  expect(uid.status === 0 && uid.stdout.trim() !== '0', `the image runs as uid ${uid.stdout.trim()}, expected a user that is not root`);

  // 2. The example projects, mounted, with the default command (review).
  const examples = path.join(tmp, 'examples');
  fs.cpSync(path.join(root, 'example-project'), examples, { recursive: true });
  const npmRun = run(process.execPath, [path.join(root, 'dist', 'cli.js'), 'review', '--root', examples, '--no-color']);
  expect(npmRun.status === 1, `the npm review of the example projects exited ${npmRun.status}, expected 1:\n${npmRun.stderr}`);
  const fromNpm = readReport(examples);
  fs.rmSync(path.join(examples, '.qa-core'), { recursive: true });
  openUp(examples);
  const dockerRun = docker(['-v', `${examples}:/src`, image]);
  expect(dockerRun.status === 1, `the image's review of the example projects exited ${dockerRun.status}, expected 1:\n${dockerRun.stderr}`);
  const fromDocker = readReport(examples);
  expect(Object.keys(fromDocker.summary.byLanguage).sort().join(', ') === 'java, python, typescript', 'the image did not read all three example languages');
  expect(JSON.stringify(fromDocker) === JSON.stringify(fromNpm), 'report.json from the image differs from the npm run (createdAt and root left out)');

  // 3. As the host user, the documented way to keep the report files owned by you.
  reclaim(examples);
  fs.rmSync(path.join(examples, '.qa-core'), { recursive: true });
  const asHost = docker(['--user', `${process.getuid()}:${process.getgid()}`, '-v', `${examples}:/src`, image, 'review', '--stdout', 'json', '--fail-on', 'never']);
  expect(asHost.status === 0 && JSON.parse(asHost.stdout).summary.tests === fromNpm.summary.tests, `the review with --user exited ${asHost.status}:\n${asHost.stderr}`);

  // 4. --diff in a repo that belongs to the host user, not to the container user.
  const repo = path.join(tmp, 'repo');
  fs.cpSync(path.join(root, 'example-project'), repo, { recursive: true });
  git(repo, ['init', '--quiet', '--initial-branch', 'base']);
  git(repo, ['add', '--all']);
  git(repo, ['commit', '--quiet', '--message', 'base']);
  git(repo, ['switch', '--quiet', '--create', 'feature']);
  fs.writeFileSync(path.join(repo, 'python', 'tests', 'test_new.py'), 'def test_new_total():\n    total = 2 + 2\n    assert True\n');
  git(repo, ['add', '--all']);
  git(repo, ['commit', '--quiet', '--message', 'feature']);
  openUp(repo);
  const containerUid = Number(uid.stdout.trim());
  expect(fs.statSync(repo).uid !== containerUid, `the repo is owned by uid ${containerUid}, the container user, so this does not test safe.directory`);

  const untrusted = docker(['-e', 'GIT_CONFIG_NOSYSTEM=1', '--entrypoint', 'git', '-v', `${repo}:/src`, image, 'rev-parse', '--is-inside-work-tree']);
  expect(untrusted.status !== 0 && untrusted.stderr.includes('dubious ownership'), `without the system git config, git should refuse the mounted repo:\n${untrusted.stdout}${untrusted.stderr}`);
  const diff = docker(['-v', `${repo}:/src`, image, 'review', '--diff', 'base', '--no-color']);
  expect(diff.status === 1, `review --diff base exited ${diff.status}, expected 1 (the new test checks nothing):\n${diff.stderr}`);
  const diffReport = readReport(repo);
  expect(diffReport.mode.diffBase === 'base', `the diff report has diffBase ${diffReport.mode.diffBase}`);
  expect(diffReport.files.map((file) => file.file).join() === 'python/tests/test_new.py', `--diff reviewed ${diffReport.files.map((file) => file.file).join(', ')}, expected only python/tests/test_new.py`);

  console.log(`docker smoke ok ${image} ${pkg.version}: runs as uid ${containerUid}, report.json matches npm, --user works, --diff works on a repo owned by uid ${fs.statSync(repo).uid}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  if (image) reclaim(tmp);
  fs.rmSync(tmp, { recursive: true, force: true });
}
