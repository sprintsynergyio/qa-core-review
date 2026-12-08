// The PHP vocabulary (SPEC.md Section 9.4), as data. Every name the php adapter knows about
// PHPUnit, its mocks, Mockery, Prophecy, Laravel's test helpers, php-webdriver, Laravel Dusk and
// Symfony Panther is in a table here, not in the code that reads the syntax tree. The adapter
// test checks that each entry appears in a golden fixture. Names are matched as written in code,
// without a namespace: `PHPUnit\Framework\Attributes\Test` is `Test`.
import type { AssertionKind, ComparisonOperator, NHook, NResource, SelectorStrategy } from '../../model/types.js';

// Which methods are tests and hooks.

/** PHPUnit runs public methods whose name starts with this. */
export const TEST_PREFIX = 'test';
/** Attributes and docblock tags that make a method a test. */
export const TEST_ATTRIBUTES: readonly string[] = ['Test'];
export const TEST_TAGS: readonly string[] = ['test'];
/** Setup and teardown, by method name, by attribute and by docblock tag. */
export const HOOK_METHODS: Readonly<Record<string, NHook['kind']>> = {
  setUp: 'beforeEach', tearDown: 'afterEach', setUpBeforeClass: 'beforeAll', tearDownAfterClass: 'afterAll',
};
export const HOOK_ATTRIBUTES: Readonly<Record<string, NHook['kind']>> = { Before: 'beforeEach', After: 'afterEach', BeforeClass: 'beforeAll', AfterClass: 'afterAll' };
export const HOOK_TAGS: Readonly<Record<string, NHook['kind']>> = { before: 'beforeEach', after: 'afterEach', beforeClass: 'beforeAll', afterClass: 'afterAll' };
/** `#[DataProvider('cases')]` and `@dataProvider cases`: the cases come from a method. `#[TestWith([1, 2])]` and `@testWith`: one case each. */
export const PROVIDER_ATTRIBUTES: readonly string[] = ['DataProvider', 'DataProviderExternal'];
export const PROVIDER_TAG = 'dataProvider';
export const CASE_ATTRIBUTES: readonly string[] = ['TestWith', 'TestWithJson'];
export const CASE_TAG = 'testWith';
/** `#[TestDox('...')]` and `@testdox ...`: the title of a test, in place of the method name. */
export const TITLE_ATTRIBUTE = 'TestDox';
export const TITLE_TAG = 'testdox';
/** Attributes and tags that run a test only where something holds: a skip with a condition. */
export const CONDITION_ATTRIBUTES: readonly string[] = [
  'RequiresPhp', 'RequiresPhpExtension', 'RequiresOperatingSystem', 'RequiresOperatingSystemFamily', 'RequiresFunction', 'RequiresMethod', 'RequiresSetting', 'RequiresPhpunit',
];
export const CONDITION_TAG = 'requires';
/** The class under test: `#[CoversClass(Cart::class)]`, `@covers \Shop\Cart`, `@coversDefaultClass \Shop\Cart`. */
export const COVERS_ATTRIBUTES: readonly string[] = ['CoversClass'];
export const COVERS_TAGS: readonly string[] = ['covers', 'coversDefaultClass'];
/** PHPUnit 9 and older: `@expectedException InvalidArgumentException` on the test. */
export const EXPECTED_EXCEPTION_TAG = 'expectedException';
/** A class named like this tests the class with the rest of the name: `CartServiceTest` tests `CartService`. */
export const TEST_CLASS_SUFFIX = 'Test';
/** A mock of `CartInterface` in `CartTest` is a mock of the class under test. */
export const INTERFACE_SUFFIXES: readonly string[] = ['Interface', 'Contract'];

/** Files of other runners that this adapter does not review: Pest test functions, and Codeception Cest classes. They are listed for LLM review. */
export const PEST_FUNCTIONS: readonly string[] = ['it', 'test', 'describe'];
export const CODECEPTION_CLASS_SUFFIXES: readonly string[] = ['Cest', 'Cept'];
export const CODECEPTION_ACTORS = /^\w+Tester$/;

/** Namespaces whose `use` proves a library in a file. */
export const LIBRARY_NAMESPACES: Readonly<Record<string, 'selenium'>> = { 'Facebook\\WebDriver': 'selenium', 'Symfony\\Component\\Panther': 'selenium', 'Laravel\\Dusk': 'selenium' };
/** Namespaces of test frameworks and tools: a `use` of them is a framework import. */
export const FRAMEWORK_NAMESPACES: readonly string[] = [
  'PHPUnit', 'Mockery', 'Prophecy', 'Illuminate', 'Laravel', 'Symfony', 'Facebook', 'Spatie\\Snapshots', 'Tests\\TestCase', 'Tests\\DuskTestCase',
];
/** Laravel traits that reset the database after each test, so the data a test makes is removed. */
export const DATABASE_RESET_TRAITS: readonly string[] = ['RefreshDatabase', 'LazilyRefreshDatabase', 'DatabaseTransactions', 'DatabaseMigrations', 'DatabaseTruncation'];

// What a body checks.

export interface Check { kind: AssertionKind; negated?: true; operator?: ComparisonOperator }
const check = (kind: AssertionKind, more: Omit<Check, 'kind'> = {}): Check => ({ kind, ...more });
const NOT = { negated: true } as const;

/** Where PHPUnit's assertions are called: on `$this`, `self::`, `static::` (no owner), or on these classes. */
export const ASSERT_CLASSES: readonly string[] = ['Assert', 'TestCase'];
/**
 * PHPUnit's assertions. `operands: 2` takes the expected value first and the actual value second, like
 * `assertSame($expected, $actual)` and `assertGreaterThan($limit, $actual)` (which checks `$actual > $limit`).
 */
export const ASSERT_METHODS: Readonly<Record<string, Check & { operands: 1 | 2 }>> = {
  assertEquals: { kind: 'equality', operands: 2 }, assertSame: { kind: 'equality', operands: 2 }, assertEqualsWithDelta: { kind: 'equality', operands: 2 },
  assertEqualsCanonicalizing: { kind: 'equality', operands: 2 }, assertEqualsIgnoringCase: { kind: 'equality', operands: 2 },
  assertJsonStringEqualsJsonString: { kind: 'equality', operands: 2 }, assertStringEqualsFile: { kind: 'equality', operands: 2 },
  assertNotEquals: { kind: 'equality', operands: 2, ...NOT }, assertNotSame: { kind: 'equality', operands: 2, ...NOT },
  assertTrue: { kind: 'truthiness', operands: 1 }, assertFalse: { kind: 'truthiness', operands: 1, ...NOT },
  assertNull: { kind: 'nullness', operands: 1 }, assertNotNull: { kind: 'nullness', operands: 1, ...NOT },
  assertEmpty: { kind: 'count', operands: 1 }, assertNotEmpty: { kind: 'count', operands: 1, ...NOT },
  assertCount: { kind: 'count', operands: 2 }, assertNotCount: { kind: 'count', operands: 2, ...NOT }, assertSameSize: { kind: 'count', operands: 2 },
  assertContains: { kind: 'contains', operands: 2 }, assertContainsEquals: { kind: 'contains', operands: 2 }, assertNotContains: { kind: 'contains', operands: 2, ...NOT },
  assertArrayHasKey: { kind: 'contains', operands: 2 }, assertArrayNotHasKey: { kind: 'contains', operands: 2, ...NOT },
  assertStringContainsString: { kind: 'contains', operands: 2 }, assertStringContainsStringIgnoringCase: { kind: 'contains', operands: 2 },
  assertStringNotContainsString: { kind: 'contains', operands: 2, ...NOT }, assertStringStartsWith: { kind: 'contains', operands: 2 },
  assertStringEndsWith: { kind: 'contains', operands: 2 }, assertMatchesRegularExpression: { kind: 'contains', operands: 2 },
  assertDoesNotMatchRegularExpression: { kind: 'contains', operands: 2, ...NOT }, assertObjectHasProperty: { kind: 'contains', operands: 2 },
  assertGreaterThan: { kind: 'comparison', operands: 2, operator: '>' }, assertGreaterThanOrEqual: { kind: 'comparison', operands: 2, operator: '>=' },
  assertLessThan: { kind: 'comparison', operands: 2, operator: '<' }, assertLessThanOrEqual: { kind: 'comparison', operands: 2, operator: '<=' },
  assertInstanceOf: { kind: 'type', operands: 2 }, assertNotInstanceOf: { kind: 'type', operands: 2, ...NOT },
  assertIsArray: { kind: 'type', operands: 1 }, assertIsString: { kind: 'type', operands: 1 }, assertIsInt: { kind: 'type', operands: 1 },
  assertIsBool: { kind: 'type', operands: 1 }, assertIsFloat: { kind: 'type', operands: 1 }, assertIsCallable: { kind: 'type', operands: 1 },
  assertMatchesSnapshot: { kind: 'snapshot', operands: 1 }, assertMatchesJsonSnapshot: { kind: 'snapshot', operands: 1 },
  assertMatchesHtmlSnapshot: { kind: 'snapshot', operands: 1 }, assertMatchesTextSnapshot: { kind: 'snapshot', operands: 1 },
  assertMatchesXmlSnapshot: { kind: 'snapshot', operands: 1 }, assertMatchesImageSnapshot: { kind: 'visual', operands: 1 },
  assertResponseIsSuccessful: { kind: 'status', operands: 1 }, assertResponseStatusCodeSame: { kind: 'status', operands: 1 },
};
/** `$this->assertThat($value, $this->equalTo(3))`: the constraint methods and what they check. `logicalNot` turns the one inside around. */
export const THAT_METHOD = 'assertThat';
export const CONSTRAINTS: Readonly<Record<string, Check>> = {
  equalTo: check('equality'), identicalTo: check('equality'), isTrue: check('truthiness'), isFalse: check('truthiness', NOT), isNull: check('nullness'),
  isEmpty: check('count'), countOf: check('count'), greaterThan: check('comparison', { operator: '>' }), greaterThanOrEqual: check('comparison', { operator: '>=' }),
  lessThan: check('comparison', { operator: '<' }), lessThanOrEqual: check('comparison', { operator: '<=' }), stringContains: check('contains'),
  arrayHasKey: check('contains'), containsEqual: check('contains'), matchesRegularExpression: check('contains'), isInstanceOf: check('type'), isType: check('type'),
};
export const CONSTRAINT_NOT = 'logicalNot';
/** `$this->fail('why')` fails the test. */
export const FAIL_METHOD = 'fail';
/** `$this->expectException(X::class)` and its kin: the test passes only when the code throws, or raises a PHP error, warning or deprecation. */
export const EXPECT_EXCEPTION_METHODS: readonly string[] = [
  'expectException', 'expectExceptionMessage', 'expectExceptionCode', 'expectExceptionMessageMatches', 'expectExceptionObject', 'expectError', 'expectWarning', 'expectNotice',
  'expectDeprecation', 'expectUserDeprecationMessage',
];
/** `$this->expectOutputString('x')`: the test fails when the code prints something else. */
export const EXPECT_OUTPUT_METHODS: readonly string[] = ['expectOutputString', 'expectOutputRegex'];
/** The test says it checks only that nothing throws: `expectNotToPerformAssertions()`, `addToAssertionCount(1)` and `#[DoesNotPerformAssertions]`. */
export const NO_ASSERTIONS_METHODS: readonly string[] = ['expectNotToPerformAssertions', 'addToAssertionCount'];
export const NO_ASSERTIONS_ATTRIBUTE = 'DoesNotPerformAssertions';
export const NO_ASSERTIONS_TAG = 'doesNotPerformAssertions';
/** Calls that end a test without a failure. `todo`: the test is not finished. */
export const SKIP_METHODS: Readonly<Record<string, { todo: boolean }>> = { markTestSkipped: { todo: false }, markTestIncomplete: { todo: true } };
/** A method named like this is an assertion by its name, on `$this` or on any object: Laravel's `$response->assertOk()`, Dusk's `$browser->assertSee(...)`. */
export const ASSERT_NAME = /^assert[A-Z]/;
/** Laravel and Symfony response checks with the status code each one means. `assertStatus(404)` names its code. */
export const STATUS_ASSERTIONS: Readonly<Record<string, number | null>> = {
  assertStatus: null, assertOk: 200, assertCreated: 201, assertAccepted: 202, assertNoContent: 204, assertFound: 302, assertRedirect: 302,
  assertBadRequest: 400, assertUnauthorized: 401, assertForbidden: 403, assertNotFound: 404, assertConflict: 409, assertUnprocessable: 422,
  assertTooManyRequests: 429, assertInternalServerError: 500, assertServiceUnavailable: 503, assertClientError: 400, assertServerError: 500, assertSuccessful: 200,
};
/** Laravel console tests and old Laravel mocks: `$this->artisan('x')->expectsOutput('Done')` fails when the output is missing. */
export const LARAVEL_EXPECTATIONS: readonly string[] = [
  'expectsOutput', 'expectsOutputToContain', 'doesntExpectOutput', 'doesntExpectOutputToContain', 'expectsTable', 'expectsQuestion', 'expectsConfirmation', 'expectsChoice',
  'expectsJobs', 'doesntExpectJobs', 'expectsEvents', 'doesntExpectEvents',
];
/** Codeception: methods of the tester (`$this->tester`, `$I`) named like this are checks: `$I->seeInDatabase(...)`, `$this->tester->dontSee(...)`. */
export const CODECEPTION_CHECK = /^(see|dontSee|canSee|cantSee)([A-Z]\w*)?$/;
export const CODECEPTION_TESTERS = /^(this\.)?(tester|I)$/;
/** Laravel fakes: `Mail::assertSent(...)` checks what was sent through a fake, which is a check on calls. */
export const FAKE_FACADES: readonly string[] = ['Mail', 'Queue', 'Event', 'Notification', 'Bus', 'Http'];

/** PHPUnit mocks: `$mock->expects($this->once())->method('send')`. `any` checks nothing; `never` means the call must not happen. */
export const EXPECTS = 'expects';
export const INVOCATION_COUNTS: Readonly<Record<string, { checks: boolean; negated?: true }>> = {
  once: { checks: true }, exactly: { checks: true }, atLeastOnce: { checks: true }, atLeast: { checks: true }, atMost: { checks: true }, never: { checks: true, negated: true }, any: { checks: false },
};
/** Mockery: `shouldReceive('x')` is a check only with a count; `shouldHaveReceived` checks a spy. Mockery's `expects('x')` is `shouldReceive('x')->once()`. */
export const MOCKERY_RECEIVE = 'shouldReceive';
export const MOCKERY_CHECKS: Readonly<Record<string, { negated?: true }>> = { shouldNotReceive: NOT, shouldHaveReceived: {}, shouldNotHaveReceived: NOT };
export const MOCKERY_COUNTS: Readonly<Record<string, { negated?: true }>> = { once: {}, twice: {}, times: {}, atLeast: {}, atMost: {}, between: {}, never: NOT };
/** Prophecy: `$repo->save($order)->shouldBeCalled()`. */
export const PROPHECY_CHECKS: Readonly<Record<string, { negated?: true }>> = {
  shouldBeCalled: {}, shouldBeCalledOnce: {}, shouldBeCalledTimes: {}, shouldNotBeCalled: NOT, shouldHaveBeenCalled: {}, shouldNotHaveBeenCalled: NOT,
};

/** Lambdas given to these always run, so a check inside them is not conditional: Dusk's `$this->browse(function ($browser) {...})`. */
export const ALWAYS_RUN_CALLS: readonly string[] = ['browse', 'tap', 'within', 'with'];
/** What a `catch` has to name to catch a failed assertion. PHPUnit's `AssertionFailedError` extends `PHPUnit\Framework\Exception`, a `RuntimeException`. */
export const ASSERTION_EXCEPTIONS: readonly string[] = [
  'Exception', 'Throwable', 'RuntimeException', 'PHPUnit\\Framework\\Exception', 'PHPUnit\\Framework\\AssertionFailedError', 'PHPUnit\\Framework\\ExpectationFailedException',
];
/** Statements after which nothing in the same block runs. `fail()`, `markTestSkipped()` and `markTestIncomplete()` throw, and end the block too. */
export const TERMINATORS: readonly string[] = ['return_statement', 'break_statement', 'continue_statement', 'exit_statement'];

// What a body does: waits, selectors, mocks, resources.

/** Functions that sleep, with what one unit of their number is in milliseconds. */
export const FIXED_SLEEPS: Readonly<Record<string, number | null>> = { sleep: 1000, usleep: 0.001, time_nanosleep: null, time_sleep_until: null };
/** Dusk: `$browser->pause(1000)` waits a fixed time, in milliseconds. */
export const PAUSE_METHOD = 'pause';
/** php-webdriver: `$driver->wait(10)->until(...)`. Dusk and Panther: `waitFor...` and `waitUntil...`. */
export const CONDITION_WAITS: readonly string[] = ['until'];
export const CONDITION_WAIT_PREFIXES: readonly string[] = ['waitFor', 'waitUntil'];
/** php-webdriver: `$driver->manage()->timeouts()->implicitlyWait(10)` applies to every lookup, in seconds. */
export const IMPLICIT_WAIT = 'implicitlyWait';
/** php-webdriver: the methods of `WebDriverBy` with the strategy of each. Null: read from the selector itself. */
export const WEBDRIVER_BY = 'WebDriverBy';
export const BY_METHODS: Readonly<Record<string, SelectorStrategy | null>> = {
  xpath: 'xpath', cssSelector: null, id: 'id', name: 'name', className: 'class', linkText: 'link-text', partialLinkText: 'link-text', tagName: 'css',
};
/** Symfony DomCrawler and Panther: `$crawler->filter('.item')`, `$crawler->filterXPath('//li')`. */
export const CRAWLER_METHODS: Readonly<Record<string, SelectorStrategy | null>> = { filter: null, filterXPath: 'xpath' };
/** Laravel Dusk: browser methods whose first argument is a selector. `@name` is a `dusk` attribute, a test id. */
export const DUSK_SELECTOR_METHODS: readonly string[] = [
  'click', 'waitFor', 'waitUntilMissing', 'assertVisible', 'assertPresent', 'assertMissing', 'assertSeeIn', 'assertDontSeeIn', 'within', 'with', 'element', 'elements', 'value', 'text',
];
export const DUSK_TEST_ID = '@';
/** Names and types of an object that is a Dusk browser or a Panther client. */
export const BROWSER_NAMES = /^(browser|client|crawler)$/i;
export const BROWSER_TYPES: readonly string[] = ['Browser', 'Client', 'Crawler', 'PantherClient'];
/** A pick by position: `->eq(2)`, `->first()`, `->last()` on a crawler, and `[2]` on a list of elements. */
export const POSITIONAL: Readonly<Record<string, 'nth' | 'first' | 'last'>> = { eq: 'nth', first: 'first', last: 'last' };
/** Calls whose result stands for an element or a list of them. */
export const LOCATOR_METHODS: readonly string[] = ['findElement', 'findElements', 'filter', 'filterXPath', 'element', 'elements'];
/** Calls and functions that give the number of something. */
export const COUNT_FUNCTIONS: readonly string[] = ['count', 'sizeof', 'iterator_count'];
export const COUNT_METHODS: readonly string[] = ['count'];

/** PHPUnit, Prophecy and Laravel calls on the test case that make a mock. `passthrough`: the real code still runs. */
export const MOCK_METHODS: Readonly<Record<string, { passthrough: boolean }>> = {
  createMock: { passthrough: false }, createStub: { passthrough: false }, createConfiguredMock: { passthrough: false }, getMockBuilder: { passthrough: false },
  createPartialMock: { passthrough: true }, getMockForAbstractClass: { passthrough: true }, createTestProxy: { passthrough: true }, prophesize: { passthrough: false },
  mock: { passthrough: false }, partialMock: { passthrough: true }, spy: { passthrough: true },
};
/** Types that say a property or a parameter holds a mock: `private OrderRepository&MockObject $orders`. */
export const MOCK_TYPES: readonly string[] = ['MockObject', 'Stub', 'MockInterface', 'LegacyMockInterface', 'ObjectProphecy'];
/** Mockery: `Mockery::mock(Cart::class)` and `Mockery::spy(...)`. `makePartial()` and `passthru()` keep the real code. */
export const MOCKERY_CLASS = 'Mockery';
export const MOCKERY_FACTORIES: Readonly<Record<string, { passthrough: boolean }>> = { mock: { passthrough: false }, spy: { passthrough: true }, namedMock: { passthrough: false } };
export const PARTIAL_LINKS: readonly string[] = ['makePartial', 'passthru', 'onlyMethods'];
/** Calls that give a stubbed method a reply: PHPUnit `willReturn`, Mockery `andReturn`, Prophecy `willReturn`. */
export const STUB_METHOD = 'method';
export const STUB_REPLIES: readonly string[] = [
  'willReturn', 'willReturnMap', 'willReturnCallback', 'willReturnSelf', 'willReturnArgument', 'willReturnOnConsecutiveCalls', 'andReturn', 'andReturns', 'andReturnUsing', 'andReturnValues',
];
export const MOCKERY_STUBS: readonly string[] = ['shouldReceive', 'allows'];
/** Laravel: `Http::fake()` answers every request; `Http::fake(['api.example.test/*' => ...])` only some. */
export const HTTP_FAKE = 'Http';
export const FAKE_METHODS: readonly string[] = ['fake', 'fakeSequence'];
export const MATCH_ALL_PATTERNS: readonly string[] = ['*', '**', '*/*'];

/** Calls that start something that must be given back, by the last two names. */
export const RESOURCE_CALLS: Readonly<Record<string, NResource['kind']>> = {
  'RemoteWebDriver.create': 'driver', 'ChromeDriver.start': 'driver', 'Client.createChromeClient': 'driver', 'Client.createFirefoxClient': 'driver',
};
/** Panther clients made by the test case are closed by it. */
export const MANAGED_CALLS: readonly string[] = ['createPantherClient', 'createHttpBrowserClient'];
/** Calls that give a resource back. */
export const RELEASE_METHODS: readonly string[] = ['quit', 'close'];
/** `putenv('KEY=value')` changes the process for every test after. `putenv('KEY')` takes it out again. */
export const SET_ENVIRONMENT = 'putenv';
export const ENVIRONMENT_ARRAYS: readonly string[] = ['_ENV', '_SERVER'];
/** Handlers that stay in place until they are taken back. */
export const GLOBAL_SETTERS: Readonly<Record<string, string>> = { set_error_handler: 'restore_error_handler', set_exception_handler: 'restore_exception_handler' };
/** Files that stay open until they are closed. */
export const FILE_OPEN: Readonly<Record<string, string>> = { fopen: 'fclose' };

/** Laravel's test client and HTTP clients: what each call does to the data. */
export const HTTP_METHODS: Readonly<Record<string, 'create' | 'update' | 'delete' | 'read'>> = {
  get: 'read', getJson: 'read', post: 'create', postJson: 'create', put: 'update', putJson: 'update', patch: 'update', patchJson: 'update', delete: 'delete', deleteJson: 'delete',
};
export const HTTP_VERBS: Readonly<Record<string, 'create' | 'update' | 'delete' | 'read'>> = { GET: 'read', POST: 'create', PUT: 'update', PATCH: 'update', DELETE: 'delete' };
export const REQUEST_METHOD = 'request';
export const HTTP_CLIENT_NAMES = /client|http|api/i;
/** Calls that open a page, and calls that act on an element. */
export const NAVIGATE_METHODS: readonly string[] = ['visit', 'navigate'];
export const ACTION_METHODS: readonly string[] = ['click', 'sendKeys', 'type', 'press', 'clickLink', 'submitForm'];
