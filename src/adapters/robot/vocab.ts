// Robot Framework vocabulary (SPEC.md Section 9.4). Every name here is data, and the
// adapter test checks that each one appears in a golden fixture.

/** Keywords that check something. Matching is case-insensitive and ignores extra spaces. */
export const ASSERTION_KEYWORDS = [
  'Should Be Equal', 'Should Be Equal As Strings', 'Should Not Be Equal', 'Should Be', 'Should Not Be',
  'Should Be True', 'Should Not Be True', 'Should Be Empty', 'Should Not Be Empty', 'Should Contain',
  'Should Not Contain', 'Should Start With', 'Should End With', 'Should Match', 'Should Be Equal As Numbers',
  'Element Should Be Visible', 'Element Should Not Be Visible', 'Element Should Contain', 'Element Text Should Be', 'Page Should Contain',
  'Page Should Contain Element', 'Title Should Be', 'Location Should Be', 'Location Should Contain',
  'Wait Until Element Contains', 'Wait Until Page Contains', 'Status Should Be', 'Fail',
] as const;

/** A fixed sleep. The argument is seconds unless it names a unit. */
export const SLEEP_KEYWORDS = ['Sleep'] as const;

/** Opens a browser. `Close Browser` gives it back. */
export const BROWSER_KEYWORDS = ['Open Browser'] as const;
export const BROWSER_RELEASE_KEYWORDS = ['Close Browser', 'Close All Browsers'] as const;

/** Tags and keywords that skip a test with no condition. */
export const SKIP_TAGS = ['robot:skip', 'skip'] as const;
export const SKIP_KEYWORDS = ['Skip'] as const;

/** A condition skip. It is a decision, so QCR-F002 does not report it. */
export const CONDITIONAL_SKIP_KEYWORDS = ['Skip If'] as const;

/** Settings that name hooks for the whole file. */
export const FILE_HOOKS = ['Test Setup', 'Test Teardown', 'Suite Setup', 'Suite Teardown'] as const;

/** Locator prefixes Robot libraries accept. */
export const LOCATOR_PREFIXES = ['xpath=', 'css=', 'id=', 'name=', 'class=', 'link=', 'tag='] as const;
