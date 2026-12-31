# Must-not-break ("golden") tests

These tests pin behavior that worked in a release. They exist because features that worked kept breaking while other things were changed, and the ordinary tests were edited along with the change, so nothing went red.

**The rule: if a golden test fails after your change, your change broke something that worked. Fix the app, not the test.**

## What they are

Each test acts as a pilot: it clicks what is on screen, moves simulated sticks, pedals, a throttle, a gamepad and keys, and reads what the overlay shows. They avoid the page's internals, so moving or renaming a button does not break them, but breaking a feature does.

| File | Pins |
| --- | --- |
| `first-run.spec.js` | The welcome, its setups and its three other ways in |
| `binding-sticks.spec.js` | Two identical sticks plus pedals through the HOSAS setup; the flight model in the setup's wording |
| `binding-devices.spec.js` | + Add for a stick, pedals, throttle, single axis, gamepad and device button |
| `keyboard.spec.js` | WASD + Mouse keys, binding a key, rebinding a key |
| `overlay.spec.js` | What OBS shows: saved layout, transparency, inputs followed, no resize while inputs move, no network, hidden behind the mobiGlas when asked, Hull and Shield as Arcs |
| `layout.spec.js` | Drag, undo and redo, remove, duplicate, nudge, rename, Edit Mode on and off |
| `themes.spec.js` | Maker themes recolor every widget, persist, undo; the approved colors for all 19 themes |
| `review.spec.js` | Review's lines, the heatmap switch, Reset |
| `profiles.spec.js` | Download and import round trip, a second profile, layouts saved by v1.0.0 to v1.9.0 |
| `capture.spec.js` | Capture from OBS, your own screenshot, background off, never shown to viewers |

## Running them

```
npx playwright test tests/golden
```

They also run with `npm test` and in CI.

To prove a test describes behavior that really shipped, run it against a released build:

```
git worktree add ../v3.2.0 v3.2.0
GOLDEN_APP=../v3.2.0/StayOnTarget.html npx playwright test tests/golden
```

The first 81 tests all passed on v1.14.0 (run 2026-12-15). That release is older than this repository. For tests added since, use the release their feature shipped in.

## Parts

- `support/golden.js`: the fixture. Opens the build, plugs in simulated devices, reads what a viewer sees. It fails any test in which the page throws an error or tries to reach the network.
- `support/pilot.js`: a simulated pilot who reads the binding dialog and makes the move it asks for on the device their setup uses for that job.
- `support/editor.js`: how to reach Theme, Profiles, capture and the background in each build.
- `support/obs.js`: a stand-in for OBS's WebSocket server.
- `data/pilot-profile.json`: a saved layout for a returning pilot (two identical sticks, pedals, one key).
- `data/themes-v1.14.0.json`: the colors of each theme in v1.14.0. Recorded with `GOLDEN_RECORD=1 GOLDEN_APP=<v1.14.0 JOI.html> npx playwright test tests/golden/themes.spec.js`.
- `known-regressions.js`: tests that fail today, each tied to an entry in `docs/regression-report.md`.

## When a golden test fails

1. **You did not mean to change that behavior.** You broke it. Fix the app.
2. **The flow changed its steps but ends the same** (a button moved, a confirm step was added). Update the driver in `support/`. Do not touch what the spec expects.
3. **AdobeWan asked for the behavior itself to change.** Say which golden test that breaks, get a yes, change the expectation in the same pull request, and say so in its description.

Never skip, loosen or delete a golden test to get a green run, and never add a line to `known-regressions.js` to hide a new failure.

## Known regressions

A test listed in `known-regressions.js` runs as "expected to fail", so the suite is green while the regression is open. When someone fixes the app, that test passes, Playwright reports it as "expected to fail, but passed", and the suite goes red until its line is deleted from the list. That is on purpose: a fix has to be recorded.

## Adding a golden test

Add one when AdobeWan has approved a feature on hardware. Write it in the pilot's terms (what they click, what they see). Prove it passes on the build that was approved. Keep any knowledge of where a control lives in `support/`.

## What these tests cannot show

They use a simulated Gamepad API in headless Chromium. They say nothing about real devices, OBS, input while the game has focus, real capture, performance or how the overlay looks on stream. See "What only a person with the hardware can verify" in `docs/PRODUCT-RULES.md`.
