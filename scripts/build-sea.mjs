// Builds the standalone binary for the machine it runs on (SPEC.md Section 15.2), with Node's
// single executable applications (SEA), checked against the Node docs on 2026-11-30:
//   1. esbuild bundles dist/cli.js (run `npm run build` first) into one CommonJS file;
//   2. sea-config.json lists that file and every asset (grammars, ui, schemas, templates, skill
//      and the parser runtime), and `node --experimental-sea-config` turns it into a blob;
//   3. the running Node binary is copied, its signature removed on macOS, the blob injected
//      with postject, and the copy signed again ad hoc on macOS (`codesign --sign -`).
// Windows binaries stay unsigned in v0.1; postject warns about the old signature and goes on.
//
// Output: build-bin/qa-core-review-<version>-<target>[.exe]. Nothing is uploaded.
// Usage: node scripts/build-sea.mjs [--out <dir>]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);

/** Folders whose files are embedded, with the same names `src/assets.ts` asks for. */
const ASSET_DIRS = ['grammars', 'ui', 'schemas', 'templates', 'skill'];
/** Must match PARSER_RUNTIME_ASSET in src/assets.ts. */
const PARSER_RUNTIME_ASSET = 'runtime/web-tree-sitter.wasm';
const SENTINEL_FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

/** The release target name of this machine, for example linux-x64, darwin-arm64 or win-x64. */
export function hostTarget() {
  const os = { linux: 'linux', darwin: 'darwin', win32: 'win' }[process.platform];
  if (!os || !['x64', 'arm64'].includes(process.arch)) throw new Error(`No binary target for ${process.platform}-${process.arch}.`);
  return `${os}-${process.arch}`;
}

/** Every asset as key ('grammars/python.wasm') to absolute file path. */
export function assetMap() {
  const assets = {};
  const visit = (dir, key) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(file, `${key}/${entry.name}`);
      else if (entry.isFile()) assets[`${key}/${entry.name}`] = file;
    }
  };
  for (const dir of ASSET_DIRS) visit(path.join(root, dir), dir);
  assets[PARSER_RUNTIME_ASSET] = require.resolve('web-tree-sitter/web-tree-sitter.wasm');
  return assets;
}

function run(command, args) {
  const ran = spawnSync(command, args, { encoding: 'utf8', windowsHide: true, shell: false });
  if (ran.status !== 0) throw new Error(`${command} ${args.join(' ')} failed (exit ${ran.status ?? ran.error?.message}):\n${ran.stderr}`);
  return ran;
}

/** Builds the binary for this machine and returns its path. */
export async function buildSea({ out = path.join(root, 'build-bin') } = {}) {
  const cli = path.join(root, 'dist', 'cli.js');
  if (!fs.existsSync(cli)) throw new Error('dist/cli.js is missing. Run `npm run build` first.');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const target = hostTarget();
  const work = path.join(out, `sea-${target}`);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });

  // 1. One CommonJS file. Inside the binary, import.meta does not exist in CommonJS, so it is
  //    replaced by the file URL of the running file (the binary itself, which assets.ts never
  //    reads from: it asks node:sea instead).
  const esbuild = await import('esbuild');
  const bundle = path.join(work, 'cli.cjs');
  await esbuild.build({
    entryPoints: [cli],
    outfile: bundle,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    define: { 'import.meta.url': '__qcrFileUrl' },
    banner: { js: 'const __qcrFileUrl = require("node:url").pathToFileURL(__filename).href;' },
    legalComments: 'none',
    logLevel: 'warning',
  });

  // 2. The blob. No V8 code cache: V8 rejects a cache made on another machine and then prints
  // "Warning: Code cache data rejected." on every run, which would also land in the hook output.
  const blob = path.join(work, 'sea-prep.blob');
  const config = path.join(work, 'sea-config.json');
  fs.writeFileSync(config, `${JSON.stringify({ main: bundle, output: blob, disableExperimentalSEAWarning: true, useCodeCache: false, assets: assetMap() }, null, 2)}\n`);
  run(process.execPath, ['--experimental-sea-config', config]);

  // 3. The binary.
  const binary = path.join(out, `${pkg.name}-${pkg.version}-${target}${process.platform === 'win32' ? '.exe' : ''}`);
  fs.rmSync(binary, { force: true });
  fs.copyFileSync(process.execPath, binary);
  fs.chmodSync(binary, 0o755);
  if (process.platform === 'darwin') run('codesign', ['--remove-signature', binary]);
  const { inject } = require('postject');
  await inject(binary, 'NODE_SEA_BLOB', fs.readFileSync(blob), {
    sentinelFuse: SENTINEL_FUSE,
    ...(process.platform === 'darwin' ? { machoSegmentName: 'NODE_SEA' } : {}),
  });
  if (process.platform === 'darwin') run('codesign', ['--sign', '-', binary]);
  fs.rmSync(work, { recursive: true, force: true });
  return binary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { values } = parseArgs({ options: { out: { type: 'string' } } });
  try {
    const binary = await buildSea({ out: values.out ? path.resolve(values.out) : undefined });
    console.log(`Built ${path.relative(root, binary).split(path.sep).join('/')} (${fs.statSync(binary).size} bytes)`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
