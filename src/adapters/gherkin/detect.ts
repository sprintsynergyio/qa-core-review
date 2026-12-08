// Which projects and files the Gherkin adapter claims (SPEC.md Sections 7.4 and 9.4). A project
// is a folder whose manifest names a Cucumber runner in any language, or that holds a Cucumber
// config file. Feature files with no such folder above them belong to one project at the root,
// which exists only when there are such files.
import { detectFromMarkers } from '../../detect/markers.js';
import { createGlobMatcher } from '../../util/glob.js';
import type { AdapterProfile, FrameworkDescriptor, ProjectMarker, ProjectProbe } from '../types.js';

const MANIFESTS = {
  js: ['package.json'],
  python: ['pyproject.toml', 'requirements*.txt', 'setup.cfg', 'setup.py', 'Pipfile'],
  java: ['pom.xml', 'build.gradle', 'build.gradle.kts'],
  ruby: ['Gemfile', '*.gemspec'],
  dotnet: ['*.csproj', 'Directory.Packages.props'],
};
type Family = keyof typeof MANIFESTS;
const declares = (names: Partial<Record<Family, string[]>>): ProjectMarker[] =>
  Object.entries(names).flatMap(([family, list]) => list.flatMap((contains) => MANIFESTS[family as Family].map((file) => ({ file, contains }))));

/** Cucumber runners by language, and the config files that only a Cucumber project has. */
const CUCUMBER: FrameworkDescriptor = {
  id: 'cucumber',
  role: 'runner',
  displayName: 'Cucumber',
  projectMarkers: [
    ...declares({
      js: ['@cucumber/cucumber', 'cucumber', 'playwright-bdd', '@badeball/cypress-cucumber-preprocessor'],
      python: ['behave', 'pytest-bdd'],
      java: ['io.cucumber', 'cucumber-java'],
      ruby: ['cucumber'],
      dotnet: ['Reqnroll', 'Reqnroll.NUnit', 'Reqnroll.xUnit', 'Reqnroll.MsTest', 'SpecFlow', 'SpecFlow.NUnit', 'SpecFlow.xUnit', 'SpecFlow.MsTest'],
    }),
    ...['cucumber.js', 'cucumber.cjs', 'cucumber.mjs', 'cucumber.json', 'cucumber.yml', 'cucumber.yaml', 'behave.ini', '.behaverc', 'reqnroll.json', 'specflow.json'].map((file) => ({ file })),
  ],
  fileMarkers: ['Feature:'],
};

/** Libraries the step definitions use. They describe a Cucumber project; on their own they never make one. */
const LIBRARIES: FrameworkDescriptor[] = [
  {
    id: 'playwright', role: 'library', displayName: 'Playwright', fileMarkers: [],
    projectMarkers: declares({ js: ['@playwright/test', 'playwright-bdd'], python: ['playwright', 'pytest-playwright'], java: ['com.microsoft.playwright'], dotnet: ['Microsoft.Playwright'] }),
  },
  {
    id: 'selenium', role: 'library', displayName: 'Selenium', fileMarkers: [],
    projectMarkers: declares({ js: ['selenium-webdriver'], python: ['selenium'], java: ['selenium-java', 'org.seleniumhq.selenium'], ruby: ['selenium-webdriver'], dotnet: ['Selenium.WebDriver'] }),
  },
  { id: 'cypress', role: 'library', displayName: 'Cypress', fileMarkers: [], projectMarkers: declares({ js: ['cypress'] }) },
  { id: 'capybara', role: 'library', displayName: 'Capybara', fileMarkers: [], projectMarkers: declares({ ruby: ['capybara'] }) },
  { id: 'restassured', role: 'library', displayName: 'REST Assured', fileMarkers: [], projectMarkers: declares({ java: ['rest-assured', 'io.rest-assured'] }) },
];

/** The view of a folder below the probe's own folder, from the files the probe lists. */
function below(probe: ProjectProbe, all: readonly string[], dir: string): ProjectProbe {
  const files = all.filter((file) => file.startsWith(`${dir}/`)).map((file) => file.slice(dir.length + 1));
  const direct = new Set(files.filter((file) => !file.includes('/')));
  return {
    dir: `${probe.dir === '.' ? '' : `${probe.dir}/`}${dir}`,
    hasFile: (name) => direct.has(name),
    readText: (name, maxBytes) => probe.readText(`${dir}/${name}`, maxBytes),
    list: (glob, limit) => files.filter(createGlobMatcher([glob])).slice(0, limit),
  };
}

/**
 * True when a feature file under the root has no folder with a Cucumber manifest above it. Only
 * then is a root project needed for it: other feature files belong to the projects above them.
 */
function hasLooseFeature(probe: ProjectProbe): boolean {
  const all = probe.list('**/*', Number.MAX_SAFE_INTEGER);
  const cucumber = new Map<string, boolean>();
  const isProject = (dir: string): boolean => {
    if (!cucumber.has(dir)) {
      const found = detectFromMarkers(below(probe, all, dir), { id: gherkinProfile.id, languages: gherkinProfile.languages, frameworks: [CUCUMBER] }, { manifests: [] });
      cucumber.set(dir, found !== null && !found.weak);
    }
    return cucumber.get(dir)!;
  };
  return all.filter((file) => file.toLowerCase().endsWith('.feature')).some((file) => {
    const parts = file.split('/').slice(0, -1);
    return !parts.some((_, index) => isProject(parts.slice(0, index + 1).join('/')));
  });
}

export const gherkinProfile: AdapterProfile = {
  id: 'gherkin',
  tier: 2,
  languages: ['gherkin'],
  extensions: ['.feature'],
  frameworks: [CUCUMBER, ...LIBRARIES],
  defaultInclude: ['**/*.feature'],
  defaultExclude: [],
  languageOf: () => 'gherkin',
  detectProject(probe) {
    const base = { id: gherkinProfile.id, languages: gherkinProfile.languages };
    // Feature files with no Cucumber manifest above them still need a project, for their step definitions: the root.
    const fallbackRunner = { id: 'cucumber', evidence: 'feature files with no Cucumber manifest: Cucumber assumed' } as const;
    const project = detectFromMarkers(probe, { ...base, frameworks: [CUCUMBER] }, { manifests: [], weakManifests: probe.dir === '.' ? ['**/*.feature'] : [], fallbackRunner });
    if (project?.weak) return hasLooseFeature(probe) ? project : null;
    if (!project) return project;
    const libraries = detectFromMarkers(probe, { ...base, frameworks: LIBRARIES }, { manifests: [] });
    return libraries ? { ...project, frameworks: [...project.frameworks, ...libraries.frameworks], evidence: [...new Set([...project.evidence, ...libraries.evidence])] } : project;
  },
};
