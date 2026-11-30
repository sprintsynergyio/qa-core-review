<!-- qa-core-review -->
## Test review with qa-core-review

{{testFiles}}

After you write or edit a test file, and before you finish the task:

1. Run `npx qa-core-review --diff HEAD` (or `qa-core-review --diff HEAD` if the binary is installed instead). It reviews the test files changed since the last commit, in every language of the project.
2. Fix every error it reports in the test code, in the same language and framework as the file. Fix a warning too when you agree with it.
3. Never delete a test, skip it, or weaken an assertion to make a finding go away. After the fix, every test must still be able to fail when the feature is broken.
4. If a finding is wrong, add a `qa-core-review-disable-next-line <id> -- <reason>` comment above the line, using the file's comment syntax (`//` or `#`), and say why in your summary.
5. Run step 1 again until it reports no errors, then say in your summary what you changed.
<!-- /qa-core-review -->
