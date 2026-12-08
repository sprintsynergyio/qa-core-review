// Java: which files are tests and how a project shows its frameworks (SPEC.md Sections 7.4, 9.3).
// The parser half of the adapter is added in Milestone 14. Build files are read as text and
// searched for Maven and Gradle coordinates. Maven and Gradle are never run.
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile, FrameworkDescriptor, ProjectMarker, ProjectProbe } from '../types.js';

export const BUILD_FILES = ['pom.xml', 'build.gradle', 'build.gradle.kts'];
export const SETTINGS_FILES = ['settings.gradle', 'settings.gradle.kts'];

/**
 * True when a build folder uses Kotlin: its build files name Kotlin (`kotlin("jvm")`, `org.jetbrains.kotlin`,
 * `kotlin-maven-plugin`), or it has Kotlin files. The Kotlin adapter reports such a folder, with Java as a
 * second language when it has Java files too, so the Java profile leaves it alone.
 */
export function usesKotlin(probe: ProjectProbe): boolean {
  const builds = [...BUILD_FILES, ...SETTINGS_FILES].filter((file) => probe.hasFile(file));
  if (builds.length === 0) return false;
  return builds.some((file) => /\bkotlin\b/i.test(probe.readText(file, 512 * 1024) ?? '')) || probe.list('**/*.kt', 1).length > 0;
}
const declares = (...names: string[]): ProjectMarker[] => names.flatMap((contains) => BUILD_FILES.map((file) => ({ file, contains })));

const frameworks: FrameworkDescriptor[] = [
  {
    id: 'junit5',
    role: 'runner',
    displayName: 'JUnit 5',
    // spring-boot-starter-test brings JUnit 5 with it.
    projectMarkers: declares('org.junit.jupiter', 'junit-jupiter', 'junit-jupiter-api', 'junit-jupiter-engine', 'spring-boot-starter-test'),
    fileMarkers: ['org.junit.jupiter'],
  },
  // The bare name `junit` is the JUnit 4 artifact (`junit:junit`).
  { id: 'junit4', role: 'runner', displayName: 'JUnit 4', projectMarkers: declares('junit', 'junit-vintage-engine'), fileMarkers: ['org.junit.Test'] },
  { id: 'testng', role: 'runner', displayName: 'TestNG', projectMarkers: declares('org.testng', 'testng'), fileMarkers: ['org.testng'] },
  { id: 'selenium', role: 'library', displayName: 'Selenium', projectMarkers: declares('org.seleniumhq.selenium', 'selenium-java'), fileMarkers: ['org.openqa.selenium'] },
  { id: 'restassured', role: 'library', displayName: 'REST Assured', projectMarkers: declares('io.rest-assured', 'rest-assured'), fileMarkers: ['io.restassured'] },
  { id: 'playwright-java', role: 'library', displayName: 'Playwright for Java', projectMarkers: declares('com.microsoft.playwright'), fileMarkers: ['com.microsoft.playwright'] },
  { id: 'cucumber', role: 'library', displayName: 'Cucumber', projectMarkers: declares('io.cucumber', 'cucumber-java'), fileMarkers: ['io.cucumber'] },
];

export const javaProfile: AdapterProfile = {
  id: 'java',
  tier: 1,
  languages: ['java'],
  extensions: ['.java'],
  frameworks,
  defaultInclude: ['**/src/test/java/**/*.java', '**/*Test.java', '**/*Tests.java', '**/*IT.java', '**/Test*.java'],
  defaultExclude: [],
  languageOf: () => 'java',
  detectProject: (probe) => (usesKotlin(probe) ? null : detectFromMarkers(probe, javaProfile, { manifests: BUILD_FILES, weakManifests: SETTINGS_FILES })),
};
