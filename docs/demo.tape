# The terminal part of the README demo (SPEC.md Section 19, "Demo GIF steps", scenes 1 and 2).
#
# Do not run this file with vhs directly. Run `node scripts/record-demo.mjs terminal`: it packs
# the tool, makes the demo folder, sets QCR_DEMO_DIR and then runs vhs on this file. The browser
# part (scenes 3 to 5) is recorded with a screen recorder, and `node scripts/record-demo.mjs
# combine <video>` joins the two parts into docs/images/demo.gif.

Output build-demo/terminal.mp4

Require npx

Set Shell "bash"
Set FontSize 16
Set Width 1000
Set Height 600
Set Padding 20
Set Theme "Dark+"
Set TypingSpeed 40ms
Set Framerate 24

# Go to the demo folder without showing it.
Hide
Type `cd "$QCR_DEMO_DIR" && export PS1='$ ' NO_UPDATE_NOTIFIER=1 && clear`
Enter
Sleep 500ms
Show

# Scene 1, about 4 seconds: the test an AI assistant wrote.
Type "cat saucedemo-ts/tests/ai-written.spec.ts"
Sleep 300ms
Enter
Sleep 3.5s

# Scene 2, about 6 seconds: the review finds the TypeScript and the Python problems.
Hide
Type "clear"
Enter
Show
Type "npx qa-core-review saucedemo-ts/tests/ai-written.spec.ts python/tests/test_checkout.py --max-findings 8"
Sleep 300ms
Enter
Wait+Screen /Summary:/
Sleep 4s

# Scene 3 starts here: the review page. The browser part is recorded by hand.
Hide
Type "clear"
Enter
Show
Type "npx qa-core-review ui saucedemo-ts/tests/ai-written.spec.ts python/tests/test_checkout.py"
Sleep 300ms
Enter
Wait+Screen /Review page:/
Sleep 1.5s
