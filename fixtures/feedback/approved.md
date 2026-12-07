# Test review feedback from qa-core-review

Outcome: APPROVED
Reviewed: 9 tests and 1 file-level item in 3 files. Approved 3, rejected 0, comments 3 (2 commented by the reviewer, 1 not decided with open warnings only), not decided with nothing to fix 4.

## Comments (change only if you agree)

### src/test/java/shop/CartTest.java:16 "CartTest > totalOfTwoItems" (Java, junit5)
- QCR-W001 (line 21): Hard wait of 1000 ms. Fix: wait for a condition instead: new WebDriverWait(driver, timeout).until(...) in Selenium, an assertThat(locator) check in Playwright, or Awaitility. For timing failures that come and go, see qa-core-flaky.
  Patch:
  --- a/src/test/java/shop/CartTest.java
  +++ b/src/test/java/shop/CartTest.java
  @@ -21 +20,0 @@
  -        Thread.sleep(1000);

### tests/cart.spec.ts:10 "user can log in" (TypeScript, playwright)
- QCR-S001 (line 12): Selector picks an element by its position in the page: div > form > div:nth-child(1) > input. Fix: prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once. Reviewer comment: fine for now, this page has no test ids.

### tests/test_cart.py:17 "test_rejects_negative_price" (Python, pytest)
Reviewer comment: Rename it to test_accepts_negative_price.

When done, run `npx qa-core-review --diff HEAD` and make sure it reports no errors.
