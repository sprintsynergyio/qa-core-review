// JS/TS: which files are tests and how a project shows its frameworks (SPEC.md Sections 7.4, 9.1).
// The parser half of the adapter (queries, vocabulary, normalizer) is added in Milestone 4.
import { detectFromMarkers } from '../../detect/markers.js';
import { K6_FRAMEWORK } from '../perf/vocab.js';
import { declaresNewman } from '../postman/detect.js';
import type { AdapterProfile, FrameworkDescriptor } from '../types.js';

const PKG = 'package.json';
const SOURCE = 'ts,tsx,js,jsx,mjs,cjs,mts,cts';

const frameworks: FrameworkDescriptor[] = [
  { id: 'playwright', role: 'runner', displayName: 'Playwright', projectMarkers: [{ file: PKG, contains: '@playwright/test' }, { file: 'playwright.config.*' }], fileMarkers: ['@playwright/test'] },
  { id: 'cypress', role: 'runner', displayName: 'Cypress', projectMarkers: [{ file: PKG, contains: 'cypress' }, { file: 'cypress.config.*' }], fileMarkers: ['cy.'] },
  { id: 'jest', role: 'runner', displayName: 'Jest', projectMarkers: [{ file: PKG, contains: 'jest' }, { file: 'jest.config.*' }], fileMarkers: ['@jest/globals', 'jest.'] },
  { id: 'vitest', role: 'runner', displayName: 'Vitest', projectMarkers: [{ file: PKG, contains: 'vitest' }, { file: 'vitest.config.*' }], fileMarkers: ['vitest'] },
  { id: 'mocha', role: 'runner', displayName: 'Mocha', projectMarkers: [{ file: PKG, contains: 'mocha' }, { file: '.mocharc*' }], fileMarkers: ['mocha'] },
  {
    id: 'webdriverio',
    role: 'runner',
    displayName: 'WebdriverIO',
    projectMarkers: [{ file: PKG, contains: 'webdriverio' }, { file: PKG, contains: '@wdio/' }, { file: 'wdio.conf.*' }],
    fileMarkers: ['@wdio/globals', 'browser.$'],
  },
  // node:test is built into Node, so no dependency names it. A script that runs `node --test` does.
  { id: 'node-test', role: 'runner', displayName: 'node:test', projectMarkers: [{ file: PKG, runs: 'node --test' }], fileMarkers: ['node:test'] },
];

/** A parsed package.json, or null for another file. One that cannot be parsed declares nothing. */
function readPackage(file: string, text: string): { dependencies?: object; devDependencies?: object; scripts?: unknown } | null {
  if (file !== PKG) return null;
  try {
    const pkg: unknown = JSON.parse(text);
    return typeof pkg === 'object' && pkg !== null ? pkg : {};
  } catch {
    return {};
  }
}

/** The names under `dependencies` and `devDependencies` of a package.json. */
export function dependencyNames(file: string, text: string): string[] | null {
  const pkg = readPackage(file, text);
  return pkg && [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
}

/** The commands under `scripts` of a package.json. */
export function scriptCommands(file: string, text: string): string[] {
  const scripts = readPackage(file, text)?.scripts;
  return typeof scripts === 'object' && scripts !== null ? Object.values(scripts).filter((command): command is string => typeof command === 'string') : [];
}

export const jsProfile: AdapterProfile = {
  id: 'js',
  tier: 1,
  languages: ['javascript', 'typescript'],
  extensions: ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'],
  frameworks,
  defaultInclude: [`**/*.{spec,test,cy}.{${SOURCE}}`, `**/{tests,test,e2e,__tests__,cypress/e2e,specs}/**/*.{${SOURCE}}`],
  // Type declarations and runner config files are never tests, even inside a tests folder.
  defaultExclude: ['**/*.d.ts', `**/*.config.{${SOURCE}}`, `**/wdio.conf.{${SOURCE}}`],
  languageOf: (filePath) => (/\.(ts|tsx|mts|cts)$/i.test(filePath) ? 'typescript' : 'javascript'),
  detectProject(probe) {
    const project = detectFromMarkers(probe, jsProfile, { manifests: [PKG], weakManifests: ['tsconfig.json', 'jsconfig.json'], dependencyNames, scriptCommands });
    // A package.json with no test runner that only serves k6 scripts (their types, `k6 run`) belongs to the perf adapter,
    // and one with no JS test runner that installs or runs Newman is there for Postman collections: the postman adapter owns it.
    const k6 = project?.frameworks.length === 0 && detectFromMarkers(probe, { id: 'perf', languages: [], frameworks: [K6_FRAMEWORK] }, { manifests: [], dependencyNames, scriptCommands });
    return k6 || (project && project.frameworks.length === 0 && declaresNewman(probe.readText(PKG) ?? '')) ? null : project;
  },
};
