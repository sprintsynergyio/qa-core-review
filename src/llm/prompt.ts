// The LLM prompt (SPEC.md Section 16.3). One system prompt, and one user message per file,
// built from the normalized model and the numbered source, so the same builder serves every
// adapter and every language. `claude-code` mode writes the same content as one document.
import { languageName } from '../model/languages.js';
import type { NFile, NTest } from '../model/types.js';
import type { Finding } from '../rules/types.js';

export const SYSTEM_PROMPT = `You are a senior QA engineer reviewing automated tests before merge. The tests can be in any programming language and any test framework. Your job is to find tests that would stay green when the feature they claim to test is broken, and important cases that are missing. Judge each test by the idioms of its own language and framework. You only review; you never rewrite whole files.
Rules:
- Report only problems you can point to with a line number in the given file.
- Do not repeat the static findings listed below. Add new ones, or say you disagree with one.
- Prefer a few high-confidence findings over many weak ones. At most 10 per file.
- For missing cases, name the exact scenario (input and expected result), not a category.
- Write each fix as code or advice in the file's own language and framework.
- If the normalized summary says "not available", first identify the tests in the file and return them in "tests".
- Reply with JSON only, matching the schema. No text outside the JSON.`;

/** Sent once more when a reply is not valid JSON for the schema. */
export const RETRY_PROMPT = 'Your last reply was not valid JSON for the schema. Reply with JSON only.';

/** What one file brings to the prompt. `source` and `subject.source` are already redacted. */
export interface PromptFile {
  file: NFile;
  source: string;
  /** The static findings of the file that are not suppressed. */
  findings: readonly Finding[];
  subject: { path: string; source: string } | null;
}

const MAX_MOCKS_NAMED = 5;
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** One test, as the facts the adapter read from it. A fact the adapter did not read is said to be not read, never guessed. */
export function summaryLine(test: NTest, capabilities: readonly string[]): string {
  const has = (capability: string): boolean => capabilities.includes(capability);
  const kinds = [...new Set(test.assertions.map((assertion) => assertion.kind))];
  const sleeps = test.waits.filter((wait) => wait.kind === 'fixed-sleep');
  const mocks = [...new Set(test.mocks.map((mock) => mock.target))];
  const parts = [
    has('assertions') ? `${count(test.assertions.length, 'assertion', 'assertions')}${kinds.length > 0 ? ` (${kinds.join(', ')})` : ''}` : 'assertions: not read',
    has('waits') ? `${count(sleeps.length, 'fixed wait', 'fixed waits')}${sleeps.length > 0 ? ` (${sleeps.map((wait) => (wait.ms === null ? 'unknown length' : `${wait.ms} ms`)).join(', ')})` : ''}` : 'fixed waits: not read',
    has('mocks') ? `mocks: ${mocks.length === 0 ? 'none' : `${mocks.slice(0, MAX_MOCKS_NAMED).join(', ')}${mocks.length > MAX_MOCKS_NAMED ? ` and ${mocks.length - MAX_MOCKS_NAMED} more` : ''}`}` : 'mocks: not read',
    has('modifiers') ? `skip: ${test.skip === null ? 'no' : test.skip.unconditional ? 'yes' : 'on a condition'}${test.modifiers.includes('only') ? ', focused: yes' : ''}` : 'skip: not read',
  ];
  return `L${test.span.startLine}-L${test.span.endLine} ${test.kind} '${test.fullTitle}': ${parts.join(', ')}`;
}

/** One line per test, or "not available" when the file has no test the tool could read. */
export function normalizedSummary(file: NFile): string {
  return file.tests.length === 0 ? 'not available' : file.tests.map((test) => summaryLine(test, file.capabilities)).join('\n');
}

export const numbered = (source: string): string => source.replace(/\n$/, '').split('\n').map((line, index) => `${index + 1}: ${line}`).join('\n');

const STATIC_REVIEW: Readonly<Record<NFile['parseStatus'], string>> = {
  ok: 'full', partial: 'partial (lexical fallback)', failed: 'none (no static adapter)', 'llm-only': 'none (no static adapter)',
};

/** The head of the user message: everything but the source and the schema. */
function head({ file, findings }: PromptFile): string[] {
  const language = file.language === 'generic' ? (file.languageHint === null ? 'unknown' : languageName(file.languageHint)) : languageName(file.language);
  return [
    `Language: ${language}`,
    `Framework: ${file.runner} (libraries: ${file.libraries.length > 0 ? file.libraries.join(', ') : 'none'})`,
    `File: ${file.path}`,
    `Static review: ${STATIC_REVIEW[file.parseStatus]}`,
    'Normalized summary:',
    normalizedSummary(file),
    'Static findings already reported:',
    findings.length === 0 ? 'none' : findings.map((finding) => `${finding.ruleId} ${finding.location.startLine} ${finding.message}`).join('\n'),
  ];
}

/** The user message for one file, as Section 16.3 lays it out. */
export function userMessage(entry: PromptFile, schemaText: string): string {
  return [
    ...head(entry),
    ...(entry.subject ? [`Subject module: ${entry.subject.path}`, numbered(entry.subject.source)] : []),
    'Test file with line numbers:',
    numbered(entry.source),
    'JSON schema for your reply:',
    schemaText.trimEnd(),
  ].join('\n');
}

/**
 * A code block of the document. No line inside can close it: every line of source starts with its
 * number, and every other line starts with a label, a rule id or the span of a test.
 */
const fenced = (text: string): string => `\`\`\`text\n${text}\n\`\`\``;

/**
 * `claude-code` mode: the same prompt for every file, in one Markdown document that the
 * running Claude Code session reads. Nothing is sent anywhere by this tool.
 */
export function promptDocument(entries: readonly PromptFile[], schemaText: string, notes: readonly string[] = []): string {
  const lines = [
    '# Deep review of the test files',
    '',
    'Written by `qa-core-review --llm claude-code`. This file is a prompt for the Claude Code session that is running now. The tool sent nothing anywhere.',
    '',
    '## What to do',
    '',
    ...SYSTEM_PROMPT.replace('- Reply with JSON only, matching the schema. No text outside the JSON.', '').trimEnd().split('\n'),
    '',
    `Review ${count(entries.length, 'file', 'files')} below, one at a time. For each file, tell the user what you found as a short list: \`file:line\`, the severity (error, warn or info), what is wrong, and the fix. Then list the missing cases, and any static finding you disagree with and why. The schema at the end names the fields to cover for each file. Do not edit any file unless the user asks.`,
    ...(notes.length > 0 ? ['', ...notes.map((note) => `- ${note}`)] : []),
  ];
  if (entries.length === 0) lines.push('', 'No test file to review in this run.');
  for (const entry of entries) {
    lines.push('', `## ${entry.file.path}`, '', fenced(head(entry).join('\n')));
    if (entry.subject) lines.push('', `Subject module: \`${entry.subject.path}\``, '', fenced(numbered(entry.subject.source)));
    lines.push('', 'Test file with line numbers:', '', fenced(numbered(entry.source)));
  }
  lines.push('', '## Fields to cover for each file', '', '```json', schemaText.trimEnd(), '```', '');
  return lines.join('\n');
}
