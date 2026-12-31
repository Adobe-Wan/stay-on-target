# UI review checklist

Run this before any release, and before asking AdobeWan to test a build. It exists because a beta build shipped with three capture buttons that all opened the same OBS window, and none of them could capture the game. Every item is something a pilot would notice in the first five minutes.

This list checks screens. To check that the app does the sensible thing on every path between them, run the [logic audit](../.claude/skills/logic-audit/SKILL.md) as well.

## 1. One way in

- [ ] Every action has one visible control. A hotkey may repeat a button; a second button, menu item or panel link may not.
- [ ] Getting-started lists (Make It Yours, the tour) **point at** the real control. They never run the action themselves.
- [ ] `tests/no-duplicate-controls.spec.js` passes. If a new view, menu or panel page was added, add it to `VIEWS` in that test.
- [ ] Each control's label says what happens when you press it, in the words the pilot uses. A button that opens a setup form says so, rather than saying "Capture Now".

## 2. First run, in the real place

- [ ] Open the build in **OBS** as a Browser source (Local file) on a fresh OBS profile, and use Interact. Not only in Chrome.
- [ ] Open it in **Chrome** from the file, too. Both must reach a working overlay without reading the README.
- [ ] Every first-run button does something useful with no setup. A step that needs setup (OBS WebSocket, a password) asks only for what is missing, and only once.
- [ ] Nothing asks for a password, a port or a file unless the pilot chose the thing that needs it.
- [ ] Say in the dialog what can't work in this place, such as "Inside OBS this page can't see other windows".

## 3. Never presume the pilot's setup

- [ ] No template or step assumes hardware (pedals, a throttle, two sticks) or what an input does (pedals are yaw). Ask, or offer a choice.
- [ ] Keyboard, mouse, gamepad and unusual inputs (accessibility setups) all reach a working layout.

## 4. Defaults that look right on stream

- [ ] A new widget shows a background only behind the input graphic, not a large panel.
- [ ] Values are plain percents placed along their axes. Words such as L/R and U/D are off unless the pilot turns them on.
- [ ] Each sample or reference picture shows its real shape. A 21:9 sample must not look like the 16:9 one.
- [ ] Check at 1280x720, 1366x768 and 1920x1080: the toolbar stays on one row and nothing covers a widget.

## 5. Settings that carry over

- [ ] OBS keeps one browser storage for every local page, so a new copy opens the old copy's layout. The build says so once (What's New) and offers Reset My Layout for a ship layout.
- [ ] Old saved layouts look the same after the upgrade. A new default only applies to new widgets.

## 6. The words around it

- [ ] Before a release: the guides, the read-me files and the release notes passed [the guides check](../RELEASING.md#the-guides-check-every-release), with pictures from this version.

## 7. Proof before asking for a test

- [ ] Checks is green on the commit being tested or released (see [TESTING.md](TESTING.md); don't run the gates again by hand). If a failing test was changed, the PR says why the old expectation was wrong.
- [ ] Screenshots of every changed screen are in the PR, taken in the size a pilot uses.
- [ ] The test request has the exact zip attached and numbered steps, with what you should see after each step.
