// Records the README demo (SPEC.md Section 19, "Demo GIF steps"). Run by hand, on a desktop.
//
//   node scripts/record-demo.mjs terminal          scenes 1 and 2 with vhs, from docs/demo.tape
//   node scripts/record-demo.mjs combine <video>   joins the terminal part and your screen
//                                                  recording of the browser into docs/images/demo.gif
//   node scripts/record-demo.mjs check [gif]       checks the GIF: under 5 MB and under 35 seconds
//
// `terminal` needs vhs (with ttyd and ffmpeg). `combine` needs ffmpeg, and uses gifsicle when it
// is installed. Everything is made in build-demo/, which git ignores. Nothing is uploaded.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { npm, parsePackJson } from './lib/npm.mjs';

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const buildDir = path.join(repoRoot, 'build-demo');
const gifPath = path.join(repoRoot, 'docs', 'images', 'demo.gif');
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SECONDS = 35;

function fail(message) {
  process.stderr.write(`record-demo: ${message}\n`);
  process.exit(1);
}

/** Runs a program with an argument list and no shell. Stops the script when it fails. */
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: false, windowsHide: true, ...options });
  if (result.error) fail(`could not run ${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${command} ${args.join(' ')} exited with ${result.status}`);
}

/** True when the program runs. ffmpeg takes -version, the others --version. */
function has(command, flag = '--version') {
  const result = spawnSync(command, [flag], { stdio: 'ignore', shell: false, windowsHide: true });
  return !result.error && result.status === 0;
}

/**
 * The play time and the frame count of a GIF, from the delays of its graphic control extensions.
 * A frame with no delay counts as 0.1 seconds, as browsers show it.
 */
function gifInfo(bytes) {
  if (bytes.length < 13 || !['GIF87a', 'GIF89a'].includes(bytes.toString('latin1', 0, 6))) {
    throw new Error('not a GIF file');
  }
  let offset = 13;
  if (bytes[10] & 0x80) offset += 3 * 2 ** ((bytes[10] & 0x07) + 1);
  const skipSubBlocks = () => {
    while (offset < bytes.length && bytes[offset] !== 0) offset += bytes[offset] + 1;
    offset += 1;
  };
  let centiseconds = 0;
  let frames = 0;
  let pendingDelay = null;
  while (offset < bytes.length) {
    const block = bytes[offset];
    if (block === 0x3b) break;
    if (block === 0x21) {
      if (bytes[offset + 1] === 0xf9) pendingDelay = bytes.readUInt16LE(offset + 4);
      offset += 2;
      skipSubBlocks();
    } else if (block === 0x2c) {
      frames += 1;
      centiseconds += pendingDelay ? pendingDelay : 10;
      pendingDelay = null;
      const packed = bytes[offset + 9];
      offset += 10;
      if (packed & 0x80) offset += 3 * 2 ** ((packed & 0x07) + 1);
      offset += 1;
      skipSubBlocks();
    } else {
      throw new Error(`unexpected block 0x${block.toString(16)} at byte ${offset}`);
    }
  }
  return { seconds: centiseconds / 100, frames };
}

function check(file) {
  if (!fs.existsSync(file)) fail(`${path.relative(repoRoot, file)} does not exist`);
  const bytes = fs.readFileSync(file);
  let info;
  try {
    info = gifInfo(bytes);
  } catch (error) {
    fail(`${path.relative(repoRoot, file)}: ${error.message}`);
  }
  const megabytes = (bytes.length / 1024 / 1024).toFixed(2);
  process.stdout.write(`${path.relative(repoRoot, file).split(path.sep).join('/')}: ${megabytes} MB, ${info.seconds.toFixed(1)} seconds, ${info.frames} frames\n`);
  const problems = [];
  if (bytes.length >= MAX_BYTES) problems.push('it must be under 5 MB: lower the frame rate or the width, or use gifsicle --lossy');
  if (info.seconds >= MAX_SECONDS) problems.push('it must be under 35 seconds: shorten the browser part');
  if (problems.length > 0) fail(problems.join('; '));
  process.stdout.write('The GIF is under 5 MB and under 35 seconds.\n');
}

function terminal() {
  if (!has('vhs')) fail('vhs is not on PATH. Install it (macOS: brew install vhs) and try again.');
  fs.rmSync(path.join(buildDir, 'work'), { recursive: true, force: true });
  fs.mkdirSync(path.join(buildDir, 'work'), { recursive: true });
  // The tool as a user installs it: the packed package, in a folder above the demo projects,
  // so `npx qa-core-review` in the demo folder finds it and the demo folder has only the projects.
  const tarball = path.join(buildDir, parsePackJson(npm(['pack', '--pack-destination', buildDir, '--json'], repoRoot))[0].filename);
  const work = path.join(buildDir, 'work');
  fs.writeFileSync(path.join(work, 'package.json'), '{ "name": "qa-core-review-demo", "private": true }\n');
  npm(['install', '--no-audit', '--no-fund', tarball], work);
  const demo = path.join(work, 'shop');
  for (const project of ['saucedemo-ts', 'python']) {
    fs.cpSync(path.join(repoRoot, 'example-project', project), path.join(demo, project), { recursive: true });
  }
  run('vhs', [path.join('docs', 'demo.tape')], { cwd: repoRoot, env: { ...process.env, QCR_DEMO_DIR: demo } });
  process.stdout.write('Wrote build-demo/terminal.mp4. Now record the browser part, then run: node scripts/record-demo.mjs combine <video>\n');
}

function combine(browserVideo) {
  if (!browserVideo) fail('name the screen recording of the browser part: node scripts/record-demo.mjs combine <video>');
  if (!has('ffmpeg', '-version')) fail('ffmpeg is not on PATH.');
  const terminalVideo = path.join(buildDir, 'terminal.mp4');
  if (!fs.existsSync(terminalVideo)) fail('build-demo/terminal.mp4 is missing. Run: node scripts/record-demo.mjs terminal');
  if (!fs.existsSync(browserVideo)) fail(`${browserVideo} does not exist`);
  const mp4 = path.join(buildDir, 'demo.mp4');
  const frame = 'scale=1280:800:force_original_aspect_ratio=decrease,pad=1280:800:(ow-iw)/2:(oh-ih)/2:color=0x1e1e1e,setsar=1,fps=24';
  // Both parts at 1280x800, one after the other. The MP4 is for social posts.
  run('ffmpeg', ['-y', '-i', terminalVideo, '-i', browserVideo, '-filter_complex',
    `[0:v]${frame}[a];[1:v]${frame}[b];[a][b]concat=n=2:v=1:a=0[v]`, '-map', '[v]', '-pix_fmt', 'yuv420p', mp4]);
  const palette = path.join(buildDir, 'palette.png');
  const gifFilter = 'fps=10,scale=960:-1:flags=lanczos';
  run('ffmpeg', ['-y', '-i', mp4, '-vf', `${gifFilter},palettegen=stats_mode=diff`, palette]);
  run('ffmpeg', ['-y', '-i', mp4, '-i', palette, '-lavfi', `${gifFilter}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5`, gifPath]);
  if (has('gifsicle')) run('gifsicle', ['-O3', '--lossy=80', '-b', gifPath]);
  else process.stdout.write('gifsicle is not installed, so the GIF is not optimized further.\n');
  process.stdout.write('Wrote build-demo/demo.mp4 and docs/images/demo.gif.\n');
  check(gifPath);
}

const [command, argument] = process.argv.slice(2);
if (command === 'terminal') terminal();
else if (command === 'combine') combine(argument);
else if (command === 'check') check(argument ? path.resolve(argument) : gifPath);
else fail('usage: node scripts/record-demo.mjs terminal | combine <video> | check [gif]');
