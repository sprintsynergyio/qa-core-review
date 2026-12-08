// The Kotlin vocabulary (SPEC.md Section 9.4), as data. Kotlin tests run on the JVM with the same
// JUnit annotations and assertions, AssertJ, Selenium and REST Assured as Java tests, so those
// tables are imported from the Java adapter and not copied. This file adds what is Kotlin's own:
// kotlin.test, the Kotest spec styles and matchers, MockK, coroutines and `runCatching`.
import type { AssertionKind, ComparisonOperator, FrameworkId, NHook } from '../../model/types.js';
import * as J from '../java/vocab.js';

export {
  ALWAYS_RUN_CALLBACKS, ARGUMENT_SOURCES, ASSERTION_CATCHERS, ASSERTJ_METHODS, ASSERTJ_NAVIGATIONS, ASSERTJ_NON_CHECKS, ASSERTJ_THROW_ROOTS, ASSERT_METHODS, ASSERT_METHOD_PREFIX,
  BY_METHODS, CONDITION_ANNOTATIONS, CONDITION_REASON_ELEMENT, COUNT_METHODS, DISPLAY_NAME_ANNOTATION, DURATION_FACTORIES, FAIL_METHODS, FIXED_SLEEPS, GROUPING_METHODS, HTTP_METHODS,
  IMPLICIT_WAIT_METHODS, LOCATOR_METHODS, LOCATOR_TYPES, NESTED_ANNOTATION, PROPERTY_CLEAR, PROPERTY_SET, RELEASE_METHODS, RESOURCE_TYPES, RESTASSURED_CHECKS, RESTASSURED_THEN, REST_STARTERS,
  SELECTOR_CALLS, SELENIUM_BY, SKIP_CALLS, STATUS_READERS, STEP_METHODS, TEST_CLASS_SUFFIXES, TIME_UNITS, WAIT_METHODS, WAIT_TYPES,
} from '../java/vocab.js';

/** Packages and the framework a name from them proves: those of Java, plus Kotest. */
export const FRAMEWORK_PACKAGES: Readonly<Record<string, FrameworkId>> = { ...J.FRAMEWORK_PACKAGES, 'io.kotest': 'kotest' };
export const RUNNERS: readonly FrameworkId[] = ['kotest', ...J.RUNNERS];
/** Packages of test libraries with no framework id of their own: an import from them is a test import. */
export const TEST_LIBRARY_PACKAGES: readonly string[] = [...J.TEST_LIBRARY_PACKAGES, 'kotlin.test', 'io.mockk', 'kotlinx.coroutines', 'org.mockito.kotlin', 'assertk', 'strikt', 'com.google.common.truth'];

/**
 * Fluent assertion libraries read like AssertJ: `assertThat(x).isEqualTo(y)` in AssertJ, AssertK and Truth, `expectThat(x).isEqualTo(y)`
 * in Strikt, also as `expectThat(x) { isEqualTo(y) }` and `that(x)` inside `expect { }`. A chain from one of these packages with no check after its first call checks nothing.
 */
export const FLUENT_HOMES: readonly string[] = ['org.assertj', 'assertk', 'com.google.common.truth', 'strikt'];
export const FLUENT_ROOTS: readonly string[] = ['assertThat', 'then', 'expectThat', 'that'];

/** kotlin.test runs on JUnit: its `@Test` has the runner of the project, and no runner of its own. */
export const KOTLIN_TEST = 'kotlin.test';
export const TEST_ANNOTATIONS: Readonly<Record<string, { runner: FrameworkId; generated?: string }>> = { ...J.TEST_ANNOTATIONS, [`${KOTLIN_TEST}.Test`]: { runner: 'unknown' } };
export const HOOK_ANNOTATIONS: Readonly<Record<string, { kind: NHook['kind']; global?: true }>> = {
  ...J.HOOK_ANNOTATIONS, [`${KOTLIN_TEST}.BeforeTest`]: { kind: 'beforeEach' }, [`${KOTLIN_TEST}.AfterTest`]: { kind: 'afterEach' },
};
export const SKIP_ANNOTATIONS: Readonly<Record<string, string>> = { ...J.SKIP_ANNOTATIONS, [`${KOTLIN_TEST}.Ignore`]: 'value' };
/** `@JvmStatic` and the like on a data method: not a test. Test classes are named like Java ones, plus Kotest's `Spec`. */
export const TEST_FILE_SUFFIXES: readonly string[] = [...J.TEST_CLASS_SUFFIXES, 'Spec'];

/** kotlin.test checks: the name, the kind, and how many values they compare before a message. JUnit 5 names are in ASSERT_METHODS. */
/** `actualFirst`: the checked value comes before the expected one, as in `assertContains(items, "apple")`. */
export interface Check { kind: AssertionKind; negated?: true; operator?: ComparisonOperator; operands?: 1 | 2; actualFirst?: true }
const NOT = { negated: true } as const;
export const KOTLIN_TEST_ASSERTS: Readonly<Record<string, Check>> = {
  assertIs: { kind: 'type', operands: 1 }, assertIsNot: { kind: 'type', operands: 1, ...NOT }, assertContains: { kind: 'contains', operands: 2, actualFirst: true },
  assertContentEquals: { kind: 'equality', operands: 2 }, assertFails: { kind: 'throws' }, assertFailsWith: { kind: 'throws' }, expect: { kind: 'equality', operands: 2 },
};

/**
 * Kotest spec styles. A class that extends one is a spec: its tests are calls in the body of the
 * class or of the lambda given to the constructor.
 */
export const SPEC_STYLES: readonly string[] = ['FunSpec', 'StringSpec', 'DescribeSpec', 'BehaviorSpec', 'ShouldSpec', 'WordSpec', 'FreeSpec', 'FeatureSpec', 'ExpectSpec', 'AnnotationSpec'];
/** Calls that open a group of tests, and calls that are a test. `x` in front switches them off, `f` focuses them. */
export const CONTAINERS: readonly string[] = ['context', 'describe', 'given', 'when', 'and', 'feature', 'Context', 'Given', 'When', 'And'];
export const TESTS: readonly string[] = ['test', 'it', 'then', 'Then', 'should', 'expect', 'scenario'];
export const SKIP_PREFIX = 'x';
export const FOCUS_PREFIX = 'f';
/** The other way to switch a test off or focus it: a name that starts with `!` or `f:`. */
export const BANG = '!';
export const FOCUS_NAME = 'f:';
/** FreeSpec `"group" - { }` and WordSpec `"group" should { }`: a string with one of these and a lambda is a group. */
export const STRING_CONTAINERS: readonly string[] = ['-', 'should', 'When', 'when'];
/** `"name".config(enabled = false) { }`, `test("name").config(enabledIf = { ... }) { }`. */
export const CONFIG_CALL = 'config';
export const ENABLED_ARGUMENT = 'enabled';
export const CONDITION_ARGUMENTS: readonly string[] = ['enabledIf', 'enabledOrReasonIf'];
/** kotest-framework-datatest: `withData("a", "b") { x -> ... }` makes one test per value. */
export const DATA_TESTS: readonly string[] = ['withData'];
/** Kotest hooks, as calls in the spec or as functions it overrides. */
export const KOTEST_HOOKS: Readonly<Record<string, NHook['kind']>> = {
  beforeTest: 'beforeEach', beforeEach: 'beforeEach', beforeAny: 'beforeEach', beforeContainer: 'beforeAll', beforeSpec: 'beforeAll',
  afterTest: 'afterEach', afterEach: 'afterEach', afterAny: 'afterEach', afterContainer: 'afterAll', afterSpec: 'afterAll',
};

/** Kotest matchers, infix (`total shouldBe 3`) or called on the value (`items.shouldBeEmpty()`). Any other `should...` is a check of kind `other`. */
export const MATCHER_PREFIX = 'should';
export const NEGATED_MATCHER_PREFIX = 'shouldNot';
export const MATCHERS: Readonly<Record<string, Check>> = {
  shouldBe: { kind: 'equality' }, shouldBeEqual: { kind: 'equality' }, shouldBeZero: { kind: 'equality' }, shouldBeSameInstanceAs: { kind: 'equality' },
  shouldBeNull: { kind: 'nullness' }, shouldBeTrue: { kind: 'truthiness' }, shouldBeFalse: { kind: 'truthiness', ...NOT },
  shouldHaveSize: { kind: 'count' }, shouldHaveLength: { kind: 'count' }, shouldBeEmpty: { kind: 'count' }, shouldBeBlank: { kind: 'count' },
  shouldContain: { kind: 'contains' }, shouldContainAll: { kind: 'contains' }, shouldContainExactly: { kind: 'contains' }, shouldContainExactlyInAnyOrder: { kind: 'contains' },
  shouldContainKey: { kind: 'contains' }, shouldStartWith: { kind: 'contains' }, shouldEndWith: { kind: 'contains' }, shouldBeIn: { kind: 'contains' }, shouldBeOneOf: { kind: 'contains' },
  shouldBeGreaterThan: { kind: 'comparison', operator: '>' }, shouldBeGreaterThanOrEqual: { kind: 'comparison', operator: '>=' }, shouldBeGreaterThanOrEqualTo: { kind: 'comparison', operator: '>=' },
  shouldBeLessThan: { kind: 'comparison', operator: '<' }, shouldBeLessThanOrEqual: { kind: 'comparison', operator: '<=' }, shouldBeLessThanOrEqualTo: { kind: 'comparison', operator: '<=' },
  shouldBeBetween: { kind: 'comparison' }, shouldBePositive: { kind: 'comparison' }, shouldBeNegative: { kind: 'comparison' },
  shouldBeInstanceOf: { kind: 'type' }, shouldBeTypeOf: { kind: 'type' },
  shouldThrow: { kind: 'throws' }, shouldThrowExactly: { kind: 'throws' }, shouldThrowAny: { kind: 'throws' }, shouldThrowWithMessage: { kind: 'throws' },
};
/** Matchers whose value is in the lambda they take, not on their left: `shouldThrow<X> { }`. */
export const THROW_MATCHERS: readonly string[] = ['shouldThrow', 'shouldThrowExactly', 'shouldThrowAny', 'shouldThrowWithMessage', 'shouldNotThrow', 'shouldNotThrowAny', 'shouldNotThrowExactly'];
/**
 * Android Espresso: `onView(withId(R.id.login)).check(matches(isDisplayed()))` checks the screen. Only the check is read, so
 * that such a test is not taken for one with no assertion. Compose checks start with `assert` and are found by their name.
 */
export const VIEW_CHECK = 'check';
export const VIEW_ASSERTIONS: readonly string[] = ['matches', 'doesNotExist'];
/** `assertSoftly { }` collects failures and reports them at its end; `withClue` only names them. Both always run their lambda. */
export const SOFT_BLOCKS: readonly string[] = ['assertSoftly'];

/** Lambdas given to these always run: checks inside them are not conditional. */
export const ALWAYS_RUN: readonly string[] = [
  ...J.ALWAYS_RUN_CALLBACKS, 'assertFails', 'assertFailsWith', 'assertSoftly', 'withClue', 'forAll', 'forNone', 'checkAll', 'runTest', 'runBlocking', 'withContext', 'coroutineScope',
  'apply', 'also', 'run', 'with', 'let', 'use', 'runCatching', 'expect', 'eventually', 'continually', 'retry', 'verify', 'coVerify', 'every', 'coEvery', 'shouldThrow', 'shouldThrowAny', 'shouldThrowExactly',
];

/** MockK: `mockk<Cart>()`, `spyk(cart)`, `@MockK lateinit var cart: Cart`. `relaxed = true` answers every call with a default. */
export const MOCK_FACTORIES: readonly string[] = ['mockk', 'spyk', 'mockkClass', 'mock', 'spy'];
export const SPY_FACTORIES: readonly string[] = ['spyk', 'spy'];
export const MOCK_ANNOTATIONS: readonly string[] = ['MockK', 'RelaxedMockK', 'SpyK', 'Mock', 'Spy', 'MockBean'];
export const SPY_ANNOTATIONS: readonly string[] = ['SpyK', 'Spy'];
/** `@InjectMockKs lateinit var checkout: Checkout`: the real object under test, with the mocks put into it. */
export const INJECT_ANNOTATIONS: readonly string[] = ['InjectMockKs', 'InjectMocks'];
/** `every { cart.total() } returns 3`, and `whenever(cart.total()).thenReturn(3)` of mockito-kotlin. */
export const STUB_BLOCKS: readonly string[] = ['every', 'coEvery'];
export const STUB_REPLIES: readonly string[] = ['returns', 'coAnswers', 'answers', 'returnsMany', 'andThen'];
export const STUB_CALLS: readonly string[] = ['whenever', 'given'];
export const STUB_REAL: readonly string[] = ['callOriginal', 'thenCallRealMethod'];
/** Checks that a mock was called: `verify { mailer.send(any()) }`, `coVerify(exactly = 0) { ... }`, `confirmVerified(mailer)`. */
export const VERIFY_BLOCKS: readonly string[] = ['verify', 'coVerify', 'verifyOrder', 'verifySequence', 'verifyAll', 'coVerifyOrder', 'coVerifySequence', 'coVerifyAll'];
export const VERIFY_WHOLE: readonly string[] = ['confirmVerified', 'verifyNoInteractions', 'verifyNoMoreInteractions'];
/** `verify(exactly = 0) { }`, `verify(inverse = true) { }`, `verify(mock, never())`: the call must not have happened. */
export const NEVER_ARGUMENTS: readonly string[] = ['exactly = 0', 'inverse = true', 'never()'];
/** `mockkStatic(Clock::class)` and `mockkObject(Prices)` stay in place until an unmock call: `unmockkStatic(Clock::class)` or `unmockkAll()`. */
export const SCOPED_MOCKS: Readonly<Record<string, string>> = { mockkStatic: 'unmockkStatic', mockkObject: 'unmockkObject', mockkConstructor: 'unmockkConstructor' };
export const UNMOCK_ALL = 'unmockkAll';

/** Coroutines: `delay(500)` waits for real, except in `runTest { }`, whose clock is virtual. */
export const DELAY_CALL = 'delay';
export const VIRTUAL_TIME_BLOCKS: readonly string[] = ['runTest'];
/** Bodies written as one of these calls are read as their lambda: `fun x() = runTest { ... }`. */
export const BODY_WRAPPERS: readonly string[] = ['runTest', 'runBlocking'];

/** `runCatching { }` keeps the failure in a Result. These calls on the Result throw it again or check it. */
export const RUN_CATCHING: readonly string[] = ['runCatching'];
export const RESULT_RETHROWS: readonly string[] = ['getOrThrow', 'onFailure'];

/** The lexical fallback (SPEC.md Section 7.2): line patterns for a file that cannot be parsed. */
export const LEXICAL_TEST = /^\s*@(?:[\w.]+\.)?(?:Test|ParameterizedTest|RepeatedTest)\b|^\s*(?:[fx]?(?:test|it|should|then|expect|scenario))\s*\(\s*"|^\s*"[^"]+"\s*(?:\.config\([^)]*\)\s*)?\{/;
export const LEXICAL_SKIP = /^\s*@(?:[\w.]+\.)?(?:Disabled|Ignore)\b|^\s*x(?:test|it|should|then|expect|scenario)\s*\(/;
export const LEXICAL_FOCUS = /^\s*f(?:test|it|should|expect|scenario)\s*\(/;
export const LEXICAL_ASSERTION = /\bassert\w*\s*[(<{]|\s(?:should\w*)\b|\.should\w*\s*[(<]|\b(?:co)?[vV]erify\w*\s*[({]|\bfail\s*\(|\.then\s*\(\s*\)/;
export const LEXICAL_SLEEP = /\b(?:Thread\.sleep|delay)\s*\(\s*([\d_]+)L?\s*\)/;
