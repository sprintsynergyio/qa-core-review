// Python: which files are tests and how a project shows its frameworks (SPEC.md Sections 7.4, 9.2).
// The parser half of the adapter is added in Milestone 13.
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile, FrameworkDescriptor, ProjectMarker } from '../types.js';

/** Files that list dependencies. `poetry.lock` marks a project but is too large to search. */
const DEPENDENCY_FILES = ['pyproject.toml', 'requirements*.txt', 'setup.cfg', 'setup.py', 'Pipfile', 'tox.ini'];
const declares = (...names: string[]): ProjectMarker[] => names.flatMap((contains) => DEPENDENCY_FILES.map((file) => ({ file, contains })));
/** Cucumber runners for Python. Their tests are feature files, which the Gherkin adapter reviews. */
const BDD_PACKAGES = ['behave', 'pytest-bdd'];
const TEST_FILES = ['**/test_*.py', '**/*_test.py', '**/tests/**/*.py', '**/test/**/*.py'];

const frameworks: FrameworkDescriptor[] = [
  {
    id: 'pytest',
    role: 'runner',
    displayName: 'pytest',
    // pytest-playwright needs pytest, so it proves pytest too. `[tool.pytest.ini_options]` is pytest config.
    projectMarkers: [...declares('pytest', 'pytest-playwright', 'tool.pytest.ini_options'), { file: 'pytest.ini' }, { file: 'conftest.py' }],
    fileMarkers: ['import pytest', 'from pytest'],
  },
  { id: 'unittest', role: 'runner', displayName: 'unittest', projectMarkers: [], fileMarkers: ['import unittest', 'from unittest'] },
  {
    id: 'playwright-python',
    role: 'library',
    displayName: 'Playwright for Python',
    projectMarkers: declares('pytest-playwright', 'playwright'),
    fileMarkers: ['playwright.sync_api', 'playwright.async_api'],
  },
  { id: 'selenium', role: 'library', displayName: 'Selenium', projectMarkers: declares('selenium'), fileMarkers: ['from selenium', 'import selenium'] },
];

export const pythonProfile: AdapterProfile = {
  id: 'python',
  tier: 1,
  languages: ['python'],
  extensions: ['.py'],
  frameworks,
  defaultInclude: TEST_FILES,
  defaultExclude: [],
  languageOf: () => 'python',
  detectProject(probe) {
    const fallbackRunner = { id: 'unittest', evidence: 'no test runner in the manifests: unittest assumed' } as const;
    const manifests = [...DEPENDENCY_FILES, 'poetry.lock', 'pytest.ini'];
    const project = detectFromMarkers(probe, pythonProfile, { manifests, weakManifests: ['conftest.py'], fallbackRunner });
    if (!project) return project;
    const found = manifests.flatMap((name) => (name.includes('*') ? probe.list(name, 20) : probe.hasFile(name) ? [name] : []));
    // A behave or pytest-bdd project with no Python test file has its tests in feature files, for the Gherkin adapter.
    // (pytest-bdd step files named test_*.py are Python test files, so such a project stays.)
    const bdd = new RegExp(`(^|[^\\w.-])(${BDD_PACKAGES.join('|')})($|[^\\w.-])`, 'im');
    if (found.some((file) => bdd.test(probe.readText(file) ?? '')) && TEST_FILES.every((glob) => probe.list(glob, 1).length === 0)) return null;
    if (project.frameworks.length !== 1 || project.evidence[0] !== fallbackRunner.evidence) return project;
    // A requirements file that only installs Robot Framework and its libraries belongs to the robot adapter.
    return found.every((file) => file.startsWith('requirements') && /^robotframework\b/im.test(probe.readText(file) ?? '')) ? null : project;
  },
};
