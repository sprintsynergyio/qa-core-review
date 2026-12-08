// Postman vocabulary (SPEC.md Section 9.4). Every name here is data, and the adapter test checks
// that each one appears in a golden fixture. The scripts of a collection are JavaScript run in the
// Postman sandbox, so chai words and matcher kinds come from the JS adapter's tables; what is here
// is what only Postman has.
import type { NAssertion } from '../../model/types.js';

/**
 * `info.schema` of a collection holds this text: `https://schema.getpostman.com/json/collection/v2.1.0/collection.json`
 * (v2.0.0 and v2.1.0 are read the same way). A v1 collection (`requests`, `order`) has no schema and is not read.
 */
export const COLLECTION_SCHEMA = 'getpostman.com/json/collection';
/** The Postman API returns a collection wrapped in an object under this key. */
export const API_WRAPPER = 'collection';

/** `event[].listen` values: the script that runs after the response, and the one that runs before the request. */
export const LISTEN = { test: 'test', prerequest: 'prerequest' } as const;

/** The root object of the sandbox API. */
export const PM = 'pm';
/** `pm.test(name, fn)` declares a check. `pm.test.skip(name, fn)` declares one that does not run. */
export const TEST_MEMBER = 'test';
export const SKIP_MEMBER = 'skip';
/** `pm.expect(value)` starts a chai chain. */
export const EXPECT_MEMBER = 'expect';
/** `pm.expect.fail(message)` fails the check. */
export const FAIL_MEMBER = 'fail';
/** `pm.response.to...`: the response assertion chain. `pm.response.not...` too. */
export const RESPONSE = 'response';
export const RESPONSE_STARTS = ['to', 'not'] as const;

/**
 * The checks of the response assertion chain (`pm.response.to.have.status(200)`, `pm.response.to.be.ok`),
 * with their kind. `call` is true for the ones that take an argument and do nothing until called.
 * For the status classes, `codes` is the lowest code of the class, so a rule can tell a client
 * error check from a success check. `operands` says whether the argument is the expected value.
 */
export interface ResponseCheck { kind: NAssertion['kind']; call: boolean; codes?: number[]; operands?: boolean }
export const RESPONSE_CHECKS: Readonly<Record<string, ResponseCheck>> = {
  status: { kind: 'status', call: true, operands: true },
  header: { kind: 'contains', call: true, operands: true },
  body: { kind: 'contains', call: true, operands: true },
  jsonBody: { kind: 'contains', call: true, operands: true },
  jsonSchema: { kind: 'type', call: true },
  ok: { kind: 'status', call: false, codes: [200] },
  accepted: { kind: 'status', call: false, codes: [202] },
  badRequest: { kind: 'status', call: false, codes: [400] },
  unauthorized: { kind: 'status', call: false, codes: [401] },
  forbidden: { kind: 'status', call: false, codes: [403] },
  notFound: { kind: 'status', call: false, codes: [404] },
  rateLimited: { kind: 'status', call: false, codes: [429] },
  info: { kind: 'status', call: false, codes: [100] },
  success: { kind: 'status', call: false, codes: [200] },
  redirection: { kind: 'status', call: false, codes: [300] },
  clientError: { kind: 'status', call: false, codes: [400] },
  serverError: { kind: 'status', call: false, codes: [500] },
  error: { kind: 'status', call: false, codes: [400] },
  json: { kind: 'type', call: false },
  withBody: { kind: 'other', call: false },
};
/** The word that turns a response check around: `pm.response.to.not.be.error`. Other words in the chain only join it. */
export const RESPONSE_NEGATION = 'not';

/** Values that are the status code of the response, so a chai check on them is a status check. */
export const STATUS_VALUES = ['pm.response.code', 'responseCode.code'] as const;

/** The old sandbox: `tests["name"] = <expression>` is a check of that expression. */
export const LEGACY_TESTS = 'tests';
/** Comparison operators in a legacy check: `tests["fast"] = responseTime < 500`. */
export const LEGACY_OPERATORS: Readonly<Record<string, { kind: NAssertion['kind']; negated?: true; operator?: '<' | '>' | '<=' | '>=' }>> = {
  '===': { kind: 'equality' }, '==': { kind: 'equality' }, '!==': { kind: 'equality', negated: true }, '!=': { kind: 'equality', negated: true },
  '<': { kind: 'comparison', operator: '<' }, '>': { kind: 'comparison', operator: '>' }, '<=': { kind: 'comparison', operator: '<=' }, '>=': { kind: 'comparison', operator: '>=' },
};

/** Calls that stop the request from being sent. In a pre-request script they skip it. */
export const SKIP_REQUEST_CALLS = ['pm.execution.skipRequest'] as const;

/** A fixed sleep: `setTimeout(() => {}, 3000)` keeps the sandbox busy for that long. */
export const TIMER_FUNCTIONS = ['setTimeout'] as const;
/** A busy loop on the clock: `while (Date.now() - start < 3000) {}` is a sleep too. */
export const CLOCK_READS = ['Date.now', 'new Date', 'getTime'] as const;

/**
 * Functions of the sandbox. A `pm.test` whose function calls none but these and has no check in
 * it always passes. A call by a bare name that is neither one of these nor a function of the
 * collection may be a helper loaded with `eval`, so it counts as a check.
 */
export const SANDBOX_FUNCTIONS = [
  'require', 'eval', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'parseInt', 'parseFloat', 'Number', 'String', 'Boolean',
  'Array', 'Object', 'Date', 'encodeURIComponent', 'decodeURIComponent', 'atob', 'btoa', 'isNaN',
] as const;
