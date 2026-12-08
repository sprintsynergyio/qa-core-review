// Postman and Newman: which projects and files the adapter claims (SPEC.md Sections 7.4 and 9.4).
// A package.json is read as text for `newman`. Newman is never run.
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile, SourceFile } from '../types.js';
import { COLLECTION_SCHEMA } from './vocab.js';

const PKG = 'package.json';
/** The file name Postman gives an exported collection. */
export const EXPORT_NAME = /\.postman_collection\.json$/i;

/** A parsed package.json, or null for another file or one that cannot be parsed. */
function readPackage(file: string, text: string): { dependencies?: object; devDependencies?: object; scripts?: unknown } | null {
  if (file !== PKG) return null;
  try {
    const pkg: unknown = JSON.parse(text);
    return typeof pkg === 'object' && pkg !== null ? pkg : null;
  } catch {
    return null;
  }
}
const dependencyNames = (file: string, text: string): string[] | null => {
  const pkg = readPackage(file, text);
  return pkg && [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
};
const scriptCommands = (file: string, text: string): string[] => {
  const scripts = readPackage(file, text)?.scripts;
  return typeof scripts === 'object' && scripts !== null ? Object.values(scripts).filter((command): command is string => typeof command === 'string') : [];
};

/** True when a package.json installs Newman or runs it from a script. */
export const declaresNewman = (text: string): boolean => (dependencyNames(PKG, text) ?? []).includes('newman') || scriptCommands(PKG, text).some((command) => /(?:^|[\s/])newman\s+run\b/.test(command));

/**
 * True for a file the adapter reads: an export named `*.postman_collection.json`, or a JSON file
 * whose `info.schema` names the Postman collection format. Environments, globals, data files and
 * Newman reports are not collections.
 */
export const isCollectionFile = (file: Pick<SourceFile, 'path' | 'text'>): boolean => EXPORT_NAME.test(file.path) || file.text.includes(COLLECTION_SCHEMA);

export const postmanProfile: AdapterProfile = {
  id: 'postman',
  tier: 2,
  languages: ['postman'],
  // Collections are `.json` files. Only those in the include globs are looked at, and of those
  // only real collections are reviewed (see isCollectionFile).
  extensions: ['.json'],
  frameworks: [
    {
      id: 'postman', role: 'runner', displayName: 'Postman (Newman)',
      projectMarkers: [{ file: PKG, contains: 'newman' }, { file: PKG, runs: 'newman run' }, { file: '*.postman_collection.json' }],
      fileMarkers: [COLLECTION_SCHEMA],
    },
  ],
  defaultInclude: ['**/*{collection,Collection}*.json', '**/{postman,Postman,collections}/**/*.json'],
  // Environments, globals and data files sit next to collections; Newman writes its reports to newman/.
  defaultExclude: ['**/*.postman_environment.json', '**/*.postman_globals.json', '**/{environments,data,newman}/**', '**/package.json', '**/package-lock.json'],
  languageOf: () => 'postman',
  acceptsFile: (file) => isCollectionFile(file),
  // A package.json that installs or runs Newman makes a project. A folder of exported collections makes one only when no folder above it is one.
  detectProject: (probe) => detectFromMarkers(probe, postmanProfile, { manifests: [], weakManifests: ['*.postman_collection.json'], dependencyNames, scriptCommands }),
};
