// The three rule ids of the LLM review (SPEC.md Sections 10 and 16.3). They are not checks
// that the engine runs: the findings come from the reply of a model. They are listed here so
// that `rules`, `explain`, --rules, --disable and the config know them like any other rule.
import type { Severity } from '../rules/types.js';

export interface LlmRule {
  id: string;
  name: string;
  defaultSeverity: Severity;
  description: string;
}

export const LLM_UNAVAILABLE = 'QCR-L000';
export const LLM_FINDING = 'QCR-L001';
export const LLM_MISSING_CASE = 'QCR-L002';

export const llmRules: readonly LlmRule[] = [
  { id: LLM_UNAVAILABLE, name: 'llm-unavailable', defaultSeverity: 'info', description: 'The LLM review of a file did not run or gave no usable reply. The static findings are not affected.' },
  { id: LLM_FINDING, name: 'llm-finding', defaultSeverity: 'warn', description: 'A problem that the LLM review found in a test. At most warn, unless llm.allowErrors is on.' },
  { id: LLM_MISSING_CASE, name: 'llm-missing-case', defaultSeverity: 'info', description: 'A case that the LLM review says is not tested, with its input and the expected result.' },
];
