# Test review feedback from qa-core-review

Outcome: CHANGES REQUESTED
Reviewed: 9 tests and 1 file-level item in 3 files. Approved 4, rejected 3 (2 by the reviewer, 1 not decided with open errors), comments 2 (2 commented by the reviewer), not decided with nothing to fix 1.

Please fix the rejected tests below. Keep approved tests unchanged. Do not delete a test to make it pass, and do not weaken an assertion. After the fix, every test must still be able to fail when the feature is broken.

## Rejected

### tests/cart.spec.ts:3 "adds item to cart" (TypeScript, playwright)
Reviewer comment: Use the cart badge test id.
- QCR-W001 (line 6): Hard wait of 3000 ms. Fix: wait for a condition instead: a web-first assertion, an explicit wait (WebDriverWait, waitForResponse) or a polling helper. For timing failures that come and go, see qa-core-flaky.
  Patch:
  --- a/tests/cart.spec.ts
  +++ b/tests/cart.spec.ts
  @@ -6 +5,0 @@
  -  await page.waitForTimeout(3000);
- QCR-A003 (line 7): This checks only that a locator or element object exists, and it always does. It says nothing about the page. Fix: check what the element shows or does, for example that it is visible or has the right text.

### tests/test_cart.py:6 "test_total" (Python, pytest)
- QCR-A001 (line 6): This test has no assertion, so it passes whatever the code does. Fix: add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.
- QCR-W001 (line 9): Hard wait of 2000 ms. Fix: wait for a condition instead: WebDriverWait(driver, 10).until(...) in Selenium, an expect(...) assertion in Playwright, or a polling helper. For timing failures that come and go, see qa-core-flaky.
  Patch:
  --- a/tests/test_cart.py
  +++ b/tests/test_cart.py
  @@ -9 +8,0 @@
  -    time.sleep(2)

### tests/test_cart.py:17 "test_rejects_negative_price" (Python, pytest)
- QCR-A001 (line 17): This test has no assertion, so it passes whatever the code does. Fix: add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

## Comments (change only if you agree)

### src/test/java/shop/CartTest.java:16 "CartTest > totalOfTwoItems" (Java, junit5)
Reviewer comment: Keep the sleep until the cart service answers faster. Then use Awaitility.

### tests/cart.spec.ts:10 "user can log in" (TypeScript, playwright)
- QCR-S001 (line 12): Selector picks an element by its position in the page: div > form > div:nth-child(1) > input. Fix: prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once. Reviewer comment: fine for now, this page has no test ids.

## General
Use the page objects in tests/pages for new tests.
Run the suite twice before you finish.

When done, run `npx qa-core-review --diff HEAD` and make sure it reports no errors.
