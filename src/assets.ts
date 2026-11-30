// Every file the tool ships next to its code is read through this module: grammars, the review
// page, schemas, templates and the skill. There are two sources: the package folder (npm and
// Docker) and the assets embedded in the standalone binary (`node:sea`, SPEC.md Section 15.2).
// Nothing else in the code base may build a path to these files.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as sea from 'node:sea';
import { fileURLToPath } from 'node:url';

/** The folders that hold assets. A name outside them is a bug, not a missing file. */
export const ASSET_DIRS = ['grammars', 'ui', 'schemas', 'templates', 'skill'] as const;

/** The key of the parser's own WebAssembly runtime among the assets embedded in the binary. */
export const PARSER_RUNTIME_ASSET = 'runtime/web-tree-sitter.wasm';

/** What this module needs from `node:sea`. */
export interface EmbeddedAssets {
  getAsset(key: string): ArrayBuffer;
}

/** The embedded assets when this process is the standalone binary, otherwise null. */
let embedded: EmbeddedAssets | null = sea.isSea() ? sea : null;

/**
 * Switches the asset source: embedded assets, or `null` for the package folder. Only tests and
 * the binary smoke script call this; the binary itself is detected with `sea.isSea()`.
 */
export function useEmbeddedAssets(source: EmbeddedAssets | null): void {
  embedded = source;
}

/** True when assets come from the standalone binary instead of the package folder. */
export function isStandaloneBinary(): boolean {
  return embedded !== null;
}

/** The package folder. This file is dist/assets.js, so the package is one level up. */
function packageRoot(): string {
  return path.dirname(path.dirname(fileURLToPath(import.meta.url)));
}

/** The parts of an asset name, after checking that it stays inside the asset folders. */
function assetParts(name: string): string[] {
  const parts = name.split('/');
  const safe = !name.includes('\\') && parts.every((part) => part !== '' && part !== '.' && part !== '..');
  if (!safe || parts.length < 2 || !(ASSET_DIRS as readonly string[]).includes(parts[0]!)) {
    throw new Error(`Not an asset name: "${name}". Use a path such as "grammars/python.wasm".`);
  }
  return parts;
}

/**
 * The absolute path of an asset in the package folder. `name` is package-relative with '/'
 * separators on every OS, for example 'grammars/python.wasm'.
 */
export function assetPath(name: string): string {
  return path.join(packageRoot(), ...assetParts(name));
}

function readEmbedded(source: EmbeddedAssets, key: string): Uint8Array {
  try {
    return new Uint8Array(source.getAsset(key));
  } catch {
    throw new Error(`Asset not found: ${key}`);
  }
}

export function readAsset(name: string): Uint8Array {
  if (embedded !== null) {
    assetParts(name);
    return readEmbedded(embedded, name);
  }
  const file = assetPath(name);
  try {
    return fs.readFileSync(file);
  } catch {
    throw new Error(`Asset not found: ${name}`);
  }
}

export function readAssetText(name: string): string {
  return Buffer.from(readAsset(name)).toString('utf8');
}

/** The WebAssembly runtime of the parser, from the web-tree-sitter dependency. */
export function readParserRuntime(): Uint8Array {
  if (embedded !== null) return readEmbedded(embedded, PARSER_RUNTIME_ASSET);
  const require = createRequire(import.meta.url);
  return fs.readFileSync(require.resolve('web-tree-sitter/web-tree-sitter.wasm'));
}
