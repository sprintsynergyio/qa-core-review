# Release acceptance: 0.1.0

This page records, for version 0.1.0, every item of the release checklist (SPEC.md Section 20) and of the definition of done (SPEC.md Section 22), with its result and the evidence. It was written on 2026-11-30 on the branch `feat/release-0.1.0`, made from `main` at `2d61905` (Milestones 0 to 25 and the fixes in PRs #38 and #40).

Results:

- **Passed**: checked, with the evidence given.
- **Open**: needs Muhammad. Nothing in this repo can do it, or it is a step only he takes (every publishing step).
- **At release**: happens when the tag is pushed, after this PR is merged.

Nothing was published, tagged, released or pushed to a registry while preparing 0.1.0. `git tag` is empty on the branch.

## Definition of done for v0.1.0

| Item | Result | Evidence |
| --- | --- | --- |
| Milestones 0 to 26 merged | Passed | Milestones 0 to 26 are merged (PRs #1 to #41), with the fixes #38, #40, #43, #44 and #45 and the README link #42. |
| CI green on three OSes with Node 22 and 24 | Passed on `main`; this PR: see its checks | `main` at `2d61905`: all 7 jobs green (Test on ubuntu, windows and macos with Node 22 and 24, and the Docker job), run https://github.com/sprintsynergyio/qa-core-review/actions/runs/46470664503. The CI result of this PR is in the PR description. |
| Coverage at or above the thresholds | Passed | `npm run coverage` on 2026-11-30: lines 99.87% (14611/14629), functions 99.25% (803/809), branches 96.37% (7753/8045). Thresholds: lines 90, functions 90, branches 85. |
| Eval thresholds met for every Tier 1 language | Passed | `npm run eval` on 2026-11-30: "Eval ok" (error findings precision at least 0.95, warn findings at least 0.85, every error rule recall at least 0.85, in each Tier 1 language). Per language, all rules: TypeScript/JavaScript precision 1.00, recall 0.99; Python 1.00, 0.95; Java 1.00, 0.93. See "Known limits" for what these numbers mean. |
| Binaries and Docker image pass their smoke tests | Passed in CI; release builds at release | `npm run binary:smoke` runs in CI on ubuntu, windows and macos (Node 22 jobs). Local run on 2026-11-30: `binary smoke ok 0.1.0 qa-core-review-0.1.0-linux-x64` (123.5 MB; `--version`, `--help`, `detect` and `report.json` match npm, `init --ci`, review page, post-edit hook 159 ms and 185 ms in two runs, no Node on `PATH`). The Docker job builds the image and runs `scripts/docker-smoke.mjs` on every CI run. The five release binaries and the multi-arch image are built by `release.yml` when the tag is pushed. |
| README output copied from real runs | Passed | Every output block in the README and docs names its capture date. The two README blocks that show the version were captured again with 0.1.0 on 2026-11-30, from the packed tarball. The GitHub Action comment in [github-action.md](github-action.md) and the unknown rule id warning in [config.md](config.md) were captured with 0.1.0 on 2026-11-30. |
| No secrets or client names in the repo | Passed | See "Secret and name scan" below. |
| Section 20 release steps ready for Muhammad | Passed | The PR of this milestone ends with the release steps, numbered, with exact commands and click paths. |

## Milestone 26 acceptance

| Item | Result | Evidence |
| --- | --- | --- |
| `npm publish --dry-run` lists only the intended files; package size noted | Passed | Run on 2026-11-30 with no npm token in the environment; npm printed `Publishing to https://registry.npmjs.org/ with tag latest and public access (dry-run)`. 380 files: `dist/` 348 (232 `.js` and `.d.ts` files and 116 source maps), `grammars/` 7, `templates/` 11, `schemas/` 5, `ui/` 4, `skill/` 1, plus `README.md`, `CHANGELOG.md`, `LICENSE` and `package.json`. No tests, fixtures, evals, example projects, `build-bin`, `.qa-core`, coverage, SPEC files or `.env` files. Package size 906.8 kB, unpacked 6.1 MB. |
| Install from the packed tarball and the host binary work on all three OSes in CI | Passed on `main`; this PR: see its checks | Every Test job runs `npm run pack:smoke` (packs, installs the tarball in a temp folder and reviews the example projects with it); the Node 22 jobs on ubuntu, windows and macos also run `npm run binary:smoke`. Local run on 2026-11-30: `pack smoke ok 0.1.0 (380 files, 906842 bytes packed, 6097494 bytes unpacked)`. |
| Nothing is published or tagged; the PR ends with the release steps | Passed | `git tag` is empty. `npm publish` was run only as `--dry-run`. No image was pushed and no release was made. |

## Checks run for this PR

On Linux with Node 22.23.5 and npm 10.9.9, after `npm ci`:

| Command | Result |
| --- | --- |
| `npm run build` | ok |
| `npm test` | 722 tests, 722 pass, 0 fail |
| `npm run lint` | ok: typecheck, `check-text ok (1642 files)`, `check-links ok`, `support matrix ok (17 rules)` |
| `npm run coverage` | ok, numbers above |
| `npm run eval` | ok, numbers above |
| `npm run pack:smoke` | ok, numbers above |
| `npm run binary:smoke` | ok, numbers above |
| `npm publish --dry-run` | ok, a dry run, numbers above |

## Section 20 checklist

| Step | Result |
| --- | --- |
| 1. Check out `main` after the merge and run `npm ci && npm test && npm run pack:smoke` | Open (Muhammad, after merge) |
| 2. Tag `v0.1.0` and push the tag; `release.yml` builds the binaries, `SHA256SUMS` and the Docker image, and runs `npm publish` when `NPM_TOKEN` is set | Open (Muhammad). `release.yml` runs only on `v*` tags and checks that the tag matches `package.json` (0.1.0). |
| 3. Edit the draft GitHub Release: CHANGELOG text, binaries and checksums attached, then publish it | Open (Muhammad) |
| 4. Verify `npx qa-core-review@0.1.0 --version` on Linux, Windows and macOS, one downloaded binary per OS, and `docker run --rm ghcr.io/sprintsynergyio/qa-core-review:0.1.0 --version` | Open (Muhammad, after the release) |
| 5. Make the GHCR package public and the repo public | Repo: already public (checked 2026-11-30). GHCR package: open (Muhammad), it exists only after the first tag |
| Repo setup: description, topics, homepage, social preview | Open (Muhammad) |
| Launch posts and website entry | Open (the team, after the release) |

## Checked again before the tag (2026-12-07)

On Linux with Node 22.23.5, after `npm ci`, on the release-readiness branch:

| Command | Result |
| --- | --- |
| `npm run lint` | ok: typecheck, `check-text ok (1641 files)`, `check-links ok (142 links)`, `support matrix ok (17 rules)` |
| `npm run coverage` | ok. Lines 99.86% (14777/14797), functions 99.26% (812/818), branches 96.36% (7830/8125). Thresholds: lines 90, functions 90, branches 85. |
| `npm run eval` | ok. Error findings at least 0.95 precision, warn findings at least 0.85, every error rule at least 0.85 recall, in each Tier 1 language. |
| `npm run pack:smoke` | ok. 380 files, 913169 bytes packed, 6122978 bytes unpacked. The tarball was installed in a temp folder and reviewed the example projects. |
| `npm publish --dry-run` | ok, a dry run. npm printed `Publishing to https://registry.npmjs.org/ with tag latest and public access (dry-run)` and `+ qa-core-review@0.1.0`. 380 files, package size 913.2 kB, unpacked 6.1 MB. Nothing was published. npm also warned that the machine is not logged in to the registry, which a dry run does not need. |

`npm view qa-core-review` returns 404. The name is free on the public registry. `git tag` is empty. No Release exists yet.

Package metadata checked in `tests/release-workflow.test.mjs`: name, version 0.1.0, MIT license, author SprintSynergy, contributor URL `https://github.com/sardar-usman`, homepage, bugs and repository under `github.com/sprintsynergyio/qa-core-review`, public access, bin `dist/cli.js`, Node `>=22.6`. The package.json text names `sprintsynergyio` and `sardar-usman` only.

`release.yml` still runs only on a pushed `v*` tag. Each job checks the ref again. The five binary targets are linux-x64, linux-arm64, darwin-x64, darwin-arm64 and win-x64. The image name is `ghcr.io/sprintsynergyio/qa-core-review`. `npm publish` runs only when `NPM_TOKEN` is set. The runner label `macos-15-intel` is a standard GitHub-hosted Intel runner (free on public repositories). It is scheduled to be retired on 2027-11-29, which is after this release.

## Open items that need Muhammad

These were not done and are not counted as passed:

1. Done 2026-12-03: browser check of the review page, Finish and Copy prompt, in Chrome (driven by Claude in Chrome) and Safari on macOS, with the `ui --gate` exit codes 1 and 0. Problems found were fixed in #44.
2. A run with a real LLM key, `--llm anthropic` or `--llm openai` (PR #33). Not done: the provider modes ship as beta, and the README and docs say so.
3. Done 2026-12-04: a real Claude Code session (v2.1.336, macOS) with the hooks from `init --claude`: the post-edit hook made Claude add an assertion, `/qa-review` ran, and the `ui` gate worked with a reject after 2 min 50 s and an approve. Problems found were fixed in #45.
4. Real Cursor and Codex sessions with the files from `init --cursor` and `init --codex` (PR #36). Not done: they ship as beta, and the README and docs say so.
5. The demo GIF (PR #39). The README has a placeholder where `docs/images/demo.gif` goes; the steps are in SPEC.md Section 19 and `docs/demo.tape`.
6. The `NPM_TOKEN` repository secret, and the GHCR permissions for the release workflow (PR #37). Without the secret, `release.yml` publishes nothing to npm and Muhammad runs `npm publish` by hand.
7. Every publishing step: the tag, the GitHub Release, `npm publish`, the Docker image push (done by `release.yml` on the tag), making the GHCR package public (the repo is already public), and the repo setup.

## Known limits in 0.1.0

- Selectors and sleeps written inside page object methods are not reported by QCR-S001 and QCR-W001. The rules read the test body and its hooks. A page object method is read only to see whether it holds an assertion, so a test that calls it is not reported as having none.
- QCR-D001 (duplicate test) found 1 of the 4 labelled duplicates in the Java eval corpus and 1 of the 3 in the Python corpus. It is a warn rule, so the recall threshold (for error rules) does not apply, but most copied tests in those two languages are missed today.
- The public eval numbers are the first-run ones, precision 0.92 and recall 0.93 over all labels, as the README says. The corpus was used afterwards to tune the rules, so the higher numbers that `npm run eval` prints now (precision 1.00, recall 0.96 overall) say less about code the tool has not seen.

## Secret and name scan

Run on 2026-11-30 over every file tracked by git on this branch (1,648 files, this page included), including fixtures, evals and the SPEC files:

| Check | How | Result |
| --- | --- | --- |
| Secret files | File names: `.env*`, `*.pem`, `*.key`, `id_rsa*`, `credentials*`, `.npmrc`, `*secret*` | None |
| Keys and tokens | Patterns: GitHub tokens (`ghp_`, `gho_`, `ghs_`, `github_pat_`), AWS key ids (`AKIA` and 16 characters), private key blocks, Slack tokens, OpenAI and Anthropic keys (`sk-`, `sk-ant-`), npm tokens, Google API keys, JSON Web Tokens, `_authToken` | None. The only matches are the redaction code and its tests, which hold the start of a pattern (for example `-----BEGIN PRIVATE KEY-----` with no key) to prove it is not redacted by mistake, and docs that describe redaction. |
| Client and company names | A list of the names of SprintSynergy's past and current clients, employers and contacts, kept outside the repo so that this page does not name them, searched as whole words in any case; also company suffixes (Inc, LLC, Ltd, GmbH, Corp) and every URL host and email address in the repo | None. The URL hosts are public sites and tools (SauceDemo, GitHub, npm, the docs of Claude Code, Cursor, Codex, pre-commit, tree-sitter, json-schema.org, OASIS, W3C, Maven), `sprintsynergy.com` and `example.test` hosts. SPEC.md Section 20 names one SprintSynergy team member by first name, for the launch posts; that is not a client or company name. |
| Other org names | `sprintsynergyhq`, `sprint-synergy`, any case | Only CLAUDE.md, in the rule that forbids them |
| Em dashes and en dashes | U+2014 and U+2013 in every tracked file, and `scripts/check-text.mjs` in `npm run lint` | None. A ` -- ` appears only in the suppression comment syntax (`qa-core-review-disable-next-line QCR-W001 -- reason`), where it is code. |
| Competitions and events | `competition`, `contest`, `hackathon` | Only the rule in CLAUDE.md and the SPEC files that forbids mentioning them |

Commit history (110 commits on `main`): every milestone and fix commit is authored by `SprintSynergy <usman@sprintsynergy.com>`. The merge commits are made by GitHub for Muhammad's account. The first two commits ("Initial commit" and "add the md files", made by hand before Milestone 0) are by Muhammad, and one of them carries a personal email address. The repo is already public (checked 2026-11-30), so that address is already visible in the history. Changing it would need a rewrite and force-push of `main`, which changes every commit id after it; that is Muhammad's call.
