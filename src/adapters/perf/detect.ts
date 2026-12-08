// Which projects and files the performance adapter claims (SPEC.md Sections 7.4 and 9.4).
// A k6 script is a .js or .ts file like any other, so such a file is claimed only when it imports
// a k6 module; every other JavaScript or TypeScript file goes on to the JS adapter. A .jmx file
// is a JMeter test plan.
import { detectFromMarkers } from '../../detect/markers.js';
import { dependencyNames, jsProfile, scriptCommands } from '../js/detect.js';
import type { AdapterProfile } from '../types.js';
import { JMETER_FRAMEWORK, JMX_EXTENSION, K6_FRAMEWORK, K6_IMPORT, SCRIPT_FOLDERS, SCRIPT_SUFFIX } from './vocab.js';

const SOURCE = 'js,mjs,cjs,ts,mts,cts';
const isPlan = (filePath: string): boolean => filePath.toLowerCase().endsWith(JMX_EXTENSION);

export const perfProfile: AdapterProfile = {
  id: 'perf',
  tier: 2,
  languages: ['javascript', 'typescript', 'jmeter'],
  extensions: ['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts', JMX_EXTENSION],
  frameworks: [K6_FRAMEWORK, JMETER_FRAMEWORK],
  // The usual k6 folders, plus every file the JS adapter would read, so a k6 script in tests/ is not reviewed as a JS test.
  defaultInclude: [`**/{${SCRIPT_FOLDERS.join(',')}}/**/*.{${SOURCE}}`, `**/*${SCRIPT_SUFFIX}.{${SOURCE}}`, ...jsProfile.defaultInclude, `**/*${JMX_EXTENSION}`],
  defaultExclude: jsProfile.defaultExclude,
  languageOf: (filePath) => (isPlan(filePath) ? 'jmeter' : jsProfile.languageOf(filePath)),
  claimsFile: (filePath, head) => isPlan(filePath) || K6_IMPORT.test(head),
  // A folder is a k6 project when its package.json names k6, and a JMeter project when it holds test plans (unless a folder above is
  // already one) or uses the JMeter Maven plugin. Many k6 projects have no manifest at all; their files are still reviewed.
  detectProject: (probe) => detectFromMarkers(probe, perfProfile, { manifests: [], weakManifests: [`*${JMX_EXTENSION}`], dependencyNames, scriptCommands }),
};
