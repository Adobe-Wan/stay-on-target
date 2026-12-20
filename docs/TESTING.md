# Testing Stay On Target

The tests open `StayOnTarget.html` from disk in headless Chromium with a simulated gamepad. They cannot prove
anything about real sticks, OBS or the game: see "Say what you could not verify" in [CLAUDE.md](../CLAUDE.md).

## Two gates

| Gate | Command | What runs | Where |
| --- | --- | --- | --- |
| PR gate | `npm run test:pr` | Every test except those tagged `@full` or `@soak`. The golden tests and the no-duplicate-controls scan are always in it. | Every pull request, in 2 shards |
| Full gate | `npm test` | Every test except `@soak`. | Every push to `main`, in 3 shards. Before a release. Before you say "done". |
| Soak | `npm run test:soak` | The long soak test only. | By hand |

`npm run lint` runs on both, as its own job.

A test is tagged `@full` only when it is a longer variant of a check the PR gate already makes. Today that is:

| `@full` test | What still runs on every pull request |
| --- | --- |
| wizard-hardening: fuzz seeds 23, 37, 41, 59, 73 | fuzz seed 11, and every other wizard-hardening test |
| editor: 200 random edits, then undo everything | golden layout and themes undo / redo tests |
| editor: random edits up to the history limit | the same |
| settings-sweep: Projection Flat, Projection Projector, Instrument Panel Projector | settings-sweep: Instrument Panel, Flat (the default look) |

Nothing is skipped: every `@full` test still runs on `main` and before every release.

## Releases don't run the tests twice

The Release workflow looks up the Checks run (full gate) on the commit it is releasing and waits for its result.
Green: it builds and publishes. Red: it stops. No run, or a cancelled one: it runs the full gate itself.

## Test health

Every run writes `test-results/report.json`. `npm run test:health` reads it and lists:

- the slowest specs and tests, and how much of the run each takes,
- tests that passed only on a retry (CI retries a failed test once; a pass on the retry is a bug to fix, not noise),
- tests over budget: over 30 s and not tagged `@full`, or a spec over 120 s (the duplicate-controls scan has its own: 180 s a test, 600 s in all),
- titles that look like the same check twice, to check by hand.

CI prints the same report on each test job's summary page. Read it before you add tests and when you open a pull
request. To read several reports at once: `node tests/tools/test-health.js a.json b.json`.

## Adding a test

- Keep it under the budget. If it has to be long (fuzz, every ship, every setting), tag the long variants
  `{ tag: "@full" }` and keep one quick case untagged, then add a row to the table above.
- Keep titles stable: they are how coverage is compared before and after a change.
- Never edit, skip, loosen or delete a golden test to get a green run (see CLAUDE.md).
