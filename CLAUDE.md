# Stay On Target: read this before you change anything

Stay On Target is one HTML file, `StayOnTarget.html`, that shows a pilot's stick, pedal, throttle, key and mouse inputs over their stream in OBS. The owner is **AdobeWan**. The first major release is for Star Citizen.

This project has had repeated regressions and wrong assumptions. These rules exist to stop that. They are short on purpose. The full rules, with the date AdobeWan set each one, are in [docs/PRODUCT-RULES.md](docs/PRODUCT-RULES.md). Read that file before touching binding, first run, templates, capture or saved profiles.

## Before you write code

1. Re-read the request in AdobeWan's own words. Build what was asked, not what is nearby.
2. If it can be read two ways, ask. Do not pick the easier reading.
3. For a risky change (see below), post a plan and wait for AdobeWan's yes.
4. Know what passes before you start: look at the Checks run on the commit you branch from. Run `npx playwright test tests/golden` yourself only if that run is missing or red.

## The flight model (Space games)

Six jobs, one axis each, on **any** device:

| Job | Directions |
| --- | --- |
| Pitch | up / down |
| Yaw | left / right |
| Roll | left / right |
| Strafe left/right | its own axis |
| Strafe up/down | its own axis |
| Throttle | forward / back, its own axis |

- Forward/back is **throttle**. Never write "strafe forward" or "strafe back".
- **Never assume what a device does.** Ask for the job, then let the pilot show the input, or read it from Star Citizen's own controls file when the pilot chooses that, and let them check it. Pedals may be throttle, roll or yaw. HOTAS and HOSAS do not imply pedals.
- Do not ask for the same job twice.
- Keyboard defaults: W/S throttle forward/back, A/D strafe left/right, Space strafe up, Left Ctrl strafe down. Name keys by their job, and keep them rebindable.
- Setup asks the **game type first** (Space, flight sim, racing, FPS), so nobody is asked for a job their game lacks. Only Space is being built now. Do not build the others until asked.

## Design rules

- US spelling (center, color). Every button in Title Case.
- **One way in**: one visible control per feature. No duplicate buttons or menu items. A hotkey may repeat a button.
- **Verseglass tokens (`--vg-*`) for everything new**, on the overlay as well as in the editor: color, type, space, motion, glow. If Verseglass can't express a design, stop and ask AdobeWan whether to add it; never a one-off value. **Base 4**: spaces, sizes, radii and font sizes are multiples of 4 px (strokes excepted).
- A label sits next to its field. No label far left with the value far right.
- **A widget never changes size while inputs move.**
- Effects (scanlines, Motion, Float, Flicker, Color Fringe) and any new effect start **off**. Exceptions AdobeWan set: Boost Glow, Status Overlays and Speed Wall Indicators are on in a new setup; Quantum Travel is on everywhere, saved layouts too.
- New defaults apply to new widgets only. A saved layout looks the same after an update.
- Old profiles and storage keys keep working. No network requests, ever. (One approved exception: opt-in Ship Detection and opt-in Star Citizen bindings talk to Stay On Target Link on the same PC, `ws://localhost:2943`. See docs/PRODUCT-RULES.md.) `Check for Updates.cmd` is a separate file the pilot runs. In-Game's app, never the page, asks GitHub for updates while the pilot's Update Notices are on; they start off.
- **New features are switches.** A new overlay or anything else new a pilot can see gets an on/off switch, stays off in saved layouts, and gets a row in `NEWS`, so a pilot who keeps their layout can still turn it on (AdobeWan, 2026-12-28).
- Write "AdobeWan" for the owner. No real names or email addresses in files, commits or pull requests.

## Must-not-break tests

`tests/golden/` pins behavior that worked in release v1.14.0: first run, binding each device type (twin identical sticks included), keyboard, layouts and undo, themes, Review, profile import and export, capture, overlay mode.

- They run in CI on every pull request that changes more than docs. Run them yourself (`npx playwright test tests/golden`) once, after your last edit, when you changed the app.
- **Never edit, skip, loosen or delete a golden test to get a green run.** If one fails after your change, your change broke something that worked. Fix the app.
- If AdobeWan asked for the behavior to change, say which golden test that breaks, get a yes, then change the test's expectation in the same pull request and say so in its description.
- When a flow changes its steps but not its result, update the driver in `tests/golden/support/`, not the expectations in the spec.
- `tests/golden/known-regressions.js` lists tests that fail today, each tied to an entry in [docs/regression-report.md](docs/regression-report.md). Fixing one means deleting its line there. Never add a line to hide a new failure.
- Add a golden test for every new feature once AdobeWan has approved it on hardware.

## Quality gates before you say "done"

1. No duplicate controls. List every way into the feature.
2. Check each of AdobeWan's words for the feature against the build. Say plainly what was not built.
3. Walk the first run as a new user with a fresh profile, every first click.
4. Never assume a device or axis mapping.
5. Binding resets between steps, guards against other axes bleeding in, and shows what it found.
6. Tests pass, each run once (see "Run tests once"): the specs you affected, golden and lint on your side, then the pull request's Checks run.
7. A test request includes the exact zip and numbered steps with what to expect after each.
8. Anything drawn on screen went through "Look at the details", and the pull request lists "Choices I Made".

## Look at the details

A passing test is not a look. For every change a pilot can see:

1. **Zoom in.** Take a screenshot at 1920 x 1080 and at 3840 x 2160, crop to what changed, enlarge it and look at it.
2. **Measure against something else**, never against the element itself: the screen's center or crosshair, the neighbor it should line up with, the radar it must clear. Measure the letters as drawn, not their boxes: names and values in a row share a baseline, and mirrored halves have equal gaps.
3. **Check every state it has**: empty, half and full, Edit Mode and flight.
4. **Check it in each download that has it** (Full, Lite, In-Game). Lite and In-Game have no cockpit screenshots. A missing file needs a designed fallback.
5. **For In-Game's window or its messages**, check on Windows that clicks and keys reach the program behind once the editor closes, whichever way it is closed.
6. **No silent limits.** A number, cutoff or fallback of yours that hides, moves or ignores something AdobeWan set or approved needs a yes first. List every other choice nobody asked for under "Choices I Made" in the pull request, with what it affects.

## Say what you could not verify

Tests run on a simulated gamepad in headless Chromium. They cannot prove anything about real sticks and pedals, OBS (its cache, Interact window, shared storage, older Chromium), inputs while the game has focus, the four-controller limit, real capture, performance beside the game, or how it looks on stream.

For each one that applies, write "not verified on hardware" and ask AdobeWan to check it. Report **confirmed** (you ran it and saw it) apart from **inferred** (you reasoned it). Never report an inference as a fact.

## Risky changes need a plan first

Post a plan and wait for AdobeWan's yes before changing: the binding wizard or device detection, the flight model, first run or templates, the profile format or storage keys, capture, anything that removes or renames a control, or anything that makes a golden test fail.

The plan gives: the requirement in AdobeWan's words, what changes for the pilot, what does not change, which golden tests cover it, and what needs a hardware check.

## Working in this repo

- The app is one file. There is no build step. Tests open it from disk.
- Two test gates, both run by GitHub ([docs/TESTING.md](docs/TESTING.md)). `npm run test:pr` is the pull request gate: everything except tests tagged `@full` or `@soak`; golden and no-duplicate-controls always run there. `npm test` is the full gate (everything but the soak test): main and releases. `npm run lint` runs ESLint.
- **Run tests once.** While you work, run only the specs you affected. Don't run `npm test` or `test:pr` on your own machine when the pull request's Checks run will do it: that is the same 20 minutes twice. Do it only when Checks can't run, or when you changed a test tagged `@full` (then run that test). After a failure, rerun only what failed. Push when the work is ready, not after each small step, since every push starts Checks again. Docs-only changes need no tests.
- A fix gets one test that fails without it. Add to a test that is already there before writing a new one.
- Keep the suite lean. After a run, `npm run test:health` lists the slowest specs and tests, tests that passed only on a retry, tests over budget (30 s a test, 120 s a spec) and titles that look like the same check twice. Read it before you add tests and when you open a pull request. A long exhaustive variant (fuzz seeds, every ship, every setting) gets `{ tag: "@full" }` and keeps one quick case in the PR gate. A test that passed only on a retry is a bug to fix, not noise: say so in the pull request.
- Do not merge, release or push to `main` without AdobeWan's yes.
- Several threads may work at once. Fetch before you branch, and never force-push someone else's branch.
