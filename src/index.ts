// Public API of qa-core-review.
export { VERSION } from './version.js';

// The normalized test model (SPEC.md Section 8.1).
export {
  ASSERTION_KINDS, CAPABILITIES, FRAMEWORK_IDS, LANGUAGE_IDS, MODIFIERS, PARSE_STATUSES, SELECTOR_STRATEGIES,
} from './model/types.js';
export type {
  AssertionKind, Capability, FrameworkId, LanguageId, Modifier, ParseStatus, SelectorStrategy, Span, Tier,
  NAssertion, NDataOp, NExpr, NFile, NHook, NImport, NMock, NResource, NSelector, NStep, NSuite, NSuppression,
  NTest, NTryBlock, NWait,
} from './model/types.js';
export { bodyHash, testId } from './model/hash.js';
export { createHelperIndex } from './model/helpers-index.js';
export { selectorStrategy } from './model/selectors.js';
export { clipText, emptyTest, parseSuppression } from './model/build.js';

// The adapter interface and registry (SPEC.md Section 7.3).
export { AdapterRegistry, adapterProblems, builtinAdapters, builtinProfiles, createRegistry } from './adapters/index.js';
export { GENERIC_RULES, genericAdapter } from './adapters/generic/adapter.js';
export { GENERIC_LANGUAGES, GENERIC_SYNTAX, languageHintFor } from './adapters/generic/languages.js';
export { jsAdapter, jsGrammarFor } from './adapters/js/adapter.js';
export { VOCAB_SURFACE as JS_VOCAB_SURFACE } from './adapters/js/vocab.js';
export { javaAdapter } from './adapters/java/adapter.js';
export { JAVA_VOCAB_SURFACE } from './adapters/java/vocab.js';
export { pythonAdapter } from './adapters/python/adapter.js';
export { robotAdapter } from './adapters/robot/adapter.js';
export { dotnetAdapter } from './adapters/dotnet/adapter.js';
export { kotlinAdapter } from './adapters/kotlin/adapter.js';
export { goAdapter } from './adapters/go/adapter.js';
export { postmanAdapter } from './adapters/postman/adapter.js';
export { rubyAdapter } from './adapters/ruby/adapter.js';
export { gherkinAdapter } from './adapters/gherkin/adapter.js';
export { phpAdapter } from './adapters/php/adapter.js';
export { perfAdapter } from './adapters/perf/adapter.js';
export { PYTHON_VOCAB_SURFACE } from './adapters/python/vocab.js';
export type {
  AdapterContext, AdapterProfile, DetectedProject, FrameworkDescriptor, FrameworkGuess, HelperDef, HelperIndex, LanguageAdapter,
  ParsedFile, ProjectMarker, ProjectProbe, SourceFile, StepDefinition, SyntaxTree, TreeSitterService,
} from './adapters/types.js';

// Project detection and file discovery (SPEC.md Section 7.4).
export { detectFromMarkers } from './detect/markers.js';
export type { MarkerRules } from './detect/markers.js';
export { createProbe } from './detect/probe.js';
export { ROOT_DIR, applyOverrides, detectProjects, nearestOverride, nearestProject } from './detect/projects.js';
export { buildDetectReport, formatDetectPretty } from './detect/report.js';
export type { DetectReport } from './detect/report.js';
export { MAX_SOURCE_BYTES, discover, listFiles, readSourceFile } from './discover/files.js';
export { DiffError, changedLines, parseUnifiedDiff, touches } from './discover/diff.js';
export type { ChangedLines } from './discover/diff.js';
export type { DiscoverOptions, DiscoveredFile, Discovery, FileList, PathSelection } from './discover/files.js';

// Parsing (SPEC.md Section 7.2).
export { ERROR_RATIO_LIMIT, createTreeSitterService, errorRatio } from './parse/treesitter.js';
export type { GrammarInfo, GrammarManifest, ParseResult, SyntaxNode, SyntaxQuery, TreeSitterOptions } from './parse/treesitter.js';
export { JAVA_LEXICAL, JS_LEXICAL, PYTHON_LEXICAL, lexicalSyntaxFor, scanLines, segments } from './parse/lexical.js';
export type { LexicalSyntax, ScannedLine, Segment, StringDelimiter } from './parse/lexical.js';
export { LineIndex, spanOfNode, toLf } from './parse/positions.js';
export { ASSET_DIRS, assetPath, readAsset, readAssetText, readParserRuntime } from './assets.js';

// Rules, findings and the report (SPEC.md Sections 7.3 and 8.2).
export type {
  Confidence, Decision, FileResult, Finding, FindingDraft, Location, Report, Rule, RuleContext, Severity,
  SkippedRule, Source, TestResult, Verdict,
} from './rules/types.js';
export { missingCapabilities, selectRules, skipReason } from './engine/capabilities.js';
export type { RuleSelection } from './engine/capabilities.js';
export { runReview } from './engine/run.js';
export type { ReviewOptions, ReviewResult } from './engine/run.js';
export { fingerprint } from './engine/fingerprint.js';
export { BASELINE_VERSION, DEFAULT_BASELINE, BaselineError, applyBaseline, entriesFrom, findBaseline, readBaseline, writeBaseline } from './baseline.js';
export type { BaselineEntry, BaselineFile, LoadedBaseline } from './baseline.js';
export { countsTowardVerdict, failsAt, verdictOf } from './engine/verdict.js';
export { builtinRules, docsUrlFor } from './rules/index.js';
export { FIX_TEXT, examplesFor, fixFor, termFor } from './rules/fix-text.js';
export { classifySelector, isGeneratedName } from './rules/selectors.js';
export type { Brittle, BrittleReason } from './rules/selectors.js';
export { LANGUAGE_NAMES, formatPretty, formatSummary, languageName, useColor } from './report/pretty.js';
export type { PrettyOptions } from './report/pretty.js';
// The report files (SPEC.md Sections 11.5 to 11.7).
export { SARIF_SCHEMA_URL, formatSarif } from './report/sarif.js';
export { MARKDOWN_LIMIT, MARKDOWN_MARKER, formatMarkdown, markdownCode, markdownText } from './report/markdown.js';
export type { MarkdownOptions } from './report/markdown.js';
export { formatJunit, xmlAttribute, xmlText } from './report/junit.js';

// Config (SPEC.md Section 12).
export { CONFIG_FILE_NAMES, ConfigError, findConfigFile, loadConfig, resolveConfig } from './config/load.js';
export type { LoadConfigOptions, LoadedConfig } from './config/load.js';
export { DEFAULT_EXCLUDE, defaultConfigFile } from './config/defaults.js';
export { SUPPORTED_KEYWORDS, validateSchema } from './config/validate.js';
export type { SchemaProblem } from './config/validate.js';
export { parseYaml } from './config/yaml.js';
export type {
  ConfigSuppression, FailOn, GenericEntry, GenericPatterns, LlmMode, OutputFormat, ProjectOverride, ResolvedConfig, RuleSetting,
} from './config/types.js';

// Glob matching (SPEC.md Section 7.6).
export { createGlobMatcher, globToRegExp, matchGlob, toPosixPath } from './util/glob.js';

// The local review page: its session and its server (SPEC.md Sections 8.4 and 13).
export {
  DECISIONS, MAX_COMMENT_LENGTH, fileItemId, loadSession, newSession, outcomeOf, restoreSession, reviewItems, saveSession,
  updateFinding, updateGeneral, updateTest,
} from './ui/session.js';
export type { Outcome, ReviewItem, ReviewSession } from './ui/session.js';
export { IDLE_MS, MAX_BODY_BYTES, TOKEN_HEADER, startUiServer } from './ui/server.js';
export type { FinishResult, UiServer, UiServerOptions } from './ui/server.js';
export { DEFAULT_COMMAND, FEEDBACK_FILE, feedbackPrompt, rulesSession, saveFeedback } from './ui/feedback.js';
export type { FeedbackOptions } from './ui/feedback.js';

// LLM deep review (SPEC.md Section 16).
export { addTooLongFindings, DEFAULT_MODELS, dropNoAdapterFindings, LLM_MODES, planLlmReview, PROMPT_FILE, runLlmReview, skipNotices, subjectPath } from './llm/index.js';
export type { LlmPlan, LlmPlanOptions, LlmRunOptions, LlmSkip } from './llm/index.js';
export { applyReply, parseReply, unavailable } from './llm/parse.js';
export type { Applied, ApplyOptions, Disagreement, LineRanges, LlmReply } from './llm/parse.js';
export { anthropic, endpointOf, openai, PROVIDERS } from './llm/providers.js';
export type { ChatTurn, Provider, ProviderCall } from './llm/providers.js';
export { llmRules } from './llm/rules.js';
export type { LlmRule } from './llm/rules.js';
export { normalizedSummary, numbered, promptDocument, RETRY_PROMPT, summaryLine, SYSTEM_PROMPT, userMessage } from './llm/prompt.js';
export type { PromptFile } from './llm/prompt.js';
export { grammarFor, redactFile, redactText, REDACTED, SECRET_NAME } from './llm/redact.js';
export type { Redaction } from './llm/redact.js';
export { refreshReport, sortFindings, summarize } from './engine/summary.js';
