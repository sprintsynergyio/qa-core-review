# Example projects

Four small projects with tests that pass and check little, the kind an AI assistant often writes. They are here to try the tool on, and the tests of this repo use them: every static rule has at least one finding in each language where it applies.

| Folder | Language and framework |
| --- | --- |
| `saucedemo-ts` | TypeScript, Playwright, against the public SauceDemo shop |
| `unit-ts` | TypeScript, Vitest |
| `python` | Python, pytest and Playwright for Python |
| `java` | Java, JUnit 5, Mockito, Selenium and ApprovalTests |

Run it from the root of this repo:

```
node dist/cli.js example-project
```

The tests are never run by this repo. The discount test files hold no test that a runner would find, on purpose: the tool says so (QCR-X001).
