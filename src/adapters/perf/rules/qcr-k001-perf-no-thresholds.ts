// QCR-K001 perf-no-thresholds (SPEC.md Sections 9.4 and 10.1): a load script that cannot fail
// on speed or errors. k6 ends a run green whatever its checks say, unless a threshold fails, so a
// script with no threshold and no check on a response time measures load and decides nothing.
import { fixFor } from '../../../rules/fix-text.js';
import type { Rule } from '../../../rules/types.js';
import { atStart, isNotRun } from '../../../rules/util.js';
import { THRESHOLD_LIBRARY, TIMINGS } from '../vocab.js';

/** A threshold of any kind, or a check on a response time (the adapter names its metric in `matcher`). */
const PASS_FAIL_METRICS: readonly string[] = Object.values(TIMINGS);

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
    const decides = scenarios.some((test) => test.assertions.some((assertion) => assertion.library === THRESHOLD_LIBRARY || PASS_FAIL_METRICS.includes(assertion.matcher ?? '')));
    if (scenarios.length === 0 || decides) return [];
    const first = scenarios[0]!;
    return [{
      message: 'This load script has no thresholds and no check on response times, so the run passes however slow or broken the system is.',
      evidence: first.title, span: atStart(first.span), testId: first.id, ...fixFor('QCR-K001', file),
    }];
  },
};
