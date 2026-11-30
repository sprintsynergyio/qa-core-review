// The reply of a model (SPEC.md Section 16.3): from text to a checked value, and from that
// value to findings, missing cases, disagreements and, for a file with no static rules, tests.
import { readAssetText } from '../assets.js';
import type { ResolvedConfig } from '../config/types.js';
import { validateSchema } from '../config/validate.js';
import { touches } from '../discover/diff.js';
import { fingerprint } from '../engine/fingerprint.js';
import { applySuppressions } from '../engine/suppress.js';
import { clipText, emptyTest } from '../model/build.js';
import { testId } from '../model/hash.js';
import type { NFile, NSuite, NTest, Span } from '../model/types.js';
import { docsUrlFor } from '../rules/index.js';
import type { Finding, Severity, TestResult } from '../rules/types.js';
import { LLM_FINDING, LLM_MISSING_CASE, LLM_UNAVAILABLE, llmRules } from './rules.js';

/** A reply that is valid for `schemas/llm-output.schema.json`. */
export interface LlmReply {
  tests?: Array<{ title: string; startLine: number; endLine: number }>;
  findings: Array<{ line: number; category: string; severity: Severity; message: string; fix: string }>;
  missingCases: Array<{ describe: string; scenario: string; expected: string }>;
  disagreements: Array<{ ruleId: string; line: number; reason: string }>;
}

export interface Disagreement {
  file: string;
  ruleId: string;
  line: number;
  reason: string;
}

let schema: object | undefined;

/** The JSON value in a reply. A model that wraps its JSON in a code fence or a sentence is still read. */
function jsonIn(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```[a-z]*\s*\n([\s\S]*?)\n```$/.exec(trimmed)?.[1];
  const braces = trimmed.slice(trimmed.indexOf('{'), trimmed.lastIndexOf('}') + 1);
  for (const candidate of [trimmed, fenced, braces]) {
    if (!candidate) continue;
    try {
      return JSON.parse(candidate);
    } catch {
      // Try the next way to find the JSON.
    }
  }
  return undefined;
}

/** Reads and checks a reply. `problem` says what is wrong with the first thing that is. */
export function parseReply(text: string): { reply: LlmReply } | { problem: string } {
  const value = jsonIn(text);
  if (value === undefined) return { problem: 'it is not JSON' };
  schema ??= JSON.parse(readAssetText('schemas/llm-output.schema.json')) as object;
  const [first] = validateSchema(value, schema);
  return first ? { problem: `${first.pointer === '' ? 'the reply' : first.pointer} ${first.message}` } : { reply: value as LlmReply };
}

/** The changed lines of one file in diff mode. */
export type LineRanges = Array<[number, number]> | 'all';

export interface ApplyOptions {
  config: ResolvedConfig;
  /** Diff mode: the changed lines of the file. Findings and tests outside them are left out. */
  changed?: LineRanges | undefined;
  /** False for a rule id that the config or the command line turned off. */
  enabled(ruleId: string): boolean;
}

export interface Applied {
  findings: Finding[];
  disagreements: Disagreement[];
  /** The tests the model found in a file that the tool could not read, as model entries and as report entries. */
  tests: TestResult[];
}

const metaOf = (ruleId: string): (typeof llmRules)[number] => llmRules.find((rule) => rule.id === ruleId)!;

/** A finding that is about the whole file, at line 1 or at `line`. */
function fileFinding(ruleId: string, file: string, parts: { message: string; evidence: string; fix: string; severity?: Severity; line?: number; occurrence?: number }): Finding {
  const meta = metaOf(ruleId);
  const line = parts.line ?? 1;
  return {
    id: fingerprint(ruleId, file, null, parts.evidence, parts.occurrence ?? 0), ruleId, ruleName: meta.name, severity: parts.severity ?? meta.defaultSeverity, source: 'llm',
    message: parts.message, evidence: clipText(parts.evidence), fix: parts.fix, location: { file, startLine: line, startColumn: 1, endLine: line, endColumn: 1 },
    testId: null, confidence: 'medium', suppressed: false, docsUrl: docsUrlFor(ruleId),
  };
}

/** QCR-L000: the LLM review of a file did not run, and why. It never changes a verdict or the exit code. */
export function unavailable(file: string, reason: string): Finding {
  return fileFinding(LLM_UNAVAILABLE, file, {
    message: `The LLM review of this file did not run: ${reason}.`, evidence: reason,
    fix: 'The static findings do not depend on it. Run the review again, or see docs/llm.md for what each reason means.',
  });
}

/** The tests a model names, in file order. One that is outside the file, upside down or inside an earlier one is dropped. */
function testsFrom(file: NFile, lines: readonly string[], named: NonNullable<LlmReply['tests']>): NTest[] {
  const tests: NTest[] = [];
  const seen = new Map<string, number>();
  let lastEnd = 0;
  for (const { title, startLine, endLine } of [...named].sort((a, b) => a.startLine - b.startLine || a.endLine - b.endLine)) {
    if (title.trim() === '' || startLine > endLine || endLine > lines.length || startLine <= lastEnd) continue;
    lastEnd = endLine;
    const occurrence = seen.get(title) ?? 0;
    seen.set(title, occurrence + 1);
    const span: Span = { startLine, startColumn: 1, endLine, endColumn: lines[endLine - 1]!.length + 1 };
    tests.push(emptyTest({ id: testId(file.path, title, occurrence), title, fullTitle: title, suitePath: [], span, bodySpan: span }));
  }
  return tests;
}

const suitesOf = (suites: readonly NSuite[]): NSuite[] => suites.flatMap((suite) => [suite, ...suitesOf(suite.suites)]);

/**
 * Turns a valid reply for one file into report entries. `source` is the text that was sent,
 * so the evidence of a finding never holds something that redaction took out. The model of a
 * file with no static rules gets the tests that the model found.
 */
export function applyReply(file: NFile, source: string, reply: LlmReply, staticFindings: readonly Finding[], options: ApplyOptions): Applied {
  const { config, changed } = options;
  const lines = source.replace(/\n$/, '').split('\n');
  const tests: TestResult[] = [];
  if (file.tests.length === 0 && (file.parseStatus === 'llm-only' || file.parseStatus === 'failed') && reply.tests) {
    const found = testsFrom(file, lines, reply.tests).filter((test) => changed === undefined || touches(changed, test.span.startLine, test.span.endLine));
    file.tests.push(...found);
    tests.push(...found.map((test): TestResult => ({
      id: test.id, title: test.title, fullTitle: test.fullTitle, location: { file: file.path, ...test.span }, bodyLocation: { file: file.path, ...test.bodySpan },
      modifiers: [], assertionCount: 0, verdict: 'pass', findingIds: [],
    })));
  }
  // The smallest test that holds the line.
  const testAt = (line: number): NTest | null => file.tests.filter((test) => test.span.startLine <= line && line <= test.span.endLine)
    .sort((a, b) => (a.span.endLine - a.span.startLine) - (b.span.endLine - b.span.startLine))[0] ?? null;
  const level = (ruleId: string, own: Severity): Severity => {
    const severity = config.rules[ruleId]?.severity ?? own;
    // The exit code must not depend on a model, so an LLM finding is at most a warning unless the config says otherwise.
    return severity === 'error' && !config.llm.allowErrors ? 'warn' : severity;
  };

  const findings: Finding[] = [];
  const seen = new Map<string, number>();
  const occurrenceOf = (...parts: string[]): number => {
    const key = parts.join('\0');
    seen.set(key, (seen.get(key) ?? 0) + 1);
    return seen.get(key)! - 1;
  };
  if (options.enabled(LLM_FINDING)) {
    for (const entry of reply.findings) {
      if (entry.line > lines.length) continue;
      const test = testAt(entry.line);
      if (changed !== undefined && !(test ? touches(changed, test.span.startLine, test.span.endLine) : touches(changed, entry.line, entry.line))) continue;
      const text = lines[entry.line - 1]!;
      const evidence = clipText(text.trim() === '' ? entry.message : text.trim());
      findings.push({
        id: fingerprint(LLM_FINDING, file.path, test?.fullTitle ?? null, evidence, occurrenceOf(LLM_FINDING, test?.fullTitle ?? '', evidence)),
        ruleId: LLM_FINDING, ruleName: `${metaOf(LLM_FINDING).name}/${entry.category}`, severity: level(LLM_FINDING, entry.severity), source: 'llm',
        message: entry.message, evidence, fix: entry.fix,
        location: { file: file.path, startLine: entry.line, startColumn: text.length - text.trimStart().length + 1, endLine: entry.line, endColumn: text.length + 1 },
        testId: test?.id ?? null, confidence: 'medium', suppressed: false, docsUrl: docsUrlFor(LLM_FINDING),
      });
    }
  }
  if (options.enabled(LLM_MISSING_CASE)) {
    const suites = suitesOf(file.suites);
    for (const missing of reply.missingCases) {
      const wanted = missing.describe.trim().toLowerCase();
      const suite = suites.find((candidate) => candidate.title.toLowerCase() === wanted);
      findings.push(fileFinding(LLM_MISSING_CASE, file.path, {
        message: `A case is not tested: ${missing.scenario}`, evidence: missing.scenario, fix: `Add a test for it. Expected result: ${missing.expected}`,
        severity: level(LLM_MISSING_CASE, metaOf(LLM_MISSING_CASE).defaultSeverity), line: suite?.span.startLine ?? 1, occurrence: occurrenceOf(LLM_MISSING_CASE, missing.scenario),
      }));
    }
  }
  applySuppressions(file, findings, config.suppressions);
  // A disagreement is kept only when the file has a static finding of that rule. It never removes one.
  const known = new Set(staticFindings.map((finding) => finding.ruleId));
  const disagreements = reply.disagreements.filter((entry) => known.has(entry.ruleId)).map((entry) => ({ file: file.path, ruleId: entry.ruleId, line: entry.line, reason: entry.reason }));
  return { findings, disagreements, tests };
}
