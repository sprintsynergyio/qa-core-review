// Distribution files of Milestone 24 (SPEC.md Sections 15.2 and 15.3): the release workflow runs
// only on a version tag, CI runs the binary and Docker smoke tests without pushing anything,
// the Dockerfile and the SEA build script follow the spec.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { parse } from 'yaml';
import { repoRoot } from './helpers/schema.mjs';

const read = (...segments) => fs.readFileSync(path.join(repoRoot, ...segments), 'utf8');
const releaseText = read('.github', 'workflows', 'release.yml');
const release = parse(releaseText);
const ci = parse(read('.github', 'workflows', 'ci.yml'));
const dockerfile = read('Dockerfile');

test('release.yml runs only on a pushed v* tag, and every job checks the ref again', () => {
  assert.deepEqual(release.on, { push: { tags: ['v*'] } });
  assert.deepEqual(Object.keys(release.jobs).sort(), ['binaries', 'docker', 'github-release', 'npm']);
  for (const [name, job] of Object.entries(release.jobs)) {
    assert.equal(job.if, "startsWith(github.ref, 'refs/tags/v')", name);
  }
  assert.deepEqual(release.permissions, { contents: 'read' });
});

test('release.yml builds every target, writes SHA256SUMS, pushes the one image name and publishes to npm only with NPM_TOKEN', () => {
  assert.deepEqual(release.jobs.binaries.strategy.matrix.include.map((entry) => entry.target), ['linux-x64', 'linux-arm64', 'darwin-x64', 'darwin-arm64', 'win-x64']);
  assert.match(releaseText, /sha256sum qa-core-review-\* > SHA256SUMS/);
  assert.equal(release.env.IMAGE, 'ghcr.io/sprintsynergyio/qa-core-review');
  assert.deepEqual([...releaseText.matchAll(/ghcr\.io\/[\w.-]+/g)].map((match) => match[0]).filter((name) => name !== 'ghcr.io/sprintsynergyio'), []);
  // Secrets: the npm token and the job's own token, nothing else.
  assert.deepEqual([...new Set([...releaseText.matchAll(/secrets\.(\w+)/g)].map((match) => match[1]))].sort(), ['GITHUB_TOKEN', 'NPM_TOKEN']);
  const publish = release.jobs.npm.steps.find((step) => step.name === 'Publish');
  assert.deepEqual([publish.if, publish.run], ["env.NODE_AUTH_TOKEN != ''", 'npm publish --access public']);
  // The binaries and the image are smoke tested before anything leaves the runner.
  assert.ok(release.jobs.binaries.steps.some((step) => step.run === 'npm run binary:smoke -- --keep'));
  assert.match(release.jobs.docker.steps.find((step) => step.name?.startsWith('Build and smoke test')).run, /docker-smoke\.mjs/);
  // Only the release job may write to the repo, and only the docker job to packages.
  assert.deepEqual(Object.entries(release.jobs).filter(([, job]) => job.permissions).map(([name, job]) => [name, job.permissions]), [
    ['github-release', { contents: 'write' }],
    ['docker', { contents: 'read', packages: 'write' }],
  ]);
});

test('CI runs the binary smoke test on Node 22 of each OS and the Docker job, and pushes nothing', () => {
  assert.deepEqual(ci.on, { pull_request: null, push: { branches: ['main'] } });
  assert.deepEqual(ci.jobs.test.strategy.matrix.os, ['ubuntu-latest', 'windows-latest', 'macos-latest']);
  const smoke = ci.jobs.test.steps.find((step) => step.run === 'npm run binary:smoke');
  assert.equal(smoke.if, 'matrix.node == 22');
  const steps = ci.jobs.docker.steps.map((step) => step.run).filter(Boolean);
  assert.ok(steps.includes('docker build --tag "$IMAGE" .'));
  assert.ok(steps.includes('node scripts/docker-smoke.mjs "$IMAGE"'));
  assert.doesNotMatch(JSON.stringify(ci), /docker push|push: true|docker\/login-action|npm publish|gh release/);
});

test('the Dockerfile pins its base by digest, installs git, trusts /src only and runs as a user that is not root', () => {
  assert.match(dockerfile, /^ARG NODE_IMAGE=node:22-bookworm-slim@sha256:[0-9a-f]{64}$/m);
  assert.deepEqual([...dockerfile.matchAll(/^FROM (.+)$/gm)].map((match) => match[1]), ['${NODE_IMAGE} AS build', '${NODE_IMAGE}']);
  assert.match(dockerfile, /RUN npm ci --ignore-scripts/);
  assert.match(dockerfile, /apt-get install -y --no-install-recommends git /);
  assert.deepEqual([...dockerfile.matchAll(/safe\.directory (\S+)/g)].map((match) => match[1]), ['/src']);
  const users = [...dockerfile.matchAll(/^USER (\S+)$/gm)].map((match) => match[1]);
  assert.deepEqual(users, ['node']);
  assert.match(dockerfile, /^WORKDIR \/src$/m);
  assert.match(dockerfile, /^ENTRYPOINT \["qa-core-review"\]$/m);
  assert.match(dockerfile, /^CMD \["review"\]$/m);
  assert.match(dockerfile, /org\.opencontainers\.image\.source="https:\/\/github\.com\/sprintsynergyio\/qa-core-review"/);
  // The build context is an allow list, so a local .env or node_modules never reaches the image.
  const ignore = read('.dockerignore').split('\n').filter((line) => line !== '' && !line.startsWith('#'));
  assert.equal(ignore[0], '*');
  assert.deepEqual(ignore.slice(1).filter((line) => !line.startsWith('!')), []);
  assert.deepEqual(ignore.filter((line) => /env|node_modules|\.git$/.test(line)), []);
});

test('the tag check of release.yml passes for the tag of the package version and stops any other tag', (t) => {
  const { version } = JSON.parse(read('package.json'));
  const check = release.jobs.binaries.steps.find((step) => step.name === 'Check that the tag matches package.json');
  assert.equal(check.shell, 'bash');
  assert.equal(check.env.TAG, '${{ github.ref_name }}');
  assert.match(check.run, /if \[ "\$TAG" != "v\$version" \]; then .*exit 1; fi/);
  // On Windows, `bash` on PATH can be the WSL launcher, so the script itself is run on Linux and macOS only.
  if (process.platform === 'win32') return t.diagnostic('the step script is not run on Windows');
  const run = (tag) => spawnSync('bash', ['-c', check.run], { cwd: repoRoot, env: { ...process.env, TAG: tag }, encoding: 'utf8' });
  const good = run(`v${version}`);
  assert.equal(good.status, 0, good.stdout + good.stderr);
  for (const tag of ['v0.1.0', `${version}`, `v${version}-rc.1`, 'v9.9.9']) {
    const bad = run(tag);
    assert.equal(bad.status, 1, tag);
    assert.equal(bad.stdout.trim(), `Tag ${tag} does not match package.json version ${version}`);
  }
});

test('package metadata names sprintsynergyio and the sardar-usman account', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.name, 'qa-core-review');
  assert.equal(pkg.version, '0.2.0');
  assert.equal(pkg.license, 'MIT');
  assert.deepEqual(pkg.author, { name: 'SprintSynergy', url: 'https://sprintsynergy.com' });
  assert.deepEqual(pkg.contributors, [{ name: 'Muhammad Usman', url: 'https://github.com/sardar-usman' }]);
  assert.equal(pkg.homepage, 'https://github.com/sprintsynergyio/qa-core-review#readme');
  assert.equal(pkg.bugs.url, 'https://github.com/sprintsynergyio/qa-core-review/issues');
  assert.equal(pkg.repository.url, 'git+https://github.com/sprintsynergyio/qa-core-review.git');
  assert.equal(pkg.publishConfig.access, 'public');
  assert.equal(pkg.bin['qa-core-review'], 'dist/cli.js');
  assert.equal(pkg.engines.node, '>=22.6');
  assert.ok(pkg.files.includes('dist') && pkg.files.includes('grammars') && pkg.files.includes('ui'));
  const text = JSON.stringify(pkg);
  assert.equal(text.includes('sprintsynergyhq'), false);
  assert.equal(text.includes('sdet-muhammadusman'), false);
});

test('the binary build output stays out of git and out of the npm package', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.deepEqual(pkg.files.filter((entry) => /build-bin|sea/.test(entry)), []);
  assert.ok(read('.gitignore').split('\n').includes('build-bin/'));
  assert.equal(pkg.scripts['binary:smoke'], 'npm run build && node scripts/binary-smoke.mjs');
});

test('the SEA build embeds every asset under the name src/assets.ts asks for, and the parser runtime', async () => {
  const { assetMap, hostTarget } = await import('../scripts/build-sea.mjs');
  const { ASSET_DIRS, PARSER_RUNTIME_ASSET } = await import('../dist/assets.js');
  const assets = assetMap();
  assert.equal(assets[PARSER_RUNTIME_ASSET], path.join(repoRoot, 'node_modules', 'web-tree-sitter', 'web-tree-sitter.wasm'));
  for (const dir of ASSET_DIRS) {
    const onDisk = fs.readdirSync(path.join(repoRoot, dir), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    const embedded = Object.keys(assets).filter((key) => key.startsWith(`${dir}/`));
    assert.equal(embedded.length, onDisk.length, dir);
  }
  for (const [key, file] of Object.entries(assets)) {
    assert.ok(!key.includes('\\'), key);
    if (key !== PARSER_RUNTIME_ASSET) assert.equal(file, path.join(repoRoot, ...key.split('/')));
  }
  assert.ok(assets['grammars/python.wasm'] && assets['ui/index.html'] && assets['schemas/config.schema.json'] && assets['templates/ci/github.yml'] && assets['skill/SKILL.md']);
  assert.match(hostTarget(), /^(linux|darwin|win)-(x64|arm64)$/);
});

test('the binary is built without the V8 code cache, which V8 rejects on other machines with a warning', () => {
  const script = read('scripts/build-sea.mjs');
  assert.match(script, /useCodeCache: false/);
  assert.doesNotMatch(script, /useCodeCache: true/);
});
