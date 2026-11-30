// Tests for the check step of scripts/record-demo.mjs: the README demo GIF must be under 5 MB and
// under 35 seconds (SPEC.md Milestone 25). Recording itself needs vhs and a desktop, so it is
// not run here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const script = path.join(root, 'scripts', 'record-demo.mjs');

/** A 1x1 GIF with one frame per delay (in hundredths of a second), and optional padding bytes in a comment. */
function gif(delays, paddingBytes = 0) {
  const parts = [Buffer.from('GIF89a', 'latin1'), Buffer.from([1, 0, 1, 0, 0x80, 0, 0]), Buffer.from([0, 0, 0, 255, 255, 255])];
  for (const delay of delays) {
    parts.push(Buffer.from([0x21, 0xf9, 4, 0, delay & 0xff, delay >> 8, 0, 0]));
    parts.push(Buffer.from([0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 0x01, 0]));
  }
  if (paddingBytes > 0) {
    parts.push(Buffer.from([0x21, 0xfe]));
    for (let left = paddingBytes; left > 0; left -= 255) {
      const size = Math.min(255, left);
      parts.push(Buffer.from([size]), Buffer.alloc(size, 0x61));
    }
    parts.push(Buffer.from([0]));
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}

function runCheck(bytes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-demo-gif-'));
  try {
    const file = path.join(dir, 'demo.gif');
    fs.writeFileSync(file, bytes);
    return spawnSync(process.execPath, [script, 'check', file], { encoding: 'utf8', windowsHide: true, shell: false });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('a short, small GIF passes, and its length is the sum of its frame delays', () => {
  const ran = runCheck(gif([150, 150, 0]));
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /demo\.gif: 0\.00 MB, 3\.1 seconds, 3 frames/);
  assert.match(ran.stdout, /under 5 MB and under 35 seconds/);
});

test('a GIF of 35 seconds or more fails', () => {
  const ran = runCheck(gif([2000, 1500]));
  assert.equal(ran.status, 1);
  assert.match(ran.stdout, /35\.0 seconds, 2 frames/);
  assert.match(ran.stderr, /under 35 seconds/);
});

test('a GIF of 5 MB or more fails', () => {
  const ran = runCheck(gif([100], 5 * 1024 * 1024));
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /under 5 MB/);
});

test('a file that is not a GIF fails with a clear message', () => {
  const ran = runCheck(Buffer.from('not a gif at all'));
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /not a GIF file/);
});

test('a missing GIF, combine with no video and an unknown command fail', () => {
  const missing = spawnSync(process.execPath, [script, 'check', path.join(os.tmpdir(), 'qcr-no-such-demo.gif')], { encoding: 'utf8', shell: false });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /does not exist/);
  const combine = spawnSync(process.execPath, [script, 'combine'], { encoding: 'utf8', shell: false });
  assert.equal(combine.status, 1);
  assert.match(combine.stderr, /name the screen recording/);
  const usage = spawnSync(process.execPath, [script, 'upload'], { encoding: 'utf8', shell: false });
  assert.equal(usage.status, 1);
  assert.match(usage.stderr, /usage: node scripts\/record-demo\.mjs terminal \| combine <video> \| check \[gif\]/);
});
