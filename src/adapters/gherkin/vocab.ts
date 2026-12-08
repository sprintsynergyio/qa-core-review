// Gherkin: the words the line parser and the step matcher know, as data (SPEC.md Section 9.4).
import type { LanguageId, Modifier } from '../../model/types.js';

/** Header keywords of English Gherkin, each with what it starts. A header ends with a colon. */
export const HEADERS: Readonly<Record<string, 'feature' | 'rule' | 'background' | 'scenario' | 'outline' | 'examples'>> = {
  Feature: 'feature',
  'Business Need': 'feature',
  Ability: 'feature',
  Rule: 'rule',
  Background: 'background',
  Scenario: 'scenario',
  Example: 'scenario',
  'Scenario Outline': 'outline',
  'Scenario Template': 'outline',
  Examples: 'examples',
  Scenarios: 'examples',
};

/** Step keywords. And, But and `*` take the type of the step before them. */
export const STEP_KEYWORDS: Readonly<Record<string, 'given' | 'when' | 'then' | null>> = {
  Given: 'given',
  When: 'when',
  Then: 'then',
  And: null,
  But: null,
  '*': null,
};

/** The one dialect the parser reads. A file with another `# language:` is not parsed (QCR-X001). */
export const LANGUAGE_COMMENT = /^#\s*language\s*:\s*(\S+)\s*$/;
export const SUPPORTED_DIALECTS = ['en'] as const;

/** Doc string fences. */
export const DOC_STRING_FENCES = ['"""', '```'] as const;

/** Tags that switch a scenario off or make it run alone. Case does not matter. */
export const TAG_MODIFIERS: Readonly<Record<string, Modifier>> = {
  '@skip': 'skip',
  '@ignore': 'skip',
  '@wip': 'skip',
  '@fixme': 'fixme',
  '@fail': 'fail',
  '@only': 'only',
  '@focus': 'only',
};

/**
 * Cucumber expression parameter types and the text each matches. Java's numeric types are
 * included. A custom type (`{color}`) is defined in code the adapter does not read, so it
 * matches any text.
 */
export const PARAMETER_TYPES: Readonly<Record<string, string>> = {
  int: String.raw`-?\d+`,
  byte: String.raw`-?\d+`,
  short: String.raw`-?\d+`,
  long: String.raw`-?\d+`,
  biginteger: String.raw`-?\d+`,
  float: String.raw`[-+]?\d*[.,]?\d+(?:[eE][-+]?\d+)?`,
  double: String.raw`[-+]?\d*[.,]?\d+(?:[eE][-+]?\d+)?`,
  bigdecimal: String.raw`[-+]?\d*[.,]?\d+(?:[eE][-+]?\d+)?`,
  word: String.raw`[^\s]+`,
  string: String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`,
  '': '.*',
};
export const CUSTOM_PARAMETER = '.+';

/** Types of the Python `parse` format (`{count:d}`). Any other type, or none, matches any text. */
export const PARSE_TYPES: Readonly<Record<string, string>> = {
  d: String.raw`[-+]?\d+`,
  n: String.raw`[-+]?[\d,]+`,
  f: String.raw`[-+]?\d*\.\d+`,
  F: String.raw`[-+]?\d*\.\d+`,
  e: String.raw`[-+]?\d*\.?\d+[eE][-+]?\d+`,
  g: String.raw`[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?`,
  w: String.raw`\w+`,
  W: String.raw`\W+`,
  S: String.raw`\S+`,
};
export const PARSE_ANY = '.+?';

/**
 * How each language's runner anchors a regular expression step: Cucumber.js and Cucumber-Ruby
 * search the step text, behave and pytest-bdd match from its start, Cucumber-JVM and Reqnroll
 * match all of it.
 */
export const REGEX_ANCHORS: Readonly<Partial<Record<LanguageId, 'none' | 'start' | 'both'>>> = {
  javascript: 'none',
  typescript: 'none',
  ruby: 'none',
  python: 'start',
  java: 'both',
  csharp: 'both',
};
