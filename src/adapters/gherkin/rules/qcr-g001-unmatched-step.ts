// QCR-G001 unmatched-step (SPEC.md Section 10.1): a Gherkin step that no step definition of the
// project matches. Cucumber stops the scenario there and reports the step as undefined, so the
// scenario never checks what it says.
import { fixFor } from '../../../rules/fix-text.js';
import type { FindingDraft, Rule } from '../../../rules/types.js';
import { isNotRun } from '../../../rules/util.js';

export const unmatchedStep: Rule = {
  id: 'QCR-G001',
  name: 'unmatched-step',
  defaultSeverity: 'warn',
  scope: 'framework',
  appliesTo: { languages: ['gherkin'] },
  requires: ['linked-steps'],
  description: 'A Gherkin step with no matching step definition in the project.',
  check({ file }) {
    const drafts: FindingDraft[] = [];
    const reported = new Set<string>();
    // A scenario that is switched off is not run, so its steps are not looked up. A background step is reported once, for the first scenario.
    for (const test of file.tests.filter((candidate) => !isNotRun(file, candidate))) {
      for (const step of test.steps.filter((candidate) => candidate.matches === 0)) {
        const at = `${step.span.startLine}:${step.span.startColumn}`;
        if (reported.has(at)) continue;
        reported.add(at);
        const own = step.span.startLine >= test.span.startLine && step.span.startLine <= test.span.endLine;
        drafts.push({
          message: 'No step definition in the project matches this step, so Cucumber stops the scenario here.',
          evidence: step.text, span: step.span, testId: own ? test.id : null, ...fixFor('QCR-G001', file.language),
        });
      }
    }
    return drafts;
  },
};
