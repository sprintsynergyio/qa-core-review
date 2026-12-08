// The language adapter interface (SPEC.md Section 7.3).
//
// An adapter owns everything that is specific to one language: how to find its projects and
// test files, how to parse them, and how to turn a parsed file into the normalized model.
import type { ResolvedConfig } from '../config/types.js';
import type { Capability, FrameworkId, LanguageId, NAssertion, NFile, NHook, ParseStatus, Span, Tier } from '../model/types.js';
import type { SyntaxTree, TreeSitterService } from '../parse/treesitter.js';
import type { Rule } from '../rules/types.js';

export type { Capability, Tier } from '../model/types.js';
export type { SyntaxTree, TreeSitterService } from '../parse/treesitter.js';

/**
 * How a framework shows up in a project. `file` is a manifest or config file name, or a glob
 * (`package.json`, `pom.xml`, `playwright.config.*`). With `contains`, the file must mention
 * that dependency name. With `runs`, a script of the file must run that command (`node --test`
 * in the `scripts` of a package.json). Without either, the file being there is the marker.
 */
export interface ProjectMarker {
  file: string;
  contains?: string;
  runs?: string;
}

export interface FrameworkDescriptor {
  /** 'playwright', 'pytest', 'junit5', and so on. */
  id: FrameworkId;
  /** pytest is a runner. selenium is a library. */
  role: 'runner' | 'library';
  displayName: string;
  projectMarkers: ProjectMarker[];
  /** Import or annotation patterns that prove the framework is used in a file. */
  fileMarkers: string[];
}

/** A read-only view of one folder. Detection only reads files. It never runs code. */
export interface ProjectProbe {
  /** Root-relative, with '/' separators. */
  dir: string;
  hasFile(name: string): boolean;
  readText(name: string, maxBytes?: number): string | null;
  list(globPattern: string, limit: number): string[];
}

export interface DetectedProject {
  dir: string;
  adapterId: string;
  languages: LanguageId[];
  /** Runners and libraries found in manifests. */
  frameworks: FrameworkId[];
  /** For example 'pom.xml: org.junit.jupiter'. */
  evidence: string[];
  /**
   * Set by a detector when only a secondary file was found (a lone `tsconfig.json` or
   * `conftest.py`). Detection drops a weak project when the same adapter has a project above
   * it, so the folder does not hide the frameworks of the real manifest. Never in the output.
   */
  weak?: boolean;
}

export interface SourceFile {
  /** Root-relative, with '/' separators. */
  path: string;
  absPath: string;
  /** LF-normalized, so positions are the same on every OS. */
  text: string;
  language: LanguageId;
  project: DetectedProject | null;
}

/** A function or method that contains an assertion, found by an adapter in any project file. */
export interface HelperDef {
  name: string;
  /** The class that owns the method, when there is one. */
  owner: string | null;
  file: string;
  span: Span;
  /**
   * Set on an entry that stands for a base class and not for a helper. Its `name` is `extends <Class>`, which no call can have.
   * It holds what a class that extends `owner` inherits: the hooks of the base class, and the class that one extends in turn.
   */
  inherited?: { hooks: Array<Pick<NHook, 'kind' | 'scope' | 'releases' | 'data'>>; superclass: string | null };
}

/** Assertion helpers from every file of a project (SPEC.md Section 8.1). Built from Milestone 6. */
export interface HelperIndex {
  has(name: string): boolean;
  get(name: string): HelperDef[];
}

/**
 * A Cucumber step definition (SPEC.md Section 9.4, gherkin), read by the adapter of the language
 * it is written in. The Gherkin adapter matches feature steps against these, with no parser.
 */
export interface StepDefinition {
  /** The pattern as written, without the quotes or the slashes around it. */
  pattern: string;
  /**
   * How the runner reads the pattern: a Cucumber expression, a regular expression, the format of
   * the Python `parse` library (behave and pytest-bdd), or a plain text that must equal the step. 'unknown' is a pattern
   * the adapter cannot read, such as one held in a constant: it might match any step.
   */
  kind: 'cucumber-expression' | 'regex' | 'parse' | 'exact' | 'unknown';
  /** Flags of a regular expression literal, such as 'i'. */
  flags: string;
  /** The step keyword the definition is limited to, or null when it matches a step of any keyword. */
  keyword: 'given' | 'when' | 'then' | null;
  language: LanguageId;
  file: string;
  span: Span;
  /** What the body checks, helpers of its project included. Spans are in `file`. */
  assertions: NAssertion[];
  /** The body says the step is not written yet: `return 'pending'`, `throw new PendingException()`. */
  pending: boolean;
}

export interface AdapterContext {
  config: ResolvedConfig;
  helperIndex: HelperIndex;
  parser: TreeSitterService;
  /** For an adapter with `linksSteps`: the step definitions of the file's project. Missing when none were looked for. */
  stepDefinitions?: readonly StepDefinition[];
}

/** The result of `parse`: a syntax tree, or lexical tokens from the fallback scanner. */
export interface ParsedFile {
  file: SourceFile;
  tree: SyntaxTree | null;
  /** Tokens from the lexical scanner, when the tree is missing or too broken to use. */
  tokens: readonly unknown[] | null;
  parseStatus: ParseStatus;
}

export interface FrameworkGuess {
  runner: FrameworkId;
  libraries: FrameworkId[];
  confidence: 'high' | 'medium' | 'low';
}

/**
 * The part of an adapter that finds projects and test files. It needs no parser, so detection
 * and discovery work for a language before (and without) the rest of its adapter.
 */
export interface AdapterProfile {
  /** 'js', 'python', 'java', 'generic', and so on. */
  id: string;
  tier: Tier;
  languages: LanguageId[];
  /** Lower case, with the dot: ['.py']. */
  extensions: string[];
  frameworks: FrameworkDescriptor[];
  /** Globs for test files. */
  defaultInclude: string[];
  defaultExclude: string[];
  /** The language of a file this adapter claims, from its name. */
  languageOf(filePath: string): LanguageId;
  detectProject(probe: ProjectProbe): DetectedProject | null;
  /**
   * Set by an adapter that shares its extensions with another one (k6 scripts are .js files). Discovery asks it first, with the
   * start of each file its include globs match, and gives the file to the next adapter when it answers false.
   */
  claimsFile?(filePath: string, head: string): boolean;
  /**
   * A check of the content, for an adapter whose globs also match files that are not its tests:
   * a file that fails it is not counted by `detect`, and the review passes over it (see `classifyFile`).
   */
  acceptsFile?(file: Pick<SourceFile, 'path' | 'text'>): boolean;
}

export interface LanguageAdapter extends AdapterProfile {
  /** Grammar ids from grammars/manifest.json. */
  grammars: string[];
  /** For suppression comments and fixture markers. */
  commentSyntax: { line: string[]; block?: [string, string][] };
  /** What `normalize` fills in reliably. Leave a capability out when in doubt. */
  capabilities: Capability[];

  classifyFile(file: SourceFile): 'test' | 'support' | 'ignore';
  detectFrameworks(file: SourceFile, tree: SyntaxTree | null): FrameworkGuess;
  parse(file: SourceFile, ctx: AdapterContext): Promise<ParsedFile>;
  normalize(parsed: ParsedFile, ctx: AdapterContext): NFile;
  /** For the helper index. */
  collectHelpers?(parsed: ParsedFile): HelperDef[];
  /**
   * For the helper index: root-relative paths of local files this file loads and that may hold
   * assertion helpers, such as a page object it imports. Several guesses per import are fine
   * (`./pages/cart.ts`, `./pages/cart/index.ts`); the engine keeps the ones that exist.
   */
  supportFiles?(parsed: ParsedFile): string[];
  /**
   * Set when the model of this adapter is too thin for most rules: only the rules with these ids
   * run on its files, and the others are reported as skipped. Without it, capabilities decide.
   */
  onlyRules?: readonly string[];
  /** Framework-specific rules owned by this adapter. */
  rules?: Rule[];
  /** Set on an adapter whose tests are made of steps defined in other files (Gherkin): the engine gives it `ctx.stepDefinitions`. */
  linksSteps?: boolean;
  /**
   * A quick look at a file, by its root-relative path and text: true when it may define Cucumber steps, or hold the hooks,
   * world and page objects they use.
   */
  mayHoldSteps?(text: string, path: string): boolean;
  /** The Cucumber step definitions of a file, with what each one checks. `ctx.helperIndex` is that of the file's project. */
  stepDefinitions?(parsed: ParsedFile, ctx: AdapterContext): StepDefinition[];
}
