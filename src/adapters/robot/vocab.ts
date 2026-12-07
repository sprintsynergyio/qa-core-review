// Robot Framework vocabulary (SPEC.md Section 9.4). Every name here is data, and the
// adapter test checks that each one appears in a golden fixture. Names are matched the way
// Robot matches keywords: case, spaces and underscores do not count, and a library prefix
// (`BuiltIn.`) or a BDD prefix (`Given`) is dropped.

/** Section names, singular and plural, and what each section holds. Any other name is an error in Robot. */
export const SECTIONS: Readonly<Record<string, 'tests' | 'keywords' | 'settings' | 'other'>> = {
  'Test Case': 'tests', 'Test Cases': 'tests', Task: 'tests', Tasks: 'tests',
  Keyword: 'keywords', Keywords: 'keywords', Setting: 'settings', Settings: 'settings',
  Variable: 'other', Variables: 'other', Comment: 'other', Comments: 'other',
};

/** Prefixes Robot drops from a step before it looks up the keyword. */
export const BDD_PREFIXES = ['Given', 'When', 'Then', 'And', 'But'] as const;

/**
 * Keywords that check something, with the number of arguments the check needs. Any other keyword
 * whose name has the word "should" is a check too, with no argument count known.
 */
export const ASSERTION_KEYWORDS: Readonly<Record<string, number>> = {
  'Should Be Equal': 2, 'Should Be Equal As Strings': 2, 'Should Be Equal As Numbers': 2, 'Should Be Equal As Integers': 2,
  'Should Not Be Equal': 2, 'Should Be': 2, 'Should Not Be': 2, 'Should Contain': 2, 'Should Not Contain': 2,
  'Should Start With': 2, 'Should End With': 2, 'Should Match': 2, 'Should Match Regexp': 2,
  'Should Be True': 1, 'Should Not Be True': 1, 'Should Be Empty': 1, 'Should Not Be Empty': 1,
  'Length Should Be': 2, 'Lists Should Be Equal': 2, 'Dictionary Should Contain Key': 2,
  'Element Should Be Visible': 1, 'Element Should Not Be Visible': 1, 'Element Should Contain': 2,
  'Element Text Should Be': 2, 'Textfield Value Should Be': 2, 'Page Should Contain': 1, 'Page Should Contain Element': 1,
  'Title Should Be': 1, 'Location Should Be': 1, 'Location Should Contain': 1,
  'Wait Until Element Contains': 2, 'Wait Until Page Contains': 1, 'Status Should Be': 1, 'Request Should Be Successful': 0, Fail: 0,
};

/** Browser library getters check their value when an assertion operator follows (`Get Title    ==    Swag Labs`). */
export const GETTER_PREFIX = 'Get';
/**
 * Operators of the Browser library assertion engine, with the kind of check each one is.
 * `then` and `evaluate` only change the value and check nothing, so they are left out.
 */
type Operator = { kind: 'equality' | 'comparison' | 'contains' | 'other'; negated?: true; operator?: '<' | '>' | '<=' | '>=' };
const EQ: Operator = { kind: 'equality' };
const NE: Operator = { kind: 'equality', negated: true };
const OTHER: Operator = { kind: 'other' };
export const ASSERTION_OPERATORS: Readonly<Record<string, Operator>> = {
  '==': EQ, equal: EQ, equals: EQ, 'should be': EQ, '!=': NE, inequal: NE, 'should not be': NE,
  '<': { kind: 'comparison', operator: '<' }, 'less than': { kind: 'comparison', operator: '<' },
  '>': { kind: 'comparison', operator: '>' }, 'greater than': { kind: 'comparison', operator: '>' },
  '<=': { kind: 'comparison', operator: '<=' }, '>=': { kind: 'comparison', operator: '>=' },
  contains: { kind: 'contains' }, '*=': { kind: 'contains' }, 'not contains': { kind: 'contains', negated: true },
  '^=': OTHER, starts: OTHER, 'should start with': OTHER, '$=': OTHER, ends: OTHER, 'should end with': OTHER, matches: OTHER, validate: OTHER,
};

/** RequestsLibrary: a request with this argument fails on any other status, unless the value is one of NO_STATUS_CHECK. */
export const EXPECTED_STATUS_ARG = 'expected_status=';
export const NO_STATUS_CHECK = ['any', 'anything'] as const;

/**
 * BuiltIn keywords that run another keyword. `skip` is the number of arguments before the keyword
 * it runs. `conditional`: the keyword may not run. `swallows`: a failure does not fail the test.
 * `expects`: the keyword must fail, which is the check.
 */
export const WRAPPERS: Readonly<Record<string, { skip: number; conditional?: boolean; swallows?: boolean; expects?: boolean }>> = {
  'Run Keyword': { skip: 0 }, 'Run Keyword And Continue On Failure': { skip: 0 }, 'Run Keyword And Return': { skip: 0 },
  'Wait Until Keyword Succeeds': { skip: 2 }, 'Repeat Keyword': { skip: 1 },
  'Run Keyword Unless': { skip: 1, conditional: true }, 'Run Keyword And Return If': { skip: 1, conditional: true },
  'Run Keyword If Test Failed': { skip: 0, conditional: true }, 'Run Keyword If Test Passed': { skip: 0, conditional: true },
  'Run Keyword And Ignore Error': { skip: 0, swallows: true }, 'Run Keyword And Return Status': { skip: 0, swallows: true },
  'Run Keyword And Warn On Failure': { skip: 0, swallows: true }, 'Run Keyword And Expect Error': { skip: 1, expects: true },
};
/** `Run Keyword If    cond    KW    ELSE IF    cond    KW    ELSE    KW`, and `Run Keywords    KW1    AND    KW2`. */
export const CONDITIONAL_RUN = 'Run Keyword If';
export const RUN_MANY = 'Run Keywords';

/** A fixed sleep. Robot time strings: `2`, `2s`, `1.5 seconds`, `1 min 30 s`, `500 ms`. */
export const SLEEP_KEYWORDS = ['Sleep'] as const;
export const TIME_UNITS: Readonly<Record<string, number>> = {
  ms: 1, millisecond: 1, milliseconds: 1, millis: 1, s: 1000, sec: 1000, second: 1000, seconds: 1000,
  m: 60_000, min: 60_000, minute: 60_000, minutes: 60_000, h: 3_600_000, hour: 3_600_000, hours: 3_600_000,
};

/** Opens a browser. `Close Browser` gives it back. */
export const BROWSER_KEYWORDS = ['Open Browser'] as const;
export const BROWSER_RELEASE_KEYWORDS = ['Close Browser', 'Close All Browsers'] as const;

/** Robot skips a test with this tag (`robot:skip`, or `robot:skip:reason` style text after it). A plain `skip` tag does nothing. */
export const SKIP_TAGS = ['robot:skip'] as const;
/** Settings whose tags go on every test of the file. `Default Tags` only on tests with no [Tags] of their own. */
export const FILE_TAG_SETTINGS = ['Test Tags', 'Force Tags'] as const;
export const DEFAULT_TAG_SETTINGS = ['Default Tags'] as const;
export const SKIP_KEYWORDS = ['Skip'] as const;

/** Steps after these never run, unless they sit in a condition or a TRY. `RETURN` is the statement form. */
export const STOP_KEYWORDS = ['Fail', 'Return From Keyword', 'Pass Execution', 'RETURN'] as const;

/** A condition skip. It is a decision, so QCR-F002 does not report it. */
export const CONDITIONAL_SKIP_KEYWORDS = ['Skip If'] as const;

/** Settings that name hooks for the whole file. */
export const FILE_HOOKS = ['Test Setup', 'Test Teardown', 'Suite Setup', 'Suite Teardown'] as const;

/** Locator prefixes Robot libraries accept. */
export const LOCATOR_PREFIXES = ['xpath=', 'css=', 'id=', 'name=', 'class=', 'link=', 'tag=', 'text='] as const;

/** Library imports that name a framework of the model. */
export const LIBRARIES: Readonly<Record<string, 'selenium' | 'playwright'>> = { SeleniumLibrary: 'selenium', Browser: 'playwright' };
