// Kotlin: which projects and files the adapter claims, and which frameworks a file uses (SPEC.md
// Sections 7.4 and 9.4). Gradle and Maven files are read as text. Gradle is never run. A build
// folder that uses Kotlin is a Kotlin project, with Java as a second language when it has Java
// files too, so that one project is reported once (the Java profile leaves such a folder alone).
import { detectFromMarkers } from '../../detect/markers.js';
import type { FrameworkId, LanguageId } from '../../model/types.js';
import { JAVA_LEXICAL, scanLines } from '../../parse/lexical.js';
import { BUILD_FILES, javaProfile, SETTINGS_FILES, usesKotlin } from '../java/detect.js';
import type { AdapterProfile, FrameworkGuess, ProjectMarker, SourceFile } from '../types.js';
import { FRAMEWORK_PACKAGES, KOTLIN_TEST, RUNNERS, SPEC_STYLES, TEST_ANNOTATIONS } from './vocab.js';

const declares = (...names: string[]): ProjectMarker[] => names.flatMap((contains) => BUILD_FILES.map((file) => ({ file, contains })));

export const kotlinProfile: AdapterProfile = {
  id: 'kotlin',
  tier: 2,
  languages: ['kotlin'],
  extensions: ['.kt'],
  frameworks: [
    { id: 'kotest', role: 'runner', displayName: 'Kotest', projectMarkers: declares('io.kotest', 'kotest-runner-junit5'), fileMarkers: ['io.kotest'] },
    ...javaProfile.frameworks,
  ],
  // Gradle keeps tests in `src/test`, Kotlin Multiplatform and Android in `src/<target>Test` (`commonTest`, `jvmTest`, `androidTest`),
  // Amper and some Ktor projects in `test/`. A test file elsewhere is found by its name.
  defaultInclude: ['**/*Test.kt', '**/*Tests.kt', '**/*Spec.kt', '**/*IT.kt', '**/src/test/**/*.kt', '**/src/*Test/**/*.kt', '**/test/**/*.kt', '**/tests/**/*.kt'],
  defaultExclude: [],
  languageOf: () => 'kotlin',
  detectProject(probe) {
    if (!usesKotlin(probe)) return null;
    const languages: LanguageId[] = ['kotlin', ...(probe.list('**/*.java', 1).length > 0 ? ['java' as const] : [])];
    const project = detectFromMarkers(probe, { ...kotlinProfile, languages }, { manifests: BUILD_FILES, weakManifests: SETTINGS_FILES });
    return project;
  },
};

const TEST_NAMES = [...new Set(Object.keys(TEST_ANNOTATIONS).map((name) => name.slice(name.lastIndexOf('.') + 1)))];
const DECLARES = new RegExp(`@(?:[\\w.]+\\.)?(?:${TEST_NAMES.join('|')})\\b|:\\s*(?:[\\w.]+\\.)?(?:${SPEC_STYLES.join('|')})\\s*[({]`);
const IMPORT = /^\s*import\s+([\w.]+)/gm;

const codeOf = (file: Pick<SourceFile, 'text'>): string => scanLines(file.text, JAVA_LEXICAL).map((line) => line.codeNoStrings).join('\n');
/** True when the file declares a test: an annotation such as `@Test`, or a class that extends a Kotest spec. */
export const declaresTests = (file: Pick<SourceFile, 'text'>): boolean => DECLARES.test(codeOf(file));

/** The runner of one file: the framework of its spec style or test annotation, from its imports; else the runner of its project. */
export function detectKotlinFrameworks(file: SourceFile): FrameworkGuess {
  const code = codeOf(file);
  const declared = file.project?.frameworks ?? [];
  const imported = [...code.matchAll(IMPORT)].map((match) => match[1]!);
  const homes = Object.keys(FRAMEWORK_PACKAGES).sort((a, b) => b.length - a.length);
  const seen = [...new Set(imported.map((name) => homes.find((home) => name === home || name.startsWith(`${home}.`))).filter((home) => home !== undefined).map((home) => FRAMEWORK_PACKAGES[home!]!))];
  const spec = new RegExp(`:\\s*(?:[\\w.]+\\.)?(?:${SPEC_STYLES.join('|')})\\s*[({]`).test(code);
  const testing = [...new Set(imported.filter((name) => name in TEST_ANNOTATIONS).map((name) => TEST_ANNOTATIONS[name]!.runner).filter((id) => id !== 'unknown'))];
  const projectRunner = RUNNERS.find((id) => declared.includes(id) && id !== 'kotest');
  const guess = (runner: FrameworkId, confidence: FrameworkGuess['confidence']): FrameworkGuess => ({ runner, libraries: seen.filter((id) => id !== runner && !RUNNERS.includes(id)), confidence });
  if (file.project?.evidence[0]?.startsWith('config: ')) {
    const forced = RUNNERS.find((id) => declared.includes(id));
    if (forced) return guess(forced, 'high');
  }
  if (spec) return guess('kotest', 'high');
  if (testing.length > 0) return guess(testing.find((id) => declared.includes(id)) ?? testing[0]!, testing.length === 1 ? 'high' : 'medium');
  // kotlin.test runs on the JUnit of the project.
  if (imported.some((name) => name.startsWith(`${KOTLIN_TEST}.`))) return guess(projectRunner ?? 'unknown', projectRunner ? 'medium' : 'low');
  const named = RUNNERS.filter((id) => seen.includes(id) && id !== 'kotest');
  if (named.length > 0) return guess(named[0]!, 'medium');
  return guess(projectRunner ?? (declared.includes('kotest') ? 'kotest' : 'unknown'), 'low');
}
