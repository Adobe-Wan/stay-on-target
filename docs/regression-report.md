# Regression report: v1.14.0 compared with the PR 46 build

Written 2026-12-15 for AdobeWan. It answers "how did we introduce so much regression?" with what was measured.

- **Old build:** release v1.14.0 (2026-10-25), the last release. File `JOI.html`.
- **New build:** the top of the open pull request stack, PR 46, commit `46f67c4`. File `StayOnTarget.html`. This is the code behind test build Beta 3.
- **How:** 81 must-not-break tests in `tests/golden/` act as a pilot (click what is on screen, move simulated sticks, pedals and keys, read what the overlay shows). Each one was first run against v1.14.0 to prove it describes behavior that really shipped: **81 of 81 pass on v1.14.0**. Then the same tests ran against the new build.

**Confirmed** means it was run and seen. **Inferred** means it is reasoned from the code or from a report and was not seen here. Nothing in this report was checked on real hardware or in OBS.

## Status, updated 2026-12-15 23:15 UTC

Both confirmed regressions are fixed in PR 48 (the Beta 4 build, commit `6a222bc`), which sits on top of this report's pull request. **Confirmed:** all 81 golden tests pass on that commit and `known-regressions.js` there is empty. Nothing below has been checked on hardware or in OBS yet.

- R1: fixed in PR 48. The Strafe stick is left/right and up/down again, and throttle is its own step.
- R2: fixed in PR 48 after AdobeWan chose to restore "No movement yet" (2026-12-15).
- "Did not ask me to start fresh": PR 48 keys the notice to a build id instead of the version number (reported by that thread, not verified here).

The rest of this report describes the PR 46 build as it was measured.

## The short answer

1. **The last release is not broken.** Every change since v1.14.0 lives in five unmerged pull requests (42, 43, 44, 45, 46) stacked on top of each other: 31 commits, all made on 2026-12-14 and 2026-12-15. Nothing has been merged or released. (Confirmed from the repository.)
2. **Two regressions are confirmed** in the new build, each traced to one commit by running the test on the commit before it and on the commit itself. See R1 and R2.
3. **Most of what AdobeWan hit in OBS could not be reproduced with simulated devices.** Those are listed under "Reported but not reproduced". They need real hardware or OBS to see, which is why no automated test caught them.
4. **Why the existing tests did not stop this:** they were rewritten along with the behavior. See "Why the tests did not catch it".

## Result on the new build

| | Count |
| --- | --- |
| Golden tests | 81 |
| Pass on v1.14.0 | 81 |
| Pass on the new build | 76 |
| Fail on the new build | 5 (two regressions) |

The five failing tests are listed in `tests/golden/known-regressions.js`, so the suite stays green until they are fixed and turns red if anything else breaks.

## Confirmed regressions

### R1. The HOSAS setup asks the pilot to "strafe forward"

- **Was (v1.14.0):** the Strafe stick stood for left/right and up/down. Its readout said `L/R` and `U/D`.
- **Now:** the HOSAS and HOSAM setups ask "Strafe forward: push the stick all the way forward" and the stick's second axis is labeled `F/B` (forward/back). Forward and back is throttle, a separate axis, so this asks for a job that does not exist and gives no way to bind strafe up/down on the stick.
- **Introduced by:** commit `b9e354d` on PR 46, 2026-12-15 18:56 UTC, "Bind: same job under two names says so; HOSAS and HOSAM strafe left/right + forward/back". **Confirmed:** both tests pass on the commit before it and fail on it.
- **Why it happened (inferred from the thread notes):** AdobeWan reported a false "duplicate Strafe (U/D)" warning. The real cause was that the setup asked for up/down twice: once on the Strafe stick and again on a separate Up / Down bar. The fix changed what the stick means instead of removing the duplicate question.
- **Tests:** "the HOSAS setup never asks to strafe forward or back: forward and back is throttle" and "the Strafe stick stands for left / right and up / down" in `tests/golden/binding-sticks.spec.js`.
- **Owner:** fixed in PR 48 by the thread "Rebuild binding flow and fix test 3 issues".

### R2. Review no longer says which controls were never touched

- **Was (v1.14.0):** in Review, a stick or pedal that had not moved said "No movement yet." Reset put every line back to "No movement yet."
- **Now:** half a second after the page opens, every connected control says "0% at full deflection · 100% at rest", touched or not. Reset no longer brings "No movement yet" back to stay (from the code, the rest line returns after half a second). A pilot can no longer tell "I never use this" from "I use this and it was at rest", which is one of the things Review is for.
- **Introduced by:** commit `fd2a341` on PR 42, 2026-12-15 06:12 UTC, "Fix what the walkthroughs and review found in zones, Review and limits". **Confirmed:** all four Review tests pass on the commit before it and three fail on it.
- **Why it happened (inferred):** that commit fixed a real bug (a held position was not counted until the next move) by counting time continuously. Time at rest with no movement at all started counting too.
- **Tests:** three in `tests/golden/review.spec.js`.
- **Owner:** AdobeWan chose to restore "No movement yet" (2026-12-15). Fixed in PR 48.

## Reported by AdobeWan, not reproduced with simulated devices

These were reported from OBS tests on 2026-12-15. The golden tests for the same behavior **pass** on the new build, so the failure depends on something the simulation does not have. None of these is cleared; each needs a hardware or OBS check.

| Report | What was seen here | Status |
| --- | --- | --- |
| Keyboard binding "straight up doesn't work" | With a simulated keyboard: the WASD + Mouse keys light, + Add binds a pressed key, and Rebind moves a key widget to another key. All pass on both builds. | **Not reproduced.** Inferred: it depends on OBS (the Interact window decides which keys reach the page) or on a screen not covered here. Needs the exact steps from OBS. |
| The wizard bound the right stick as pedals, put one axis on two widgets, yaw flickered | With two simulated identical sticks and pedals, every setup binds each widget to the right device on both builds, and each stick moves only its own widget. | **Not reproduced.** Inferred: real devices report noise, resting values and axis numbers that the simulated ones do not. A Copy Report from Check Devices on AdobeWan's PC would let a test use the real values. |
| "Did not ask me to start fresh" | **Confirmed in simulation:** the "Your Layout Came Along" notice shows once per version number, and Beta 1, Beta 2 and Beta 3 all carry the same number, `2.0.0-beta.1`. After the first beta showed it, no later test build would. It also only shows when the editor opens, not in overlay mode. | Cause confirmed in simulation; that this is what happened on AdobeWan's PC is inferred. Not a regression: v1.14.0 had no such notice. |
| Capture could not capture the game | From OBS with no password, capture works on both builds in simulation (4 tests). Capturing a real game window, a real OBS password and pasting inside OBS cannot be simulated. | **Not verified.** Needs OBS. |

## Already wrong in v1.14.0 (not regressions, but against the rules)

Confirmed by running v1.14.0. These explain why "going back to the old way" is not the whole fix.

- The HOSAS + Pedals and HOTAS + Pedals setups assumed the pilot has pedals, and the pedals' readout was labeled YAW.
- HOSAS + Pedals asked for up/down twice: on the Strafe stick and on a separate Up / Down bar.
- The same physical axis could be bound to two widgets with no warning.
- Keys were named by keycap (W, Space), not by flight job.
- There was no question about game type.

## Changes the tests treat as intended

The golden tests reach these through the drivers in `tests/golden/support/`, so they are not counted as regressions. Each came from a request by AdobeWan in the project threads. If any of them was not wanted, say so and it becomes a regression.

- A check after each captured input ("Is This the Right Control?") and a "Check Your Bindings" page at the end.
- The HOSAS and HOTAS setups no longer include pedals; "I also use pedals" is a separate choice.
- Capture moved to one Capture Cockpit button with three ways to capture; the background choices moved to the menu beside it.
- Color themes moved from Settings to a Theme window in the toolbar.
- "Profiles & Share" became "Profile: <name>"; "+ New Profile" became "+ Blank Profile".
- New sticks show percents without the L/R and U/D words.
- An editor tour and the "Your Layout Came Along" notice appear on top of the editor.

## Why the tests did not catch it

- **The old tests were changed in the same commits as the behavior** (confirmed). Of the 25 test files that existed at v1.14.0, 16 were edited between v1.14.0 and the new build. When a test and the thing it tests change together, the test can only confirm the new behavior. Both regressions above shipped with green checks.
- **The old tests were tied to the page's internals, not to what a pilot sees** (confirmed). Running v1.14.0's own 364 tests against the new build gives 220 passing and 144 failing. Most of the 144 fail because a button moved or was renamed, not because a feature broke, so the failures carried no signal and were updated in bulk. They were not triaged one by one for this report (so "most" is inferred from reading the failure list).
- **A day of large changes with no fixed reference** (confirmed from the history): 31 commits across five stacked pull requests in about a day, including a rework of the editor, a rename, capture and the binding wizard.
- **No written flight model** (inferred). The R1 commit message itself says "strafe left/right + forward/back". Nothing in the repository said that forward/back is throttle.

## What is in place now

- `CLAUDE.md` and `docs/PRODUCT-RULES.md`: the flight model, the design rules, the quality gates and the plan-first rule, each with its source.
- `tests/golden/`: 81 tests that act as a pilot and were proven on v1.14.0. A change that makes one fail has broken something that worked.
- `tests/golden/known-regressions.js`: the five failing tests above, tied to R1 and R2.

## What this report does not cover

- Anything on real hardware or inside OBS.
- Features added after v1.14.0 (Keep-Clear Zones, the Theme window, paste and window capture, Check Your Bindings). They have no v1.14.0 behavior to compare with. They need golden tests of their own once AdobeWan has approved them in OBS.
- Visual appearance, performance, the Projector look, per-widget style controls and `profile.js` loading from beside the HTML file.
- The 144 old-test failures one by one.
