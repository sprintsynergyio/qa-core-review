// Which projects and files the performance adapter claims (SPEC.md Sections 7.4 and 9.4).
// A k6 script is a .js or .ts file like any other, so a file is claimed only when it imports a
// k6 module. Every other JavaScript or TypeScript file goes on to the JS adapter.
import { detectFromMarkers } from '../../detect/markers.js';
import { dependencyNames, jsProfile, scriptCommands } from '../js/detect.js';
import type { AdapterProfile } from '../types.js';
import { K6_FRAMEWORK, K6_IMPORT, SCRIPT_FOLDERS, SCRIPT_SUFFIX } from './vocab.js';

const SOURCE = 'js,mjs,cjs,ts,mts,cts';

export const perfProfile: AdapterProfile = {
  id: 'perf',
  tier: 2,
  languages: ['javascript', 'typescript'],
  extensions: ['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'],
  frameworks: [K6_FRAMEWORK],
  // The usual k6 folders, plus every file the JS adapter would read, so a k6 script in tests/ is not reviewed as a JS test.
  defaultInclude: [`**/{${SCRIPT_FOLDERS.join(',')}}/**/*.{${SOURCE}}`, `**/*${SCRIPT_SUFFIX}.{${SOURCE}}`, ...jsProfile.defaultInclude],
  defaultExclude: jsProfile.defaultExclude,
  languageOf: (filePath) => jsProfile.languageOf(filePath),
  claimsFile: (_filePath, head) => K6_IMPORT.test(head),
  // A folder is a k6 project only when its package.json names k6. Many k6 projects have no manifest at all; their files are still reviewed.
  detectProject: (probe) => detectFromMarkers(probe, perfProfile, { manifests: [], dependencyNames, scriptCommands }),
};
