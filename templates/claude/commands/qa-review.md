---
description: Review the tests you just wrote with qa-core-review and fix what it finds
---
1. Run `{{command}} --diff HEAD --stdout markdown`.
2. Fix every error and warning in the test code, in the same language and framework as the file. Do not delete tests or weaken assertions to silence a finding. If a finding is wrong, add a `qa-core-review-disable-next-line <id> -- <reason>` comment using the file's comment syntax (`//` or `#`) and tell me why.
3. If $ARGUMENTS contains "deep", run `{{command}} --diff HEAD --llm claude-code`, read `.qa-core/review/llm-prompt.md`, and do the review it describes yourself. This also covers files in languages that have no static rules yet.
4. If $ARGUMENTS contains "ui", tell me that the review page opens in my browser, and that if no browser opens I can open the address in `.qa-core/review/gate-url.txt`. Then run `{{command}} ui --diff HEAD --gate`, wait for it to finish, and apply the feedback it prints.
5. Repeat step 1 until there are no errors, then summarize what you changed.
