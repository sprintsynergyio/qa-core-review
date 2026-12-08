// Go vocabulary (SPEC.md Section 9.4). Every name here is data, and the adapter test checks
// that each one appears in a golden fixture.
import type { AssertionKind, ComparisonOperator, NHook, NResource } from '../../model/types.js';

/** The packages a test file imports to test. Any import under them is a framework import. */
export const TESTING_PACKAGE = 'testing';
export const TESTIFY_PACKAGE = 'github.com/stretchr/testify';
export const SUITE_PACKAGE = 'github.com/stretchr/testify/suite';
/** Packages whose calls check something, by the name a file uses for them unless it renames the import. */
export const CHECK_PACKAGES: Readonly<Record<string, string>> = { 'github.com/stretchr/testify/assert': 'assert', 'github.com/stretchr/testify/require': 'require' };
export const MOCK_PACKAGES = ['github.com/stretchr/testify/mock', 'github.com/golang/mock/gomock', 'go.uber.org/mock/gomock'] as const;

/** `func TestX(t *testing.T)`: a name with this prefix, and not a lower case letter after it, with one `*testing.T`. */
export const TEST_PREFIX = 'Test';
export const TEST_TYPE = 'T';
/** Parameter types that give a body the methods of `*testing.T`: helpers often take `testing.TB`. */
export const T_TYPES = [TEST_TYPE, 'TB'] as const;
/** `TestMain(m *testing.M)` runs around every test of the package. */
export const MAIN_TEST = 'TestMain';
/** Benchmarks, examples and fuzz targets are not plain tests and are not reviewed as tests. */
export const NOT_TESTS = ['Benchmark', 'Example', 'Fuzz'] as const;

/** Methods of `*testing.T`. A fail call is the check; Fatal and FailNow also stop the test. */
export const FAIL_METHODS: Readonly<Record<string, { stops: boolean }>> = {
  Error: { stops: false }, Errorf: { stops: false }, Fail: { stops: false }, Fatal: { stops: true }, Fatalf: { stops: true }, FailNow: { stops: true },
};
export const SKIP_METHODS = ['Skip', 'Skipf', 'SkipNow'] as const;
export const RUN_METHOD = 'Run';
export const PARALLEL_METHOD = 'Parallel';
export const CLEANUP_METHOD = 'Cleanup';
/** `t.Setenv` and `t.TempDir` are undone by the testing package itself. */
export const AUTO_MANAGED = { Setenv: 'env', TempDir: 'file' } as const satisfies Readonly<Record<string, NResource['kind']>>;
/** `s.T()` gives the `*testing.T` of a testify suite. `s.Require()` and `s.Assert()` its checks. */
export const SUITE_T = 'T';
export const SUITE_CHECKERS = ['Require', 'Assert'] as const;
/** `assert.New(t)` and `require.New(t)` give an object with the same checks, without `t`. */
export const CHECKER_FACTORY = 'New';
export const SUITE_RUN = 'Run';

/** testify suite methods that run around the tests of the suite. */
export const SUITE_HOOKS: Readonly<Record<string, NHook['kind']>> = {
  SetupSuite: 'beforeAll', TearDownSuite: 'afterAll', SetupTest: 'beforeEach', TearDownTest: 'afterEach',
  SetupSubTest: 'beforeEach', TearDownSubTest: 'afterEach', BeforeTest: 'beforeEach', AfterTest: 'afterEach',
};

type Check = { kind: AssertionKind; operands: number; negated?: true; operator?: ComparisonOperator; expectedFirst?: true; expectedAt?: number };
const eq: Check = { kind: 'equality', operands: 2, expectedFirst: true };
/**
 * testify checks (assert and require share them), with the number of values they take after `t`.
 * `expectedFirst`: testify takes the expected value first. `expectedAt`: the place of the expected value
 * when it is not first or second. A name with an `f` at the end
 * (`Equalf`) is the same check with a format message.
 */
export const TESTIFY_CHECKS: Readonly<Record<string, Check>> = {
  Equal: eq, EqualValues: eq, Exactly: eq, Same: eq, JSONEq: eq, YAMLEq: eq, InDelta: eq, InEpsilon: eq, EqualError: { kind: 'throws', operands: 2 },
  NotEqual: { ...eq, negated: true }, NotEqualValues: { ...eq, negated: true }, NotSame: { ...eq, negated: true },
  True: { kind: 'truthiness', operands: 1 }, False: { kind: 'truthiness', operands: 1, negated: true },
  Nil: { kind: 'nullness', operands: 1 }, NotNil: { kind: 'nullness', operands: 1, negated: true }, NoError: { kind: 'nullness', operands: 1 },
  Error: { kind: 'throws', operands: 1 }, ErrorIs: { kind: 'throws', operands: 2 }, ErrorAs: { kind: 'throws', operands: 2 }, ErrorContains: { kind: 'throws', operands: 2 },
  NotErrorIs: { kind: 'throws', operands: 2, negated: true }, Panics: { kind: 'throws', operands: 1 }, PanicsWithValue: { kind: 'throws', operands: 2, expectedFirst: true },
  PanicsWithError: { kind: 'throws', operands: 2, expectedFirst: true }, NotPanics: { kind: 'throws', operands: 1, negated: true },
  Contains: { kind: 'contains', operands: 2 }, NotContains: { kind: 'contains', operands: 2, negated: true }, Subset: { kind: 'contains', operands: 2 },
  ElementsMatch: { kind: 'equality', operands: 2 }, Len: { kind: 'count', operands: 2 }, Empty: { kind: 'count', operands: 1 }, NotEmpty: { kind: 'count', operands: 1, negated: true },
  Zero: { kind: 'equality', operands: 1 }, NotZero: { kind: 'equality', operands: 1, negated: true },
  Greater: { kind: 'comparison', operands: 2, operator: '>' }, GreaterOrEqual: { kind: 'comparison', operands: 2, operator: '>=' },
  Less: { kind: 'comparison', operands: 2, operator: '<' }, LessOrEqual: { kind: 'comparison', operands: 2, operator: '<=' },
  Positive: { kind: 'comparison', operands: 1, operator: '>' }, Negative: { kind: 'comparison', operands: 1, operator: '<' },
  IsType: { kind: 'type', operands: 2, expectedFirst: true }, Implements: { kind: 'type', operands: 2, expectedFirst: true }, Regexp: { kind: 'other', operands: 2, expectedFirst: true },
  HTTPStatusCode: { kind: 'status', operands: 5, expectedAt: 4 }, Eventually: { kind: 'other', operands: 1 }, EventuallyWithT: { kind: 'other', operands: 1 },
  Never: { kind: 'other', operands: 1, negated: true }, Condition: { kind: 'other', operands: 1 },
  FileExists: { kind: 'other', operands: 1 }, WithinDuration: { kind: 'comparison', operands: 3, expectedFirst: true }, Fail: { kind: 'fail-call', operands: 0 }, FailNow: { kind: 'fail-call', operands: 0 },
};
/** testify calls that always stop the test: `FailNow` of either package, and `Fail` of `require`. */
export const STOPPING_CHECKS = ['FailNow', 'Fail'] as const;
export const STOPPING_PACKAGE = 'require';
/** testify checks that wait for a condition: they are a wait as well as a check. */
export const CONDITION_WAITS = ['Eventually', 'EventuallyWithT', 'Never'] as const;

/** Comparison operators of Go, and what each says about the left value. The check of `if a OP b { t.Error() }` is the opposite. */
export const COMPARISONS: Readonly<Record<string, { opposite: string; kind: AssertionKind; operator?: ComparisonOperator }>> = {
  '==': { opposite: '!=', kind: 'equality' }, '!=': { opposite: '==', kind: 'equality' },
  '<': { opposite: '>=', kind: 'comparison', operator: '<' }, '>=': { opposite: '<', kind: 'comparison', operator: '>=' },
  '>': { opposite: '<=', kind: 'comparison', operator: '>' }, '<=': { opposite: '>', kind: 'comparison', operator: '<=' },
};
/** `if !errors.Is(err, ErrX) { t.Fatal(...) }` and `if err != ErrX { ... }` check that the code fails with that error. */
export const ERROR_MATCHERS = ['errors.Is', 'errors.As'] as const;
export const ERROR_SENTINEL = /(^|\.)Err[A-Z0-9]/;
/** `resp.StatusCode` and `rec.Code` of an `httptest.ResponseRecorder` hold the HTTP status. */
export const STATUS_FIELDS = ['StatusCode', 'Code'] as const;
/** The status constants of `net/http` that tests compare with. */
export const HTTP_STATUS: Readonly<Record<string, number>> = {
  StatusOK: 200, StatusCreated: 201, StatusNoContent: 204, StatusBadRequest: 400, StatusUnauthorized: 401, StatusForbidden: 403, StatusNotFound: 404,
  StatusConflict: 409, StatusUnprocessableEntity: 422, StatusInternalServerError: 500, StatusServiceUnavailable: 503,
};
/** Calls whose value is a count. */
export const COUNT_CALLS = ['len', 'cap'] as const;
export const COUNT_METHODS = ['Len', 'Count', 'Size'] as const;

/** testify mock: `m.On("Charge", ...).Return(...)` gives a fixed reply; these methods check the calls. */
export const MOCK_STUB = 'On';
export const MOCK_CHECKS: Readonly<Record<string, { negated?: true }>> = {
  AssertExpectations: {}, AssertCalled: {}, AssertNotCalled: { negated: true }, AssertNumberOfCalls: {}, AssertExpectationsForObjects: {},
};
/** gomock: `m.EXPECT().Get(...)` is a call that must happen, unless it may happen any number of times. */
export const GOMOCK_EXPECT = 'EXPECT';
export const MOCK_REPLIES = ['Return', 'Run', 'Do', 'DoAndReturn', 'RunAndReturn'] as const;
export const OPTIONAL_CALLS = ['AnyTimes', 'Maybe'] as const;

/** Fixed sleeps, and the duration units of the `time` package in milliseconds. */
export const SLEEP_CALL = 'Sleep';
export const AFTER_CALL = 'After';
export const TIME_PACKAGE = 'time';
export const DURATIONS: Readonly<Record<string, number>> = {
  Nanosecond: 1e-6, Microsecond: 1e-3, Millisecond: 1, Second: 1000, Minute: 60_000, Hour: 3_600_000,
};

/** Calls that take hold of something a test must give back, by `package.Function`. */
export const RESOURCE_CALLS: Readonly<Record<string, NResource['kind']>> = {
  'httptest.NewServer': 'server', 'httptest.NewTLSServer': 'server', 'httptest.NewUnstartedServer': 'server',
  'sql.Open': 'connection', 'net.Listen': 'connection', 'grpc.Dial': 'connection', 'grpc.NewClient': 'connection',
  'os.Create': 'file', 'os.CreateTemp': 'file', 'os.MkdirTemp': 'file', 'os.Setenv': 'env',
};
/** Method calls that give a resource back. `os.Unsetenv` and `os.RemoveAll` take the name or the path. */
export const RELEASE_METHODS = ['Close', 'Shutdown', 'Stop'] as const;
export const RELEASE_CALLS = ['os.Unsetenv', 'os.RemoveAll', 'os.Remove'] as const;
export const ENV_SET = 'os.Setenv';

/** Statements after which nothing in the same block runs. */
export const STOP_CALLS = ['panic', 'runtime.Goexit', 'os.Exit'] as const;

/** Build constraint comments: a file with one is compiled only with the tag. */
export const BUILD_CONSTRAINTS = ['//go:build', '// +build'] as const;
