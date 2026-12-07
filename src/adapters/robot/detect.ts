// Which projects and files the Robot Framework adapter claims (SPEC.md Section 9.4).
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile } from '../types.js';

export const robotProfile: AdapterProfile = {
  id: 'robot',
  tier: 2,
  languages: ['robot'],
  extensions: ['.robot', '.resource'],
  frameworks: [{
    id: 'robot',
    role: 'runner',
    displayName: 'Robot Framework',
    projectMarkers: [
      { file: 'requirements.txt', contains: 'robotframework' },
      { file: 'requirements-dev.txt', contains: 'robotframework' },
      { file: 'pyproject.toml', contains: 'robotframework' },
      { file: '*.robot' },
    ],
    fileMarkers: ['*** Test Cases ***', '*** Tasks ***', '*** Keywords ***'],
  }],
  defaultInclude: ['**/*.robot', '**/*.resource'],
  defaultExclude: [],
  languageOf: () => 'robot',
  detectProject: (probe) => detectFromMarkers(probe, robotProfile, {
    // A requirements file alone does not make a project: many suites have one and never use Robot.
    manifests: ['*.robot'],
  }),
};
