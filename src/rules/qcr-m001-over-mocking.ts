// QCR-M001 over-mocking (SPEC.md Section 10.12): the code under test is replaced by a mock, so
// the test checks the mock. Five cases: two are errors (the subject itself is mocked), two are
// warnings (the test may still check something real) and one is a hint: a test whose only check
// is a call on a mock. On the eval corpus that last case was right about half of the time, since
// a check of one exact call is a fair test of code whose job is to make that call.
import type { NAssertion, NFile, NMock } from '../model/types.js';
import { fixFor } from './fix-text.js';
import type { FindingDraft, Rule } from './types.js';

const REPLACES_CODE: ReadonlyArray<NMock['kind']> = ['module', 'class', 'object'];

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * True when the assertion checks what the mocked function returns: `expect(total()).toBe(42)` for a mock named
 * `total`, and `expect(sum).toBe(42)` after `const sum = total()`. A method of the code under test that is given
 * a fixed reply is also found by its name alone, since the object it is called on can have any name:
 * `Checkout().pay(...)` for a mock of `Checkout.pay`.
 */
function callsMock(assertion: NAssertion, mock: NMock): boolean {
  if (assertion.kind === 'mock-call') return false;
  const method = mock.targetsSubject === true && mock.target.includes('.') ? mock.target.slice(mock.target.lastIndexOf('.') + 1) : null;
  const patterns = [new RegExp(`(^|[^\\w$.])${escaped(mock.target)}\\s*\\(`), ...(method ? [new RegExp(`\\.${escaped(method)}\\s*\\(`)] : [])];
  return [assertion.actual?.normalized, assertion.actual?.assignedFrom].some((text) => text !== undefined && patterns.some((pattern) => pattern.test(text)));
}

/** A mock that stands in for real code: a mocked module, class or object, a faked network reply, or a function with a fixed reply. */
const replacesCode = (mock: NMock): boolean => !mock.passthrough && (mock.kind !== 'function' || mock.stubbedReturn);

/** `./cart` and `./cart`, or a dotted name inside a module: `shop.cart.get_total` and `shop.cart.Cart.total` for `get_total` and `Cart` of `shop.cart`. */
const inModule = (source: string, name: string, target: string): boolean => target === `${source}.${name}` || target.startsWith(`${source}.${name}.`);

const isPageCheck = (assertion: NAssertion): boolean => assertion.kind === 'ui-state' || assertion.actual?.isLocator === true;

export const overMocking: Rule = {
  id: 'QCR-M001',
  name: 'over-mocking',
  defaultSeverity: 'error',
  scope: 'universal',
  requires: ['mocks', 'assertions', 'assertion-operands'],
  description: 'The code under test is replaced by a mock (error), or the file mocks every import or the test fakes every network request (warn). A test that checks only calls on mocks is reported as info.',
  check({ file }) {
    const drafts: FindingDraft[] = [];
    const fix = (key: string): ReturnType<typeof fixFor> => fixFor(`QCR-M001/${key}`, file.language);

    // 1. The subject itself is mocked.
    const subjectMocked = (mocks: readonly NMock[], testId: string | null): void => {
      for (const mock of mocks) {
        if (mock.targetsSubject !== true || mock.passthrough || !REPLACES_CODE.includes(mock.kind)) continue;
        drafts.push({ message: `The code under test, ${mock.target}, is replaced by a mock, so the tests check the mock.`, evidence: mock.text, span: mock.span, testId, ...fix('subject') });
      }
    };
    subjectMocked(file.fileMocks, null);
    for (const test of file.tests) subjectMocked(test.mocks, test.id);

    for (const test of file.tests) {
      // 2. A function with a fixed reply that the test then calls and checks. Like case 1, it needs a file whose
      // module under test is known: with `targetsSubject` null the adapter could not tell, and we do not guess.
      const stubs = [...file.fileMocks, ...test.mocks].filter((mock) => mock.kind === 'function' && mock.stubbedReturn && mock.targetsSubject !== null);
      for (const assertion of test.assertions) {
        const stub = stubs.find((mock) => callsMock(assertion, mock));
        if (stub) {
          drafts.push({
            message: `${stub.target} is given a fixed reply and is then called and checked, so this assertion checks the mock.`,
            evidence: assertion.text, span: assertion.span, testId: test.id, ...fix('stubbed'),
          });
        }
      }
      // 3. Every assertion checks a call on a mock, in a test where a mock stands in for real code. A test that only
      // watches real code through a plain callback (`const onSave = vi.fn()`) or a spy that calls through is not reported.
      const mocks = [...file.fileMocks, ...test.mocks];
      const watchers = new Set(mocks.filter((mock) => mock.kind === 'function' && !mock.stubbedReturn).map((mock) => mock.target));
      const onlyWatches = test.assertions.every((assertion) => watchers.has(assertion.actual?.normalized ?? ''));
      if (mocks.some(replacesCode) && !onlyWatches && test.assertions.length > 0 && test.assertions.every((assertion) => assertion.kind === 'mock-call')) {
        drafts.push({
          message: test.assertions.length === 1 ? 'The only assertion of this test checks a call on a mock. No real result is checked.' : `All ${test.assertions.length} assertions of this test check calls on mocks. No real result is checked.`,
          evidence: test.assertions[0]!.text, span: test.assertions[0]!.span, testId: test.id, severity: 'info', ...fix('calls-only'),
        });
      }
      // 5. Every network request is faked, and the test then checks the page.
      const fake = test.mocks.find((mock) => mock.fulfillsAllNetwork);
      if (fake && test.assertions.some(isPageCheck)) {
        drafts.push({
          message: `Every network request is answered by a fake (${fake.target}), so the checks on the page check the fake data.`,
          evidence: fake.text, span: fake.span, testId: test.id, severity: 'warn', ...fix('network'),
        });
      }
    }

    // 4. Every import of the file is mocked. Not said again when case 1 already reported the subject.
    const everythingMocked = allImportsMocked(file);
    if (everythingMocked && !drafts.some((draft) => draft.message.startsWith('The code under test'))) {
      drafts.push({
        message: `Every import of this file is mocked (${everythingMocked.sources.join(', ')}), so no real code runs in these tests.`,
        evidence: everythingMocked.first.text, span: everythingMocked.first.span, testId: null, severity: 'warn', ...fix('everything'),
      });
    }
    return drafts;
  },
};

function allImportsMocked(file: NFile): { sources: string[]; first: NMock } | null {
  const imports = file.imports.filter((entry) => !entry.typeOnly && !entry.framework);
  const sources = [...new Set(imports.map((entry) => entry.source))];
  const mocks = [...file.fileMocks, ...file.tests.flatMap((test) => test.mocks)].filter((mock) => REPLACES_CODE.includes(mock.kind) && !mock.passthrough);
  // A module is mocked when a mock replaces the module itself, or every name the file takes from it. A mock of one
  // class of the module leaves the other names real: `patch("shop.users.UserRepository")` in a test of `shop.users.UserService`.
  const mockOf = (source: string): NMock | undefined => {
    const whole = mocks.find((mock) => mock.target === source);
    if (whole) return whole;
    const names = imports.filter((entry) => entry.source === source).flatMap((entry) => entry.names);
    const parts = names.map((name) => mocks.find((mock) => inModule(source, name, mock.target)));
    return names.length > 0 && parts.every((part) => part !== undefined) ? parts[0] : undefined;
  };
  return sources.length > 0 && sources.every(mockOf) ? { sources, first: mockOf(sources[0]!)! } : null;
}
