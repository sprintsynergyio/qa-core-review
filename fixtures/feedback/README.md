# Feedback prompt fixtures

`shop/` is a small project with tests in three languages: TypeScript (Playwright), Python
(pytest) and Java (JUnit 5). `tests/feedback.test.mjs` reviews it with the real static rules,
makes the decisions a reviewer would make on the review page, and compares the feedback prompt
(SPEC.md Section 13.4) with the golden files below.

- `changes-requested.md`: rejected tests, a test that is not decided but keeps an error, comments
  on a test and on a finding, a dismissed finding and a general comment.
- `approved.md`: every error approved or dismissed, with comments left for the agent.

The golden files use the real rule messages, so they change when a message or a fix text of
those rules changes. Update them only with `UPDATE_GOLDEN=1 npm test`, and explain every diff in
the pull request.
