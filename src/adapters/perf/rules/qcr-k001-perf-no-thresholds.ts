// QCR-K001 perf-no-thresholds (SPEC.md Sections 9.4 and 10.1): a load script that cannot fail
// on speed or errors. k6 ends a run green whatever its checks say, unless a threshold fails, so a
// script with no threshold and no check on a response time measures load and decides nothing.
// In a JMeter plan, the same holds for a plan with no Duration Assertion and no AutoStop rule.
import { fixFor } from '../../../rules/fix-text.js';
import type { Rule } from '../../../rules/types.js';
import { atStart, isNotRun } from '../../../rules/util.js';
import { AUTOSTOP_LIBRARY, DURATION_CRITERION, ERROR_RATE_CRITERION, THRESHOLD_LIBRARY, TIMINGS } from '../vocab.js';

/** A k6 threshold or a JMeter AutoStop rule of any kind, or a check on a response time or an error rate (the adapter names it in `matcher`). */
const RUN_LEVEL: readonly string[] = [THRESHOLD_LIBRARY, AUTOSTOP_LIBRARY];
const PASS_FAIL_METRICS: readonly string[] = [...Object.values(TIMINGS), DURATION_CRITERION, ERROR_RATE_CRITERION];

export const perfNoThresholds: Rule = {
  id: 'QCR-K001',
  name: 'perf-no-thresholds',
  defaultSeverity: 'warn',
  scope: 'framework',
  appliesTo: { frameworks: ['k6', 'jmeter'] },
  requires: ['assertions'],
  description: 'A load script with no thresholds and no duration or error-rate check: the run passes however slow or broken the system is.',
  check({ file }) {
    const scenarios = file.tests.filter((test) => test.kind === 'load-scenario' && !isNotRun(file, test));
    const decides = scenarios.some((test) => test.assertions.some((assertion) => assertion.complete && (RUN_LEVEL.includes(assertion.library) || PASS_FAIL_METRICS.includes(assertion.matcher ?? ''))));
    if (scenarios.length === 0 || decides) return [];
    const first = scenarios[0]!;
    return [{
      message: file.language === 'jmeter'
        ? 'This test plan has no Duration Assertion and no error-rate or response-time limit, so nothing fails however slow the system is.'
        : 'This load script has no thresholds and no check on response times, so the run passes however slow or broken the system is.',
      evidence: first.title, span: atStart(first.span), testId: first.id, ...fixFor('QCR-K001', file),
    }];
  },
};
