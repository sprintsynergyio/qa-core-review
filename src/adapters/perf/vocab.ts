// Performance script vocabulary (SPEC.md Section 9.4, `perf`). k6 scripts are JavaScript or
// TypeScript read with the JS grammars; what makes them load tests is the k6 API below. Every
// entry is data, and the adapter test checks that each one appears in a golden fixture.
import type { FrameworkDescriptor } from '../types.js';

/** `k6` and every `k6/...` module (`k6/http`, `k6/browser`, `k6/x/...`): importing one makes a file a k6 script. */
export const K6_MODULE = /^k6(?:\/|$)/;
/** An import or require of a k6 module, found in the first part of a file before it is parsed. */
export const K6_IMPORT = /(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s+)(['"])k6(?:\/[\w./-]*)?\1/;
/** The k6 module whose named exports are `check`, `sleep`, `group` and `fail`. */
export const K6_CORE = 'k6';

/** The k6 runner, for project detection: a package.json that installs its types or runs it. */
export const K6_FRAMEWORK: FrameworkDescriptor = {
  id: 'k6',
  role: 'runner',
  displayName: 'k6',
  projectMarkers: [{ file: 'package.json', contains: '@types/k6' }, { file: 'package.json', contains: 'k6' }, { file: 'package.json', runs: 'k6 run' }, { file: 'package.json', runs: 'k6 cloud' }],
  fileMarkers: ["from 'k6'", "from 'k6/http'", "from 'k6/browser'"],
};

/** Folders where k6 scripts usually live. Files there, and JS test files, are opened to look for a k6 import. */
export const SCRIPT_FOLDERS = ['k6', 'load', 'loadtest', 'loadtests', 'load-test', 'load-tests', 'perf', 'performance', 'stress', 'soak', 'scenarios', 'scripts'] as const;
/** A file name that says k6 wherever it lives: `checkout.k6.js`. */
export const SCRIPT_SUFFIX = '.k6';

/** Functions of the `k6` module, by what they are. */
export const CHECK = 'check';
export const FAIL = 'fail';
/** Think time between iterations, in seconds. It is pacing, never a hard wait. */
export const SLEEP = 'sleep';
/** Its callback always runs, so what it checks is not conditional. */
export const GROUP = 'group';
/** jslib k6-utils has a `check` that waits for async predicates, when it is awaited. */
export const ASYNC_CHECK_MODULE = /^https:\/\/jslib\.k6\.io\/k6-utils\//;

/** Exported functions with a fixed role. Any other exported function can be a scenario (`exec`). */
export const LIFECYCLE: Readonly<Record<string, 'beforeAll' | 'afterAll' | null>> = { setup: 'beforeAll', teardown: 'afterAll', handleSummary: null };
/** The test of a script with no scenarios, or of a scenario with no `exec`. */
export const DEFAULT_FUNCTION = 'default';

/** Keys of the exported `options`. */
export const OPTIONS = 'options';
export const SCENARIOS = 'scenarios';
export const EXEC = 'exec';
export const THRESHOLDS = 'thresholds';
/** A threshold written as an object: `{ threshold: 'rate<0.01', abortOnFail: true }`. */
export const THRESHOLD_FIELD = 'threshold';
/** The tag that ties a threshold to one scenario: `http_req_duration{scenario:browse}`. */
export const SCENARIO_TAG = 'scenario';
/** The built-in rate of passed checks. A threshold on it checks nothing in a scenario with no `check`. */
export const CHECKS_METRIC = 'checks';

/** The assertion libraries of the model: a run-level threshold, and a check in the script. */
export const THRESHOLD_LIBRARY = 'k6-threshold';
export const CHECK_LIBRARY = 'k6-check';
/** Response timings and the metric each one feeds. A check on one is a duration check (QCR-K001). */
export const TIMINGS: Readonly<Record<string, string>> = {
  duration: 'http_req_duration', waiting: 'http_req_waiting', blocked: 'http_req_blocked', connecting: 'http_req_connecting',
  sending: 'http_req_sending', receiving: 'http_req_receiving', tls_handshaking: 'http_req_tls_handshaking',
};
/** The response field that holds the HTTP status. */
export const STATUS_FIELD = 'status';
/** The HTTP module. Every call of it gives a response object, and `batch` a list of them. */
export const HTTP_MODULE = 'k6/http';
export const HTTP_BATCH = 'batch';
/** Fields k6 sets on every response, even when the request fails: checking that they exist checks nothing. */
export const RESPONSE_FIELDS = ['status', 'timings', 'headers'] as const;

/** The k6 browser module (and its name while it was experimental). */
export const BROWSER_MODULES = ['k6/browser', 'k6/experimental/browser'] as const;
/** A call that opens a page, and the name a page usually has. */
export const PAGE_FACTORY = 'newPage';
export const PAGE_NAME = 'page';
/** A fixed sleep in a browser script: the page is not ready yet, so this is a hard wait. */
export const BROWSER_SLEEPS = ['waitForTimeout'] as const;
/** Waits for something on the page. */
export const BROWSER_WAITS = ['waitForSelector', 'waitForNavigation', 'waitForLoadState', 'waitForFunction', 'waitFor'] as const;
/** Calls on a page or a locator whose first argument is a selector. */
export const SELECTOR_CALLS = ['locator', '$', '$$', 'waitForSelector'] as const;
/** Page actions that take a selector first: `page.click('#buy')`. On a locator, the same names take no selector. */
export const PAGE_ACTIONS = ['click', 'fill', 'type', 'check', 'hover', 'textContent', 'isVisible'] as const;
/** Browser methods that return a promise. A check predicate that returns one unawaited always passes. */
export const ASYNC_METHODS = ['isVisible', 'isHidden', 'isChecked', 'isEnabled', 'textContent', 'innerText', 'inputValue', 'getAttribute', 'title'] as const;
