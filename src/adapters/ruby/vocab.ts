// Ruby vocabulary: RSpec, rspec-mocks and Capybara (SPEC.md Section 9.4). Every name here is
// data, and the adapter test checks that each one appears in a golden fixture.
import type { AssertionKind, Modifier, NHook, NResource, SelectorStrategy } from '../../model/types.js';

/** Methods that open an example group, and the modifier each one gives. `RSpec.describe` and plain `describe` both count. */
export const GROUP_METHODS: Readonly<Record<string, Modifier | null>> = {
  describe: null, context: null, feature: null, example_group: null,
  fdescribe: 'only', fcontext: 'only', ffeature: 'only', xdescribe: 'skip', xcontext: 'skip', xfeature: 'skip',
};
/** Groups whose examples run where another group includes them. They are suites of the file that defines them. */
export const SHARED_GROUP_METHODS = ['shared_examples', 'shared_examples_for', 'shared_context'] as const;

/**
 * Methods that define an example, and the modifier each one gives. `skip` and `pending` define a
 * skipped or an expected-to-fail example at group level; inside an example they are calls.
 * `scenario`, `fscenario` and `xscenario` come from Capybara, `its` from rspec-its.
 */
export const EXAMPLE_METHODS: Readonly<Record<string, Modifier | null>> = {
  it: null, specify: null, example: null, scenario: null, its: null,
  fit: 'only', fspecify: 'only', fexample: 'only', fscenario: 'only', focus: 'only',
  xit: 'skip', xspecify: 'skip', xexample: 'skip', xscenario: 'skip', skip: 'skip', pending: 'xfail',
};

/** Hooks, with `background` from Capybara. The first argument picks the scope: none, `:each` or `:example` run around every example. */
export const HOOK_METHODS: Readonly<Record<string, 'before' | 'after' | 'around'>> = {
  before: 'before', prepend_before: 'before', append_before: 'before', background: 'before',
  after: 'after', prepend_after: 'after', append_after: 'after', around: 'around',
};
export const HOOK_SCOPES: Readonly<Record<string, 'each' | 'all' | 'suite'>> = { each: 'each', example: 'each', all: 'all', context: 'all', suite: 'suite' };
export const HOOK_KINDS: Readonly<Record<string, NHook['kind']>> = {
  'before each': 'beforeEach', 'before all': 'beforeAll', 'before suite': 'beforeAll',
  'after each': 'afterEach', 'after all': 'afterAll', 'after suite': 'afterAll', 'around each': 'beforeEach',
};

/** Memoized helpers. Their blocks tell which names hold a double and which hold the object under test. */
export const LET_METHODS = ['let', 'let!', 'subject', 'subject!', 'given', 'given!'] as const;
export const SUBJECT_METHODS = ['subject', 'subject!'] as const;
/** Names that stand for the object under test inside an example. */
export const SUBJECT_REFERENCES = ['subject', 'described_class'] as const;

/** Metadata keys. A value that is not a literal makes the skip a condition. */
export const FOCUS_METADATA = 'focus';
export const SKIP_METADATA = 'skip';
export const PENDING_METADATA = 'pending';
/** RSpec runs the example only when `if:` is truthy or `unless:` is falsy. */
export const CONDITION_METADATA = ['if', 'unless'] as const;

/** Inside an example: skip the rest, or run it and expect it to fail. */
export const SKIP_CALL = 'skip';
export const PENDING_CALL = 'pending';

/** How an expectation starts, and the methods that finish it with a matcher. */
export const EXPECT_METHODS = ['expect', 'expect_any_instance_of'] as const;
export const IMPLICIT_SUBJECT = ['is_expected', 'should', 'should_not'] as const;
export const POSITIVE = ['to', 'should'] as const;
export const NEGATIVE = ['not_to', 'to_not', 'should_not'] as const;

/** Built-in matchers and the kind of check each one is. Any other `be_x` is a predicate (`be_valid` calls `valid?`). */
export const MATCHERS: Readonly<Record<string, AssertionKind>> = {
  eq: 'equality', eql: 'equality', equal: 'equality', be: 'equality', match_array: 'equality', contain_exactly: 'equality', be_within: 'equality',
  be_truthy: 'truthiness', be_falsey: 'truthiness', be_falsy: 'truthiness', be_nil: 'nullness',
  be_between: 'comparison', be_positive: 'comparison', be_negative: 'comparison', be_zero: 'equality',
  include: 'contains', start_with: 'contains', end_with: 'contains', match: 'other', have_attributes: 'other', all: 'other', satisfy: 'other', change: 'other', output: 'other',
  be_a: 'type', be_an: 'type', be_kind_of: 'type', be_a_kind_of: 'type', be_instance_of: 'type', be_an_instance_of: 'type', respond_to: 'type',
  raise_error: 'throws', raise_exception: 'throws', throw_symbol: 'throws',
  receive: 'mock-call', have_received: 'mock-call', receive_messages: 'mock-call', receive_message_chain: 'mock-call',
  have_http_status: 'status', match_snapshot: 'snapshot',
};
/** `be_positive` is `> 0` and `be_negative` is `< 0`. */
export const SIGN_MATCHERS: Readonly<Record<string, '>' | '<'>> = { be_positive: '>', be_negative: '<' };
/** `be > 0`: the operator after `be` makes a comparison. `==` makes an equality. */
export const BE_OPERATORS = ['>', '>=', '<', '<=', '=='] as const;

/** Capybara matchers. All wait for the page and fail when it does not match. `have_no_x` is the negated form. */
export const CAPYBARA_MATCHERS = [
  'have_content', 'have_text', 'have_css', 'have_selector', 'have_xpath', 'have_link', 'have_button', 'have_field',
  'have_checked_field', 'have_unchecked_field', 'have_select', 'have_table', 'have_title', 'have_current_path',
] as const;
/** Capybara assertions called on the page. They raise Capybara::ExpectationNotMet, which is a StandardError. */
export const CAPYBARA_ASSERTIONS = ['assert_text', 'assert_content', 'assert_selector', 'assert_css', 'assert_xpath', 'assert_current_path', 'assert_title'] as const;
export const NEGATED_PREFIXES = ['have_no_', 'assert_no_'] as const;

/** Methods that read a count: `expect(items.size).to be >= 0` cannot fail. */
export const COUNT_METHODS = ['size', 'length', 'count'] as const;
/** `expect(response.status).to eq(404)`: a status check on a response object. */
export const RESPONSE_NAMES = ['response', 'last_response'] as const;
export const STATUS_READERS = ['status', 'code'] as const;
/** Rack status names for `have_http_status(:created)`. */
export const STATUS_SYMBOLS: Readonly<Record<string, number>> = {
  ok: 200, created: 201, accepted: 202, no_content: 204, found: 302, bad_request: 400, unauthorized: 401, forbidden: 403,
  not_found: 404, conflict: 409, unprocessable_entity: 422, unprocessable_content: 422, internal_server_error: 500,
};

/** A block passed to these runs once per item, or not at all. An assertion inside it is guarded. */
export const ITERATORS = [
  'each', 'each_with_index', 'each_with_object', 'each_pair', 'each_slice', 'map', 'flat_map', 'select', 'filter', 'reject',
  'find', 'detect', 'times', 'upto', 'downto', 'step', 'loop',
] as const;

/** Exception classes whose rescue catches a failed RSpec or Minitest expectation: they are not StandardErrors. */
export const ASSERTION_FAILURES = [
  'Exception', 'RSpec::Expectations::ExpectationNotMetError', 'RSpec::Expectations::MultipleExpectationsNotMetError',
  'RSpec::Mocks::MockExpectationError', 'Minitest::Assertion',
] as const;
/** Classes that catch a failed Capybara assertion (Capybara::ExpectationNotMet). A bare `rescue` is StandardError. */
export const CAPYBARA_FAILURES = ['StandardError', 'Capybara::CapybaraError', 'Capybara::ElementNotFound', 'Capybara::ExpectationNotMet'] as const;
export const BARE_RESCUE = 'StandardError';
/** In a rescue clause, these send the error on or run the block again. */
export const RETHROWS = ['raise', 'fail', 'retry'] as const;
/** After these, the rest of the statement list never runs. */
export const STOPS = ['return', 'next', 'raise', 'fail'] as const;

/** A fixed sleep, in seconds. `implicit_wait=` sets the Selenium implicit wait in seconds. */
export const SLEEP_METHODS = ['sleep'] as const;
export const IMPLICIT_WAIT_SETTER = 'implicit_wait';

/** Capybara finders and matchers that take a selector. Without a selector type the selector is CSS. */
export const CAPYBARA_FINDERS = [
  'find', 'find_all', 'all', 'first', 'within', 'within_element', 'has_css?', 'has_selector?', 'has_xpath?',
  'have_css', 'have_selector', 'have_xpath', 'have_no_css', 'have_no_selector', 'have_no_xpath', 'assert_selector', 'assert_css', 'assert_xpath',
] as const;
/** Selector types of Capybara and locator types of Selenium, and the strategy of each. */
export const SELECTOR_TYPES: Readonly<Record<string, SelectorStrategy>> = {
  css: 'css', xpath: 'xpath', id: 'id', class: 'class', class_name: 'class', name: 'name', link: 'link-text', link_text: 'link-text',
  partial_link_text: 'link-text', tag_name: 'other', button: 'label', field: 'label', fillable_field: 'label', link_or_button: 'text',
};
export const SELENIUM_FINDERS = ['find_element', 'find_elements'] as const;

/** rspec-mocks. `allow` stubs, `expect ... to receive` also checks the call. The replies make a stub give a fixed answer. */
export const STUB_ROOTS = ['allow', 'allow_any_instance_of'] as const;
export const REPLIES = ['and_return', 'and_raise', 'and_throw', 'and_yield', 'and_invoke'] as const;
export const CALLS_ORIGINAL = ['and_call_original', 'and_wrap_original'] as const;
export const DOUBLES: Readonly<Record<string, 'object' | 'class'>> = {
  double: 'object', instance_double: 'object', object_double: 'object', spy: 'object', instance_spy: 'object', object_spy: 'object',
  class_double: 'class', class_spy: 'class',
};
/** WebMock. `stub_request(:any, /.*\/)` answers every request. */
export const NETWORK_STUB = 'stub_request';
export const ANY_METHOD = 'any';

/** Things a test takes hold of, how each is given back, and the methods that give it back. */
export const RESOURCES: ReadonlyArray<{ call: string; kind: NResource['kind']; blockReleases: boolean }> = [
  { call: 'Selenium::WebDriver.for', kind: 'driver', blockReleases: false },
  { call: 'Timecop.freeze', kind: 'fake-timers', blockReleases: true },
  { call: 'Timecop.travel', kind: 'fake-timers', blockReleases: true },
  { call: 'Tempfile.new', kind: 'file', blockReleases: false },
  { call: 'Tempfile.create', kind: 'file', blockReleases: true },
  { call: 'File.open', kind: 'file', blockReleases: true },
];
export const RELEASE_METHODS = ['quit', 'close', 'close!', 'unlink', 'delete'] as const;
export const TIME_RELEASE = 'Timecop.return';
export const ENV_CONSTANT = 'ENV';

/** Rack::Test and request specs: a call with a path that changes data on the server. */
export const HTTP_WRITES: Readonly<Record<string, 'create' | 'update' | 'delete'>> = { post: 'create', put: 'update', patch: 'update', delete: 'delete' };

/** Requires that load a test library, not code of the project. */
export const FRAMEWORK_REQUIRES = ['spec_helper', 'rails_helper', 'rspec', 'capybara', 'selenium-webdriver', 'rack/test', 'webmock', 'timecop', 'climate_control'] as const;
/** Text that shows a file uses Capybara or Selenium. */
export const FILE_MARKERS: Readonly<Record<'capybara' | 'selenium', RegExp>> = {
  capybara: /\b(?:Capybara|feature|scenario|visit|page\.|have_content|have_css|click_on|click_button|fill_in)\b/,
  selenium: /\bSelenium::WebDriver\b|\bfind_elements?\b/,
};

// ---- Cucumber step definitions (SPEC.md Section 9.4, gherkin): Cucumber-Ruby ----
/** Methods that define a step: `Given('...') do ... end`, `When(/.../) do |x| ... end`. They match a step of any keyword. */
export const STEP_DEFINERS = ['Given', 'When', 'Then', 'And', 'But', 'Step'] as const;
/** `pending` in a step body: the step is not written yet. */
export const STEP_PENDING = 'pending';
/** Minitest assertions, which Cucumber-Ruby steps use with `World(Minitest::Assertions)`: `assert`, `assert_equal`, `refute_nil`. */
export const STEP_ASSERTIONS = /^(?:assert|refute)(?:_[a-z_]+)?$/;
/** Cucumber-Ruby loads every Ruby file under `features/`: steps, `support/env.rb`, hooks and page objects. */
export const STEP_FOLDER = 'features';
/** Outside `features/`, a file that may define steps or hold their hooks and world. */
export const STEP_CODE_HINT = /^\s*(?:(?:Given|When|Then|And|But|Step)\s*[(/'"]|World\s*\(|(?:Before|After|Around)\b)/m;
