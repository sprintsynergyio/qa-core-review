// The C# vocabulary (SPEC.md Section 9.4), as data. Every name the dotnet adapter knows about
// NUnit, xUnit, MSTest, Playwright for .NET, Selenium, FluentAssertions, Shouldly, Moq and
// NSubstitute is in a table here, not in the code that reads the syntax tree. The adapter test
// checks that each entry appears in a golden fixture. Attribute names are matched without their
// namespace and without the `Attribute` suffix: `[NUnit.Framework.TestAttribute]` is `Test`.
import type { AssertionKind, ComparisonOperator, FrameworkId, NHook, NResource, NTest, SelectorStrategy } from '../../model/types.js';

type Source = NonNullable<NTest['parameterized']>['source'];

/** Attributes that make a method a test, and the runner each one belongs to. The three runners use different names. */
export const TEST_ATTRIBUTES: Readonly<Record<string, FrameworkId>> = {
  Test: 'nunit', TestCase: 'nunit', TestCaseSource: 'nunit', Theory: 'xunit', Fact: 'xunit', SkippableFact: 'xunit', SkippableTheory: 'xunit',
  TestMethod: 'mstest', DataTestMethod: 'mstest',
};
/** Attributes that give one test several cases. `table`: each attribute is one case. `DataProvider`: the cases come from a member. */
export const CASE_ATTRIBUTES: Readonly<Record<string, Source>> = {
  TestCase: 'table', InlineData: 'table', DataRow: 'table', TestCaseSource: 'DataProvider', MemberData: 'DataProvider', ClassData: 'DataProvider', DynamicData: 'DataProvider',
};
/** Setup and teardown attributes. `global` ones run once for the whole test assembly. */
export const HOOK_ATTRIBUTES: Readonly<Record<string, { kind: NHook['kind']; global?: true }>> = {
  SetUp: { kind: 'beforeEach' }, TearDown: { kind: 'afterEach' }, OneTimeSetUp: { kind: 'beforeAll' }, OneTimeTearDown: { kind: 'afterAll' },
  TestInitialize: { kind: 'beforeEach' }, TestCleanup: { kind: 'afterEach' }, ClassInitialize: { kind: 'beforeAll' }, ClassCleanup: { kind: 'afterAll' },
  AssemblyInitialize: { kind: 'beforeAll', global: true }, AssemblyCleanup: { kind: 'afterAll', global: true },
};
/**
 * xUnit has no hook attributes: the constructor runs before each test, and `Dispose` after it.
 * The same methods are hooks in a class that implements one of these interfaces.
 */
export const HOOK_METHODS: Readonly<Record<string, NHook['kind']>> = { InitializeAsync: 'beforeEach', Dispose: 'afterEach', DisposeAsync: 'afterEach' };
export const LIFETIME_INTERFACES: readonly string[] = ['IDisposable', 'IAsyncDisposable', 'IAsyncLifetime'];
/** Attributes that switch a test or a class off, always. The reason is the first argument. `[Explicit]` runs only when picked by hand. */
export const SKIP_ATTRIBUTES: readonly string[] = ['Ignore', 'Explicit'];
/** `[Fact(Skip = "why")]`: the named argument that skips an xUnit test, and the ones that make that skip depend on a condition. */
export const SKIP_ARGUMENT = 'Skip';
export const SKIP_CONDITION_ARGUMENTS: readonly string[] = ['SkipUnless', 'SkipWhen'];
/** Attributes that run a test only on some platforms: a skip with a condition. */
export const CONDITIONAL_SKIP_ATTRIBUTES: readonly string[] = ['Platform', 'OSCondition'];
/** The title of a test, in place of the method name: `[Fact(DisplayName = "...")]`, `[TestMethod("...")]`. */
export const DISPLAY_NAME_ARGUMENT = 'DisplayName';
/** MSTest: the test passes when this exception is thrown. */
export const EXPECTED_EXCEPTION_ATTRIBUTE = 'ExpectedException';
/** Classes whose name ends like this test the class with the rest of the name: `CartServiceTests` tests `CartService`. */
export const TEST_CLASS_SUFFIXES: readonly string[] = ['Tests', 'Test'];

/** Namespaces whose names prove a framework in a file. The first that matches wins. */
export const FRAMEWORK_NAMESPACES: Readonly<Record<string, FrameworkId>> = {
  'Microsoft.Playwright': 'playwright-dotnet', 'NUnit.Framework': 'nunit', Xunit: 'xunit', 'Microsoft.VisualStudio.TestTools.UnitTesting': 'mstest', 'OpenQA.Selenium': 'selenium',
};
/** Namespaces of test libraries: a `using` of them is a framework import. */
export const LIBRARY_NAMESPACES: readonly string[] = ['System', 'Microsoft', 'NUnit', 'Xunit', 'Moq', 'NSubstitute', 'FluentAssertions', 'Shouldly', 'OpenQA', 'Verify', 'AutoFixture'];
export const RUNNERS: readonly FrameworkId[] = ['nunit', 'xunit', 'mstest'];

// What a body checks.

export interface Check { kind: AssertionKind; negated?: true; operator?: ComparisonOperator }
const check = (kind: AssertionKind, more: Omit<Check, 'kind'> = {}): Check => ({ kind, ...more });
const NOT = { negated: true } as const;

/** The static assertion classes of NUnit, xUnit and MSTest. Their checks share names, and all three take the expected value first. */
export const ASSERT_CLASSES: readonly string[] = ['Assert', 'ClassicAssert', 'StringAssert', 'CollectionAssert'];
/** The methods of those classes. `operands`: the values a check takes before a message. `swap`: the value under test comes first. */
export const ASSERT_METHODS: Readonly<Record<string, Check & { operands: 1 | 2; swap?: true }>> = {
  AreEqual: { kind: 'equality', operands: 2 }, Equal: { kind: 'equality', operands: 2 }, StrictEqual: { kind: 'equality', operands: 2 }, AreSame: { kind: 'equality', operands: 2 },
  Same: { kind: 'equality', operands: 2 }, Equivalent: { kind: 'equality', operands: 2 }, AreEquivalent: { kind: 'equality', operands: 2 }, AreEqualIgnoringCase: { kind: 'equality', operands: 2 },
  AreNotEqual: { kind: 'equality', operands: 2, ...NOT }, NotEqual: { kind: 'equality', operands: 2, ...NOT }, AreNotSame: { kind: 'equality', operands: 2, ...NOT },
  NotSame: { kind: 'equality', operands: 2, ...NOT }, AreNotEquivalent: { kind: 'equality', operands: 2, ...NOT },
  IsTrue: { kind: 'truthiness', operands: 1 }, True: { kind: 'truthiness', operands: 1 }, IsFalse: { kind: 'truthiness', operands: 1, ...NOT }, False: { kind: 'truthiness', operands: 1, ...NOT },
  IsNull: { kind: 'nullness', operands: 1 }, Null: { kind: 'nullness', operands: 1 }, IsNotNull: { kind: 'nullness', operands: 1, ...NOT }, NotNull: { kind: 'nullness', operands: 1, ...NOT },
  IsEmpty: { kind: 'count', operands: 1 }, Empty: { kind: 'count', operands: 1 }, Single: { kind: 'count', operands: 1 },
  IsNotEmpty: { kind: 'count', operands: 1, ...NOT }, NotEmpty: { kind: 'count', operands: 1, ...NOT },
  Contains: { kind: 'contains', operands: 2 }, StartsWith: { kind: 'contains', operands: 2 }, EndsWith: { kind: 'contains', operands: 2 }, Matches: { kind: 'contains', operands: 2 },
  IsSubsetOf: { kind: 'contains', operands: 2 }, Subset: { kind: 'contains', operands: 2 }, DoesNotContain: { kind: 'contains', operands: 2, ...NOT },
  DoesNotMatch: { kind: 'contains', operands: 2, ...NOT },
  Greater: { kind: 'comparison', operands: 2, swap: true, operator: '>' }, GreaterOrEqual: { kind: 'comparison', operands: 2, swap: true, operator: '>=' },
  Less: { kind: 'comparison', operands: 2, swap: true, operator: '<' }, LessOrEqual: { kind: 'comparison', operands: 2, swap: true, operator: '<=' },
  InRange: { kind: 'comparison', operands: 1 }, Positive: { kind: 'comparison', operands: 1 }, Negative: { kind: 'comparison', operands: 1 },
  Zero: { kind: 'equality', operands: 1 }, NotZero: { kind: 'equality', operands: 1, ...NOT },
  IsInstanceOf: { kind: 'type', operands: 1 }, IsInstanceOfType: { kind: 'type', operands: 1 }, IsType: { kind: 'type', operands: 1 }, IsAssignableFrom: { kind: 'type', operands: 1 },
  IsNotInstanceOf: { kind: 'type', operands: 1, ...NOT }, IsNotType: { kind: 'type', operands: 1, ...NOT },
  Throws: { kind: 'throws', operands: 1 }, ThrowsAsync: { kind: 'throws', operands: 1 }, ThrowsAny: { kind: 'throws', operands: 1 }, ThrowsAnyAsync: { kind: 'throws', operands: 1 },
  ThrowsException: { kind: 'throws', operands: 1 }, ThrowsExceptionAsync: { kind: 'throws', operands: 1 }, ThrowsExactly: { kind: 'throws', operands: 1 },
  ThrowsExactlyAsync: { kind: 'throws', operands: 1 }, Catch: { kind: 'throws', operands: 1 }, CatchAsync: { kind: 'throws', operands: 1 },
  DoesNotThrow: { kind: 'throws', operands: 1, ...NOT }, DoesNotThrowAsync: { kind: 'throws', operands: 1, ...NOT },
  All: { kind: 'other', operands: 1 }, Collection: { kind: 'other', operands: 1 }, Raises: { kind: 'other', operands: 1 }, RaisesAsync: { kind: 'other', operands: 1 },
};
/** `Assert.Fail("why")` fails the test. */
export const FAIL_METHODS: readonly string[] = ['Fail'];
/** `Assert.Multiple(() => ...)` groups checks and checks nothing itself. */
export const GROUPING_METHODS: readonly string[] = ['Multiple', 'MultipleAsync'];
/** NUnit's async assertions block until the code is done, so they need no await. Those of xUnit and MSTest return a task. */
export const NUNIT_BLOCKING_ASYNC: readonly string[] = ['ThrowsAsync', 'CatchAsync', 'DoesNotThrowAsync'];
/** NUnit: `Assert.That(actual, constraint)`. With one argument it checks a condition. */
export const THAT_METHOD = 'That';
/** Words of an NUnit constraint that say what is checked: `Is.EqualTo(3)`, `Has.Count.GreaterThan(0)`, `Does.Contain("x")`. */
export const CONSTRAINTS: Readonly<Record<string, Check>> = {
  EqualTo: check('equality'), SameAs: check('equality'), EquivalentTo: check('equality'), Zero: check('equality'),
  True: check('truthiness'), False: check('truthiness', NOT), Null: check('nullness'), Empty: check('count'), Exactly: check('count'),
  GreaterThan: check('comparison', { operator: '>' }), GreaterThanOrEqualTo: check('comparison', { operator: '>=' }), AtLeast: check('comparison', { operator: '>=' }),
  LessThan: check('comparison', { operator: '<' }), LessThanOrEqualTo: check('comparison', { operator: '<=' }), AtMost: check('comparison', { operator: '<=' }),
  Positive: check('comparison'), Negative: check('comparison'), InRange: check('comparison'),
  Contain: check('contains'), Contains: check('contains'), Member: check('contains'), Item: check('contains'), Substring: check('contains'), StartWith: check('contains'),
  EndWith: check('contains'), Match: check('contains'), SubsetOf: check('contains'),
  InstanceOf: check('type'), TypeOf: check('type'), AssignableTo: check('type'),
};
/** `Is.Not.Null`: turns the next word around. */
export const CONSTRAINT_NOT = 'Not';
/** `Has.Count.EqualTo(3)`: the check is about the number of items. */
export const CONSTRAINT_COUNTS: readonly string[] = ['Count', 'Length'];
/** `Throws.TypeOf<X>()`: a constraint on code that should throw. `Throws.Nothing`: it should not. */
export const THROWS_CONSTRAINT = 'Throws';
export const THROWS_NOTHING = 'Nothing';

/** Calls in a body that end a test without a failure. `conditional` ones do so only when their condition holds. */
export const SKIP_CALLS: Readonly<Record<string, { conditional: boolean }>> = {
  'Assert.Ignore': { conditional: false }, 'Assert.Inconclusive': { conditional: false }, 'Assert.Skip': { conditional: false },
  'Assert.SkipWhen': { conditional: true }, 'Assert.SkipUnless': { conditional: true }, 'Assume.That': { conditional: true }, 'Skip.If': { conditional: true }, 'Skip.IfNot': { conditional: true },
};
/** `Assert.Pass()` ends the test as passed: what comes after it never runs. */
export const PASS_CALLS: readonly string[] = ['Assert.Pass'];

/** FluentAssertions: `x.Should().Be(3)`. A chain that stops at `Should()` checks nothing. */
export const SHOULD = 'Should';
export const FLUENT_CHECKS: Readonly<Record<string, Check>> = {
  Be: check('equality'), NotBe: check('equality', NOT), BeEquivalentTo: check('equality'), NotBeEquivalentTo: check('equality', NOT), Equal: check('equality'),
  BeSameAs: check('equality'), BeCloseTo: check('equality'), BeApproximately: check('equality'),
  BeTrue: check('truthiness'), BeFalse: check('truthiness', NOT), BeNull: check('nullness'), NotBeNull: check('nullness', NOT),
  BeEmpty: check('count'), NotBeEmpty: check('count', NOT), BeNullOrEmpty: check('count'), NotBeNullOrEmpty: check('count', NOT), HaveCount: check('count'), ContainSingle: check('count'),
  Contain: check('contains'), NotContain: check('contains', NOT), ContainKey: check('contains'), ContainEquivalentOf: check('contains'), OnlyContain: check('contains'),
  StartWith: check('contains'), EndWith: check('contains'), Match: check('contains'), MatchRegex: check('contains'),
  BeGreaterThan: check('comparison', { operator: '>' }), BeGreaterThanOrEqualTo: check('comparison', { operator: '>=' }), BeGreaterOrEqualTo: check('comparison', { operator: '>=' }),
  BeLessThan: check('comparison', { operator: '<' }), BeLessThanOrEqualTo: check('comparison', { operator: '<=' }), BeLessOrEqualTo: check('comparison', { operator: '<=' }),
  BePositive: check('comparison'), BeNegative: check('comparison'), BeInRange: check('comparison'),
  BeOfType: check('type'), BeAssignableTo: check('type'),
  Throw: check('throws'), ThrowAsync: check('throws'), ThrowExactly: check('throws'), ThrowExactlyAsync: check('throws'),
  NotThrow: check('throws', NOT), NotThrowAsync: check('throws', NOT),
};
/** Links of a FluentAssertions chain that join or refine checks and check nothing by themselves. `Which` moves on to another value. */
export const FLUENT_LINKS: readonly string[] = ['And', 'Which', 'Subject', 'WithMessage', 'WithInnerException', 'WithParameterName', 'Where'];
export const FLUENT_NAVIGATION = 'Which';
/** Shouldly: `total.ShouldBe(42)`, and `Should.Throw<X>(() => ...)`. Any other `Should...` method is a check of kind `other`. */
export const SHOULDLY_CHECKS: Readonly<Record<string, Check>> = {
  ShouldBe: check('equality'), ShouldNotBe: check('equality', NOT), ShouldBeTrue: check('truthiness'), ShouldBeFalse: check('truthiness', NOT),
  ShouldBeNull: check('nullness'), ShouldNotBeNull: check('nullness', NOT), ShouldContain: check('contains'), ShouldBeEmpty: check('count'),
  ShouldBeGreaterThan: check('comparison', { operator: '>' }), ShouldBeGreaterThanOrEqualTo: check('comparison', { operator: '>=' }), ShouldThrow: check('throws'),
};
export const SHOULDLY_PREFIX = 'Should';

/** Playwright for .NET: `await Expect(locator).ToBeVisibleAsync()`. A matcher is a `To...Async` method; `Not` turns it around. */
export const EXPECT_CALL = 'Expect';
export const EXPECT_MATCHER = /^To\w+Async$/;
export const EXPECT_STATUS_MATCHERS: readonly string[] = ['ToBeOKAsync'];

/** Moq: `mock.Verify(m => m.Send(...), Times.Once())`. `Times.Never` means the call must not have happened. */
export const MOQ_VERIFY: readonly string[] = ['Verify', 'VerifyAll', 'VerifyNoOtherCalls', 'VerifyGet', 'VerifySet'];
export const NEVER = 'Never';
/** NSubstitute: `sub.Received(1).Send(...)`. `sub.Received();` names no call, so it checks nothing. */
export const RECEIVED: Readonly<Record<string, { negated?: true }>> = { Received: {}, ReceivedWithAnyArgs: {}, DidNotReceive: NOT, DidNotReceiveWithAnyArgs: NOT };
export const RECEIVED_IN_ORDER = 'Received.InOrder';
/** Snapshot checks of Verify and ApprovalTests. The Verify ones return a task. */
export const SNAPSHOT_CALLS: Readonly<Record<string, { async: boolean }>> = {
  Verify: { async: true }, VerifyJson: { async: true }, 'Verifier.Verify': { async: true }, 'Approvals.Verify': { async: false },
};
/** `response.EnsureSuccessStatusCode()` throws on a status of 400 or more: a status check. */
export const STATUS_CHECKS: readonly string[] = ['EnsureSuccessStatusCode'];
/** Members that read the status of a response: a comparison with one of these is a status check. */
export const STATUS_READERS: readonly string[] = ['StatusCode', 'Status'];
/** `HttpStatusCode.NotFound`: the codes of the names a status check is written with. */
export const HTTP_STATUS_CODES: Readonly<Record<string, number>> = {
  OK: 200, Created: 201, NoContent: 204, BadRequest: 400, Unauthorized: 401, Forbidden: 403, NotFound: 404, Conflict: 409, InternalServerError: 500,
};
/** A method named like this is an assertion by its name, when nothing else is known about it: `AssertCartIsEmpty()`. */
export const ASSERT_NAME = /^(Assert|Expect)[A-Z]/;

/** Lambdas given to these always run, so a check inside them is not conditional. */
export const ALWAYS_RUN_CALLS: readonly string[] = [
  'Multiple', 'MultipleAsync', 'Throws', 'ThrowsAsync', 'ThrowsAny', 'ThrowsAnyAsync', 'ThrowsException', 'ThrowsExceptionAsync', 'Catch', 'CatchAsync',
  'DoesNotThrow', 'DoesNotThrowAsync', 'Collection', 'InOrder', 'That',
];
/** What a `catch` has to name to catch a failed assertion. Every assertion exception derives from `Exception`, so that catches them too. */
export const ASSERTION_EXCEPTIONS: readonly string[] = [
  'Exception', 'AssertionException', 'MultipleAssertException', 'XunitException', 'AssertFailedException', 'UnitTestAssertException', 'PlaywrightException',
];
/** Statements and calls after which nothing in the same block runs. */
export const TERMINATORS: readonly string[] = ['return_statement', 'throw_statement', 'break_statement', 'continue_statement'];

// What a body does: waits, selectors, mocks, resources.

/** Calls that sleep, with what one unit of a plain number is in milliseconds. `Task.Delay` counts only when it is awaited or waited on. */
export const FIXED_SLEEPS: Readonly<Record<string, number>> = { 'Thread.Sleep': 1, 'Task.Delay': 1 };
export const FIXED_WAIT_METHODS: readonly string[] = ['WaitForTimeoutAsync'];
/** `TimeSpan.FromSeconds(2)`: what one unit of each factory is in milliseconds. */
export const TIME_SPANS: Readonly<Record<string, number>> = { FromMilliseconds: 1, FromSeconds: 1000, FromMinutes: 60_000 };
/** Selenium: `driver.Manage().Timeouts().ImplicitWait = TimeSpan.FromSeconds(10)` applies to every lookup. */
export const IMPLICIT_WAIT = 'ImplicitWait';
/** Waits for a condition: `wait.Until(...)` of Selenium, and the `WaitFor...Async` methods of Playwright. */
export const CONDITION_WAITS: readonly string[] = ['Until'];
export const CONDITION_WAIT_PREFIX = 'WaitFor';
/** Selenium: the methods of `By`, with the strategy each one is. Null: read from the selector itself. */
export const SELENIUM_BY = 'By';
export const BY_METHODS: Readonly<Record<string, SelectorStrategy | null>> = {
  XPath: 'xpath', CssSelector: null, Id: 'id', Name: 'name', ClassName: 'class', LinkText: 'link-text', PartialLinkText: 'link-text', TagName: 'css',
};
/** Playwright calls whose first argument is a selector. */
export const SELECTOR_CALLS: Readonly<Record<string, SelectorStrategy | null>> = {
  Locator: null, FrameLocator: null, GetByRole: 'role', GetByTestId: 'test-id', GetByLabel: 'label', GetByText: 'text', GetByPlaceholder: 'other', GetByAltText: 'other', GetByTitle: 'other',
};
/** Page methods that take a selector first: `Page.ClickAsync("#buy")`. */
export const SELECTOR_ACTIONS: readonly string[] = ['ClickAsync', 'FillAsync', 'CheckAsync', 'HoverAsync', 'PressAsync', 'SelectOptionAsync', 'TextContentAsync', 'IsVisibleAsync', 'WaitForSelectorAsync'];
/** Names and types of an object that is a Playwright page. */
export const PAGE_NAMES = /^_?page$/i;
export const PAGE_TYPES: readonly string[] = ['IPage', 'IFrame'];
/** A pick by position: the `First` and `Last` properties, `Nth(2)`, and `[2]` or `ElementAt(2)` on a list of elements. */
export const POSITIONAL: Readonly<Record<string, 'nth' | 'first' | 'last'>> = { First: 'first', Last: 'last', Nth: 'nth', ElementAt: 'nth' };
/** Calls and types whose values stand for an element or a locator and are never null. */
export const LOCATOR_METHODS: readonly string[] = ['FindElement', 'Locator', 'GetByRole', 'GetByTestId', 'GetByLabel', 'GetByText', 'GetByPlaceholder', 'GetByAltText', 'GetByTitle', 'Nth', 'Filter'];
export const LOCATOR_TYPES: readonly string[] = ['IWebElement', 'ILocator'];
/** Properties and calls that give the number of something. */
export const COUNT_NAMES: readonly string[] = ['Count', 'Length', 'LongCount', 'CountAsync'];
/** Moq and NSubstitute: what makes a mock. `passthrough`: the real code still runs. */
export const MOCK_TYPE = 'Mock';
export const MOCK_FACTORIES: Readonly<Record<string, { passthrough: boolean }>> = { 'Mock.Of': { passthrough: false }, 'Substitute.For': { passthrough: false }, 'Substitute.ForPartsOf': { passthrough: true } };
export const CALL_BASE = 'CallBase';
export const MOQ_SETUPS: readonly string[] = ['Setup', 'SetupGet', 'SetupSequence'];
export const STUB_REPLIES: readonly string[] = ['Returns', 'ReturnsAsync', 'ReturnsForAnyArgs'];
export const MOQ_OBJECT = 'Object';
/** Playwright: `Page.RouteAsync("**\/*", route => route.FulfillAsync(...))` answers requests with a fake. */
export const ROUTE_METHOD = 'RouteAsync';
export const ROUTE_FULFILL = 'FulfillAsync';
export const MATCH_ALL_PATTERNS: readonly string[] = ['**/*', '**', '*'];

/** Objects made with `new` that must be given back. */
export const RESOURCE_TYPES: Readonly<Record<string, NResource['kind']>> = {
  ChromeDriver: 'driver', FirefoxDriver: 'driver', EdgeDriver: 'driver', SafariDriver: 'driver', RemoteWebDriver: 'driver', SqlConnection: 'connection',
};
/** Calls that open something, by method (on any object) or by the last two names. */
export const RESOURCE_CALLS: Readonly<Record<string, NResource['kind']>> = {
  'APIRequest.NewContextAsync': 'api-context', LaunchAsync: 'browser', NewContextAsync: 'context', NewPageAsync: 'page',
};
/** Calls that give a resource back. */
export const RELEASE_METHODS: readonly string[] = ['Quit', 'Dispose', 'DisposeAsync', 'Close', 'CloseAsync'];
/** The browser context of a Playwright test class: it is closed after each test, and the pages made from it with it. */
export const MANAGED_OWNERS: readonly string[] = ['Context'];
/** `Environment.SetEnvironmentVariable("KEY", value)` changes the process for every test after. A second write puts it back. */
export const SET_ENVIRONMENT = 'Environment.SetEnvironmentVariable';
/** HTTP calls, and what they do to the data. They count on an object whose name or type says it is an HTTP client. */
export const HTTP_METHODS: Readonly<Record<string, 'create' | 'update' | 'delete' | 'read'>> = {
  PostAsync: 'create', PostAsJsonAsync: 'create', PutAsync: 'update', PutAsJsonAsync: 'update', PatchAsync: 'update', DeleteAsync: 'delete', GetAsync: 'read', GetFromJsonAsync: 'read',
};
export const HTTP_CLIENT_NAMES = /client|http|request|api/i;
/** Calls that open a page, and calls that act on an element. */
export const NAVIGATE_METHODS: readonly string[] = ['GoToUrl', 'GotoAsync'];
export const ACTION_METHODS: readonly string[] = ['Click', 'SendKeys', 'ClickAsync', 'FillAsync'];

// ---- Cucumber step definitions (SPEC.md Section 9.4, gherkin): Reqnroll and SpecFlow ----
/** Step attributes, with the keyword each one is limited to. Reqnroll and SpecFlow match by keyword; `[StepDefinition]` takes any. */
export const STEP_ATTRIBUTES: Readonly<Record<string, 'given' | 'when' | 'then' | null>> = { Given: 'given', When: 'when', Then: 'then', StepDefinition: null };
/** The namespaces of the step attributes. */
export const STEP_NAMESPACES: readonly string[] = ['Reqnroll', 'TechTalk.SpecFlow'];
/** A pattern that starts with ^ or ends with $ is a regular expression. Else one with a `{type}` parameter is a Cucumber expression, and the rest are regular expressions, as SpecFlow read them. */
export const STEP_REGEX_START = '^';
export const STEP_REGEX_END = '$';
export const STEP_PARAMETER = /(?<!\\)\{[A-Za-z]*\}/;
/** `[When]` with no text: the method name gives the step, `When_I_add_P0_items` is "I add (.*) items", matched without case. */
export const STEP_NAME_PARAMETER = /^P\d+$/;
/** What a step body calls or throws to say it is not written yet: `ScenarioContext.Current.Pending()`, `throw new PendingStepException()`. */
export const STEP_PENDING_METHOD = 'Pending';
export const STEP_PENDING_EXCEPTION = 'PendingStepException';
/** A file that may define steps or hold their hooks. */
export const STEP_CODE_HINT = /\[\s*(?:Binding|Given|When|Then|StepDefinition|BeforeScenario|AfterScenario)\b/;
