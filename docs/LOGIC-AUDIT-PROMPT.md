# Logic audit prompt

A UX review looks at one screen at a time and asks whether it is clear. This audit asks something else: **does the app do the sensible thing for this pilot, given what they just did?** AdobeWan asked for it on 2026-12-23, after several UX reviews missed two flaws: the ship wizard suggested a new profile to a pilot who had changed nothing, and the setup skipped a step for pilots who used their Star Citizen bindings.

Run it before a release, and after any change to first run, binding, Ship Layouts, profiles or Ship Detection. To run it, paste everything below the line into a new thread.

---

Audit Stay On Target for flawed logic and inconsistencies. **Read only: do not change app code.** The result is a ranked report.

## Before you start

1. Fetch the latest `main`. Write down the commit and the version you audited.
2. Read `CLAUDE.md`, `docs/PRODUCT-RULES.md`, `tests/golden/README.md` and `docs/regression-report.md`. The rules say what the app must do. The golden tests say what already worked. A rule AdobeWan set is not a flaw. If two rules pull against each other, report that as a question.
3. Look at open pull requests and other threads. List what is already being fixed, and leave it out of the ranking.

## How to look

Use the real app in a browser, with simulated sticks and a simulated Stay On Target Link (`tests/fixtures/`, `tests/golden/support/`). Click what a pilot would click. Do not call the app's functions to skip a step you are judging. Read the code to find suspects and causes, then prove each one on screen.

At **every** screen, answer these before you click:

- What does this pilot have, and what have they already told the app?
- What is preselected, and what happens if they just press the main button?
- Is every sentence on the screen true for this pilot, right now?
- Which choices here make no difference to this pilot?
- What would they expect next? What came next on the other paths?
- If they press Back, Cancel, Esc or close the window, where do they land, and can they get back?

After every journey, compare before and after: widgets, bindings, look, colors, name, number of profiles, settings, and what a viewer sees with the editor closed.

## Journeys to walk

Start each one as a first-time pilot with empty storage, unless it says otherwise. Do every row in **OBS** (`?edit&transparent`) and in **In-Game** (`?ingame&edit` with `window.ipc`), or say why a row can't differ.

1. **First run, by hand**, once for each kind of pilot: two sticks; stick and throttle; one stick alone; stick and mouse; keyboard and mouse; controller; two sticks with pedals and keys.
2. **First run with Use My Star Citizen Bindings**: everything found; one job missing; two identical sticks; nothing found; Link not running; Cancel at each question.
3. **Each ending of setup**: telemetry picks, choose a ship, arrange my own, and leaving early at each step.
4. **The other doors on the welcome**: Explore on My Own, Add Devices One by One, Import a Profile.
5. **A pilot who already has a layout**: after an update (Keep and Start Fresh), New From Template, the bindings bar, a blank profile, an imported file.
6. **Ship Layouts**: on an empty profile, on your own widgets, on another ship's layout, on the same ship. Each look, each place choice, Back and Cancel. Then pick a second and a third ship.
7. **Ship Detection off, on, and on with no game running**: first ship, second ship, back to the first, a ship with no layout, on foot. Do it with the editor open and closed.
8. **Capture Cockpit**, then each button on the bar that offers a ship.
9. **Each game type**. For one that isn't built, check that it can't be picked and that nothing pretends it can.
10. **Undo, reload, switch profiles and Reset All** after each of the above.

## What to hunt for

1. **Defaults that fight the situation.** The preselected or recommended choice is wrong for what this pilot has or just did, or forgets what they chose last time.
2. **Choices that don't matter yet.** The app asks about something that only counts once the pilot has customized something.
3. **Steps that depend on the door.** Two ways to the same goal, and one skips, repeats or renames a step.
4. **Same words, different result.** Two buttons that sound alike do different things, or one action behaves differently in two places.
5. **Work that gets lost.** Bindings, looks, names, extra widgets or settings that vanish, or come back, without being told.
6. **State that leaks.** A choice made for one profile changes another. Something shown or hidden here stays that way there. A reset that doesn't reset.
7. **Sentences that aren't true.** Text that names a button, step, template or product part that isn't there for this pilot. Check every button name and every "on the left" against the screen.
8. **One thing, many names, and one name for many things.** List every word for: profile, template, layout, ship layout, look, display style, group, theme, telemetry, Ship Detection, Link.
9. **Dead ends.** The pilot is told to do something they can't do from there, or a cancel drops them somewhere with no way back.
10. **Two controls that fight.** Two settings that both claim the same result, or two ways into one feature.
11. **Checkmarks and warnings that lie.** Something ticked that the pilot didn't do. A warning that can't fire, or that fires when all is well.
12. **Fixes that never arrived.** Something AdobeWan asked for that was built on a branch but isn't in the app. Check the notes and older branches against what you see on screen.

## Before you call it a flaw

- Reproduce it twice from empty storage and keep a screenshot.
- Try to prove yourself wrong. Is it a rule from AdobeWan? Is it said on screen somewhere? Does a test expect it on purpose?
- Mark it **confirmed** (you ran it and saw it) or **inferred** (you reasoned it from the code). Never mix the two.
- Say what a simulation can't show: real sticks, real OBS, the real game.

## The report

Write it for AdobeWan, who is a designer, in plain language. No code words in the finding itself.

Start with the answer: how many flaws, the worst ones, and what to fix first. Then rank by **how many pilots hit it, times how much it costs them**:

- **High**: a common path gives a wrong or lost result.
- **Medium**: the pilot is misled or has to redo something, but can recover.
- **Low**: confusing words or an uncommon path.

For each finding give:

- **What happens**, in one sentence.
- **Where**: the exact clicks, and which product.
- **Why it is flawed**: what the pilot would expect, and the rule it breaks if there is one.
- **Suggested fix**: the smallest change that makes it right, and whether it needs AdobeWan's decision or a plan first.
- **Confirmed or inferred**, and the code location in small print.

End with what you walked and found sound, what you could not check, and any pattern behind several findings. One root cause fixed once is better than five patches.

Write "AdobeWan" for the owner. No real names or email addresses.
