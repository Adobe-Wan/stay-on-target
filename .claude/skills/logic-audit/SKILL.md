---
name: logic-audit
description: Read-only audit of whether Stay On Target does the sensible thing for each kind of pilot, on every path. Use before a release, and after changes to first run, binding, Ship Layouts, profiles or Ship Detection.
---

# Logic audit

A UX review asks whether a screen is clear. This asks: **does the app do the sensible thing for this pilot, given what they just did?** AdobeWan asked for it on 2026-12-23, after several UX reviews missed two flaws: the ship wizard suggested a new profile to a pilot who had changed nothing, and setup skipped a step for pilots who used their Star Citizen bindings.

**Read only: change no app code.** The result is a ranked report for AdobeWan.

## Scope

Audit the latest `main` and write down the commit and version. `docs/PRODUCT-RULES.md` and `docs/rules/` say what the app must do, so a rule AdobeWan set is not a flaw; two rules that pull against each other are a question for AdobeWan. Leave out what an open pull request already fixes, and list it.

Judge the app on screen, in a real browser with simulated sticks and a simulated Link (`tests/fixtures/`, `tests/golden/support/`), clicking what a pilot would click. Read the code to find suspects, then prove each one on screen. Don't call the app's functions to skip a step you are judging.

## Journeys to cover

Each starts with empty storage unless it says otherwise, in **OBS** (`?edit&transparent`) and **In-Game** (`?ingame&edit` with `window.ipc`), or with a reason why the two can't differ.

1. **First run, by hand**: two sticks; stick and throttle; one stick; stick and mouse; keyboard and mouse; controller; two sticks with pedals and keys.
2. **First run with Use My Star Citizen Bindings**: everything found; one job missing; two identical sticks; nothing found; Link not running; Cancel at each question.
3. **Each ending of setup**: telemetry picks, choose a ship, arrange my own, and leaving early at each step.
4. **The other doors on the welcome**: Explore on My Own, Add Devices One by One, Import a Profile.
5. **A pilot who already has a layout**: after an update (keep and start over), New From Template, the bindings bar, a blank profile, an imported file.
6. **Ship Layouts**: on an empty profile, on your own widgets, on another ship's layout, on the same ship; each look, each place choice, Back and Cancel; then a second and a third ship.
7. **Ship Detection** off, on, and on with no game running: first ship, second ship, back to the first, a ship with no layout, on foot, with the editor open and closed.
8. **Capture Cockpit**, then each button on the bar that offers a ship.
9. **Each game type**: one that isn't built can't be picked, and nothing pretends it can.
10. **Undo, reload, switch profiles and Reset All** after each of the above.

At every screen, weigh what this pilot has and has already said against what is preselected, what the main button does, whether every sentence is true for them right now, and where Back, Cancel, Esc and closing leave them. After every journey, compare before and after: widgets, bindings, look, names, profiles, settings, and what a viewer sees with the editor closed.

## Flaws found here before, or likely

- A default or recommendation that fights the situation, or forgets what the pilot chose last time.
- A question that doesn't matter until the pilot has customized something.
- Two ways to the same goal where one skips, repeats or renames a step.
- Similar words with different results, one thing with several names, or one name for several things (profile, template, layout, look, display style, group, theme, telemetry, Ship Detection, Link).
- Work that vanishes or comes back without a word; a choice in one profile that changes another; a reset that doesn't reset.
- Text that names something this pilot doesn't have; a checkmark or warning that isn't true.
- Dead ends, and two controls that claim the same result.
- Something AdobeWan asked for that was built on a branch and never reached the app.

## What counts as a finding

Reproduced twice from empty storage, with a screenshot, after you tried to prove yourself wrong: is it a rule, is it said on screen, does a test expect it on purpose? Mark each **confirmed** (you ran it and saw it) or **inferred** (you reasoned it from the code), and say what a simulation can't show.

## The report

Use the correct engineering and UX terms, each with a short gloss the first time (see "Talking to AdobeWan" in `CLAUDE.md`). Start with how many flaws there are, the worst ones and what to fix first. Rank by how many pilots hit it, times what it costs them:

- **High**: a common path gives a wrong or lost result.
- **Medium**: the pilot is misled or redoes something, but can recover.
- **Low**: confusing words or an uncommon path.

Each finding: what happens in one sentence; the exact clicks and which product; what the pilot would expect and the rule it breaks; the smallest fix, and whether it needs AdobeWan's decision; confirmed or inferred, with the code location and the cause.

End with what you found sound, what you couldn't check, and any one cause behind several findings.
