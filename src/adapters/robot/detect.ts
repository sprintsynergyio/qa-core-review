// Which projects and files the Robot Framework adapter claims (SPEC.md Section 9.4).
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile, ProjectMarker } from '../types.js';

const REQUIREMENTS = ['requirements*.txt', 'pyproject.toml', 'robot.toml'];
const declares = (name: string): ProjectMarker[] => REQUIREMENTS.map((file) => ({ file, contains: name }));

export const robotProfile: AdapterProfile = {
  id: 'robot',
  tier: 2,
  languages: ['robot'],
  // `.resource` files hold keywords, not tests: they are read when a suite imports them.
  extensions: ['.robot', '.resource'],
  frameworks: [
    { id: 'robot', role: 'runner', displayName: 'Robot Framework', projectMarkers: [...declares('robotframework'), { file: 'robot.toml' }, { file: '*.robot' }], fileMarkers: ['*** Test Cases ***', '*** Tasks ***'] },
    { id: 'selenium', role: 'library', displayName: 'SeleniumLibrary', projectMarkers: declares('robotframework-seleniumlibrary'), fileMarkers: ['SeleniumLibrary'] },
    { id: 'playwright', role: 'library', displayName: 'Browser library', projectMarkers: declares('robotframework-browser'), fileMarkers: ['Browser'] },
  ],
  defaultInclude: ['**/*.robot'],
  defaultExclude: [],
  languageOf: () => 'robot',
  // A folder of suites is a project only when no folder above it is one, so `tests/` does not split off from the root.
  detectProject: (probe) => detectFromMarkers(probe, robotProfile, { manifests: ['robot.toml'], weakManifests: ['*.robot'] }),
};
