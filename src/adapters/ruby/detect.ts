// Ruby: which projects and files the adapter claims, and which frameworks a file uses (SPEC.md
// Sections 7.4 and 9.4). The Gemfile and gemspec are read as text. Bundler is never run.
import { detectFromMarkers } from '../../detect/markers.js';
import type { FrameworkId } from '../../model/types.js';
import { lexicalSyntaxFor, scanLines } from '../../parse/lexical.js';
import type { AdapterProfile, FrameworkGuess, ProjectMarker, SourceFile } from '../types.js';
import { EXAMPLE_METHODS, FILE_MARKERS } from './vocab.js';

const MANIFESTS = ['Gemfile', '*.gemspec'];
const declares = (...names: string[]): ProjectMarker[] => names.flatMap((contains) => MANIFESTS.map((file) => ({ file, contains })));
const TEST_FILES = ['**/*_spec.rb', '**/spec/**/*.rb'];
/** A Cucumber gem: the tests of such a project are feature files, for the Gherkin adapter. */
const CUCUMBER = /(['"])cucumber(?:-rails)?\1/;

export const rubyProfile: AdapterProfile = {
  id: 'ruby',
  tier: 2,
  languages: ['ruby'],
  extensions: ['.rb'],
  frameworks: [
    { id: 'rspec', role: 'runner', displayName: 'RSpec', projectMarkers: [...declares('rspec', 'rspec-core', 'rspec-rails'), { file: '.rspec' }], fileMarkers: ['RSpec.describe'] },
    { id: 'capybara', role: 'library', displayName: 'Capybara', projectMarkers: declares('capybara'), fileMarkers: ['Capybara', 'feature', 'scenario', 'visit'] },
    { id: 'selenium', role: 'library', displayName: 'Selenium', projectMarkers: declares('selenium-webdriver'), fileMarkers: ['Selenium::WebDriver'] },
  ],
  defaultInclude: TEST_FILES,
  defaultExclude: [],
  languageOf: () => 'ruby',
  detectProject(probe) {
    const project = detectFromMarkers(probe, rubyProfile, { manifests: MANIFESTS, weakManifests: ['.rspec'] });
    // A Cucumber project with no RSpec file is a Gherkin project only.
    const manifests = MANIFESTS.flatMap((name) => (name.includes('*') ? probe.list(name, 20) : probe.hasFile(name) ? [name] : []));
    const cucumber = manifests.some((file) => CUCUMBER.test(probe.readText(file) ?? ''));
    return project && cucumber && TEST_FILES.every((glob) => probe.list(glob, 1).length === 0) ? null : project;
  },
};

const RUBY_LEXICAL = lexicalSyntaxFor({ line: ['#'] });

/** The code of a file without comments and string content, so a word in a title does not count. */
export const codeOf = (file: Pick<SourceFile, 'text'>): string[] => scanLines(file.text, RUBY_LEXICAL).map((line) => line.codeNoStrings);

const EXAMPLE_LINE = new RegExp(`^\\s*(?:${Object.keys(EXAMPLE_METHODS).join('|')})\\b(?!\\s*[=.?!])`);

/** True when the file defines an example: a line that starts with `it`, `scenario`, `fit` and the like. */
export const declaresExamples = (file: Pick<SourceFile, 'text'>): boolean => codeOf(file).some((line) => EXAMPLE_LINE.test(line));

/** RSpec runs every Ruby test file this adapter reads. Capybara and Selenium are seen in the code of the file. */
export function detectRubyFrameworks(file: SourceFile): FrameworkGuess {
  const code = codeOf(file).join('\n');
  const libraries = (Object.keys(FILE_MARKERS) as Array<keyof typeof FILE_MARKERS>).filter((id) => FILE_MARKERS[id].test(code)) as FrameworkId[];
  return { runner: 'rspec', libraries, confidence: 'high' };
}
