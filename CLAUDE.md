# Stay On Target

A pilot's stick, pedal, throttle, key and mouse inputs, drawn over their stream or their game. The owner is **AdobeWan**. It is built for Star Citizen, and strangers download and trust it.

## What is in the repo

| Path | What it is | Check it with |
| --- | --- | --- |
| `StayOnTarget.html` | The whole app: one file, no build step, opened from disk. Ships in every download. | `npm run lint` (seconds), `npx playwright test <spec> --trace off` |
| `link/` | Stay On Target Link (Rust): reads the game's telemetry and bindings for OBS | `cargo test --locked` in `link/` (needs `protoc`) |
| `ingame/` | Stay On Target In-Game (Rust): the same page in a click-through window over the game. Uses `link/`. | `cargo test --locked` in `ingame/` (needs `protoc`), and Windows for the window itself |
| `overlay-handoff/` | A starter kit for other apps. Not part of a release. | its own tests, see `overlay-handoff/START-HERE.md` |
| `tests/golden/` | Behavior that must not break, as a pilot sees it | `npx playwright test tests/golden --trace off` (about 2 minutes) |

Run `npm ci` once in a fresh clone. `StayOnTarget.html` has over 14,000 lines, and some hold 25,000 characters of font data, so search it and read ranges. Its parts are marked `// ---------- name ----------`.

Three downloads ship: Full, Lite and In-Game. Lite and In-Game have no cockpit screenshots, so anything that uses one needs a designed fallback.

## Where the rules are

[docs/PRODUCT-RULES.md](docs/PRODUCT-RULES.md) holds the rules for every change and lists one file per topic in `docs/rules/`, each decision with its date and AdobeWan's words. Before you change a feature, read that page and the feature's topic file, then search `docs/rules/` for the feature's name, because some rules touch two topics. Before you change binding, first run or saved profiles, read both `setup-and-bindings.md` and `link-data-and-updates.md`; for templates, `ship-layouts.md` too. A rule AdobeWan set is fixed. When one changes, update it in the same pull request as the code.

Also: [docs/TESTING.md](docs/TESTING.md) for the test gates, [RELEASING.md](RELEASING.md) for a release (it has a guides check to do every time), and the `logic-audit` skill before a release or after a change to setup, ship layouts, profiles or Ship Detection.

## Needs AdobeWan's yes first

- Merging, releasing, or pushing to `main`.
- A plan, before code, for a change to: binding or device detection, the flight model, first run or templates, the profile format or storage keys, capture, removing or renaming a control, or anything that makes a golden test fail. The plan gives AdobeWan's words, what changes for the pilot, what doesn't, which golden tests cover it, and what needs a check on hardware.
- A design that Verseglass can't express.
- A limit, cutoff or fallback of yours that hides, moves or ignores something AdobeWan set or approved.

Build what was asked, not what is nearby. If a request can be read two ways, ask; don't pick the easier reading.

Several threads work at once: fetch before you branch, and never force-push someone else's branch.

## What must stay true

**Flight model (Space games).** Six jobs, one axis each, on any device: pitch, yaw, roll, strafe left/right, strafe up/down, throttle.

- Forward/back is **throttle**. Never write "strafe forward" or "strafe back".
- **Never assume what a device does.** Ask for the job and let the pilot show the input, or read it from Star Citizen's own controls file when the pilot chooses that, and let them check it. Pedals may be throttle, roll or yaw. HOTAS and HOSAS don't imply pedals. Never ask for the same job twice.
- Binding resets between steps, guards against other axes bleeding in, and shows what it found.
- Default keys: W/S throttle, A/D strafe left/right, Space strafe up, Left Ctrl strafe down. Name keys by their job, and keep them rebindable.
- The game type decides which jobs exist, so Set Up by Hand asks it before the inputs. Use My Star Citizen Bindings already answers it. Only Space is built; don't start flight sim, racing or FPS until asked.

**Trust and saved work**

- The page makes no network requests. One approved exception: opt-in Ship Detection and opt-in Star Citizen bindings talk to Link on the same PC (`ws://localhost:2943`). `Check for Updates.cmd` is a separate file the pilot runs. In-Game's app, never the page, asks GitHub for updates while the pilot's Update Notices are on; they start off.
- What the app says it reads must be true. When that changes, change every place that says it together: `LINK_READS` and the Settings dialog in the page, `docs/guide/`, `link/README.txt`, `ingame/README.txt` and the product rules.
- Profiles from every earlier version load, and old storage keys keep working. A saved layout looks the same after an update: new defaults are for new widgets only.

**Design**

- **One way in**: one visible control per feature. A hotkey may repeat a button.
- **Verseglass tokens (`--vg-*`)** for every color, size, space, type, motion and glow, on the overlay and in the editor. **Base 4**: spaces, sizes, radii and font sizes are multiples of 4 px, strokes excepted.
- **A widget never changes size while inputs move.**
- A label sits next to its field, never far left with the value far right.
- New effects start **off**. AdobeWan's exceptions: Boost Glow, Status Overlays and Speed Wall Indicators are on in a new setup, and so is Hide Outside Star Citizen in In-Game; Quantum Travel is on everywhere, saved layouts too.
- US spelling (center, color). Every button in Title Case.
- **New features are switches.** A new overlay or anything else new a pilot can see gets an on/off switch, stays off in saved layouts, and gets a row in `NEWS`, so a pilot who keeps their layout can still turn it on (AdobeWan, 2026-12-28).

**Privacy.** Write "AdobeWan" for the owner. No real names or email addresses in files, commits or pull requests.

## Golden tests

A golden test that fails after your change means your change broke something that worked. Fix the app. **Never edit, skip, loosen or delete one to get a green run**, and never add a line to `known-regressions.js` to hide a failure. If AdobeWan asked for the behavior itself to change, say which test that breaks, get a yes, and change it in the same pull request. A flow that changes its steps but not its result needs only its driver in `tests/golden/support/` updated. A feature AdobeWan has approved on hardware gets a golden test.

## Tests run once

While you work, run only the specs you affected. After your last edit, run those, golden (if the app changed) and lint, once, then push. GitHub's Checks run does the rest, so don't also run `npm test` or `npm run test:pr` yourself ([the two exceptions](docs/TESTING.md#run-tests-once)). After a failure, rerun only what failed. Docs-only changes need no tests. A fix gets one test that fails without it, added to a test that exists where one fits.

## Look at the details

A passing test is not a look. Anything a pilot can see is looked at before it is called done:

- Enlarged, at 1920 x 1080 and 3840 x 2160, in every state (empty, half, full, Edit Mode, flight) and in each download that has it.
- Measured against something else (the screen's center, a neighbor, the radar it must clear), never against itself, and by the letters as drawn, not their boxes. Names and values in a row share a baseline, and mirrored halves have equal gaps.
- For In-Game's window or its messages: on Windows, clicks and keys reach the program behind once the editor closes, whichever way it is closed.

## Done means

1. Each of AdobeWan's words for the feature is checked against the build, and anything not built is said plainly.
2. Every way into the feature is listed, with no duplicates, and new views are in `tests/no-duplicate-controls.spec.js`.
3. If setup or a default changed, the first run was walked with a fresh profile, every first click.
4. The pull request's Checks run is green. A test that passed only on a retry is a bug: say so.
5. The pull request lists "Choices I Made": everything you decided that nobody asked for, and what it affects.
6. A test request has the exact zip and numbered steps, with what to expect after each.

## Say what you could not verify

Tests use a simulated gamepad in headless Chromium. They prove nothing about real sticks and pedals, OBS, inputs while the game has focus, the four-controller limit, real capture, performance beside the game, or how it looks on stream ([the full list](docs/PRODUCT-RULES.md#what-only-a-person-with-the-hardware-can-verify)). Write "not verified on hardware" for each that applies and ask AdobeWan to check it. Keep **confirmed** (you ran it and saw it) apart from **inferred** (you reasoned it).

When you report a test result, say where it ran: CI (GitHub's Checks) or locally (your own machine). Report any workaround you needed to make tests run, and any problem in the test setup itself, in your reply and in the pull request, not only in your notes.

## Talking to AdobeWan

AdobeWan is a UX designer who is learning the engineering side. In replies, reports and pull requests, use the real term (merge conflict, race condition, regression, CI) and explain it in a few words the first time, instead of swapping it for a simpler phrase. Say what a Git step does and why. Text in the app is different: it stays in the pilot's words.
