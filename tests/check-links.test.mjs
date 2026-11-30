// Tests for scripts/check-links.mjs, the relative link check that `npm run lint` runs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const script = path.join(root, 'scripts', 'check-links.mjs');

/** Runs check-links on a temp folder that holds the given files (path -> content). */
function check(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-check-links-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const file = path.join(dir, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
    return spawnSync(process.execPath, [script, dir], { encoding: 'utf8', windowsHide: true, shell: false });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('links to files and headings that exist pass', () => {
  const ran = check({
    'README.md': [
      '# Tool',
      'See [the rules](docs/rules.md), [one rule](docs/rules.md#qcr-a001-no-assertion-error) and [setup](#quick-start).',
      '![screen](docs/images/shot.png) and <a href="LICENSE">license</a>.',
      '## Quick start',
    ].join('\n'),
    'LICENSE': 'MIT\n',
    'docs/images/shot.png': 'png',
    'docs/rules.md': '# Rules\n\n## QCR-A001 `no-assertion` (error)\n\nBack to [the readme](../README.md#tool).\n',
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /^check-links ok \(6 links\)\n$/);
});

test('a missing file, a missing anchor and an anchor on a file that is not Markdown fail with file and line', () => {
  const ran = check({
    'README.md': '# Tool\n\n[gone](docs/gone.md)\n[bad anchor](docs/rules.md#nothing-here)\n[schema anchor](schema.json#top)\n',
    'docs/rules.md': '# Rules\n',
    'schema.json': '{}\n',
  });
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /^README\.md:3: link "docs\/gone\.md" points to a file that does not exist$/m);
  assert.match(ran.stderr, /^README\.md:4: link "docs\/rules\.md#nothing-here" points to an anchor that does not exist$/m);
  assert.match(ran.stderr, /^README\.md:5: link "schema\.json#top" has an anchor, but the target is not a Markdown file$/m);
  assert.match(ran.stderr, /check-links failed: 3 broken link\(s\)/);
});

test('anchors come from <a id> tags and from repeated headings, as on GitHub', () => {
  const ran = check({
    'docs/rules.md': '<a id="qcr-w001"></a>\n## Options\n\n## Options\n\n[w](#qcr-w001) [first](#options) [second](#options-1) [third](#options-2)\n',
  });
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /docs\/rules\.md:6: link "#options-2" points to an anchor that does not exist/);
  assert.match(ran.stderr, /1 broken link/);
});

test('headings with links, code and punctuation get the GitHub anchor', () => {
  const ran = check({
    'docs/a.md': '## Line patterns: a few static checks for a Tier 3 language\n### The [review](b.md) page\n#### `init --claude`, step 1\n\n[a](#line-patterns-a-few-static-checks-for-a-tier-3-language) [b](#the-review-page) [c](#init---claude-step-1)\n',
    'docs/b.md': '# B\n',
  });
  assert.equal(ran.status, 0, ran.stderr);
});

test('links to other sites, in code blocks and in inline code are not checked', () => {
  const ran = check({
    'README.md': [
      '# Tool',
      '[site](https://example.test/missing) [mail](mailto:team@example.test) `[code](missing.md)`',
      '```markdown',
      '[in a block](missing.md)',
      '```',
    ].join('\n'),
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /check-links ok \(0 links\)/);
});

test('a link that leaves the repo fails', () => {
  const ran = check({ 'docs/a.md': '[up](../../outside.md)\n' });
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /docs\/a\.md:1: link "\.\.\/\.\.\/outside\.md" points outside the repo/);
});

test('the README and docs of this repo have no broken relative link', () => {
  const ran = spawnSync(process.execPath, [script], { encoding: 'utf8', windowsHide: true, shell: false });
  assert.equal(ran.status, 0, ran.stderr);
});
