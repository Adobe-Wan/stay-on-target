# Stay On Target: product rules

These are the rules AdobeWan has set for Stay On Target. Every change must fit them. Each rule names where it came from, so nobody has to guess whether it is a rule or an opinion.

- **AdobeWan** with a date means AdobeWan said it. Treat it as fixed.
- **Research** means it was looked up to support a rule. It can be wrong; check before leaning on it.
- **Not decided** means nobody has ruled yet. Ask AdobeWan; do not pick for them.

If a rule here is wrong or out of date, say so to AdobeWan and change it here in the same pull request as the code. Do not work around a rule quietly.

## Rules by topic

Read the topic you are changing. The rules on this page apply to every change.

| Topic | What it covers |
| --- | --- |
| [Setup and bindings](rules/setup-and-bindings.md) | Game types, the flight model, devices, keyboard defaults, first run, setup's screens, Start Over |
| [Overlays](rules/overlays.md) | The overlay switches, Boost Glow, Quantum Travel, Experimental Features, Stay on the Dash, Speed Wall, Hull and Shield |
| [Widgets and the editor](rules/widgets-and-editor.md) | Sizes, values, effects, keep-clear zones, borders, snapping, Layers, Pick |
| [Ship layouts](rules/ship-layouts.md) | Display Style, Projection light, placing a ship, when a new profile is suggested, sample layouts |
| [Link, saved data and updates](rules/link-data-and-updates.md) | Profiles, what Link and In-Game read, keys, the mouse, Star Citizen's bindings, saturation, Check for Updates, What's New |
| [In-Game](rules/in-game.md) | The overlay window, its hotkeys, controllers, sharpness and wide screens |

## What the product is

Stay On Target is a single HTML file (`StayOnTarget.html`) that draws a pilot's inputs (sticks, pedals, throttle, keys, mouse) over their stream as an OBS Browser source. It runs offline, from disk, with no server and no network requests. Streamers and pilots who coach others use it to show and review how they fly.

The first major release is for **Star Citizen**. (AdobeWan, 2026-12-15: "we will focus on Star Citizen for our first major release. Arguably the most complex.")

## Glossary

- **HOSAS**: Hands On Stick And Stick. Two sticks.
- **HOTAS**: Hands On Throttle And Stick. One stick, one throttle lever.
- **HOSAM**: Hands On Stick And Mouse.
- **6DOF**: six degrees of freedom, the six jobs above.
- **Twist**: rotating a stick's grip (often the Rz axis).
- **Toe brakes**: the two small axes on rudder pedals, one per foot.
- **Job**: what an input does in the game (roll, throttle). **Input**: the physical control. **Binding**: the saved link from an input to a widget.
- **Twin sticks**: two sticks with the same USB name and ids. AdobeWan flies two VIRPIL Alpha Primes plus VKB T-Rudder pedals. Twins are told apart by their order among identical devices, never by slot number alone.
- **Template**: a starting layout. **Profile**: a pilot's saved layout and bindings.
- **Overlay mode**: what OBS shows (widgets only). **Edit Mode**: the editor around it.

## Design rules for everything

All from AdobeWan unless marked.

**Words**

- US spelling everywhere: center, color. Never centre, colour. (2026-10-06)
- Every button is Title Case: "Add to Overlay", "Load My Own Screenshot". (2026-10-06)
- A label says what happens when you press it, in the pilot's words. Terms must explain themselves. (2026-12-15)
- The owner is written as **AdobeWan** in every file, commit, pull request and release note. No real names or email addresses anywhere. (2026-10-17)

**One way in**

- Every feature has exactly one visible control. No two buttons, menu items or panel links may open the same thing. A hotkey may repeat a button. (2026-12-15, after three capture buttons opened the same window)
- Getting-started lists and tours **point at** the real control. They never run the action themselves.
- The **right-click menu** counts like a hotkey: it shows only on a right-click (or Shift+F10), and every item repeats a button, a Layers gesture or a key the editor already has. It may never be the only way to do something. (2026-12-16: AdobeWan asked for "right-click quick options such as ungroup" and said yes to the plan that put it under this rule; the rule's wording is Claude's.)
- `tests/no-duplicate-controls.spec.js` enforces this, the right-click menu included. Add every new view to it.

**Look: Verseglass**

- The editor uses the Verseglass design system: dark, blue-leaning frosted glass, WCAG AA contrast. Use its tokens (`--vg-*`); do not add one-off colors or sizes. (2026-10-24)
- The border across a cut corner is as strong as the straight edges, at every display scaling (AdobeWan, 2026-12-29: "the corners still look like they lack border"). Draw it as a filled band under the clip, never as a rotated 1px line.
- The same goes for everything we design, on the overlay too: "Be sure the colors and everything are tied to verseglass tokens. That should be a global requirement. If we design something that verseglass can't do- we have the conversation as to whether to add it." So a design Verseglass can't express is a question for AdobeWan first, not a one-off value. A saved layout still looks the same after an update. (2026-12-27)
- Where the overlay's values live: a maker's colors are written once, in the Verseglass makers block of `StayOnTarget.html` (`Verseglass.maker`); the Color Themes and the editor's accent read them there. How strongly each part of a widget shows is a `--vg-gauge-*`, `--vg-bevel-*`, `--vg-key-*` or `--vg-heat-*` token, the same for every maker. To change one, change Verseglass first, then paste its block again. (2026-12-27)
- **Base 4**: every space, radius, size, font size and line box is a multiple of 4 px. Strokes (1 px lines, 2 px rails) are the only exception. (2026-10-24)
- **The pattern owns the gap.** The space between a control and the note under it is set once, by the shared setting rule in `StayOnTarget.html` (Verseglass's Setting component), never screen by screen: the note sits 4 px (`--vg-space-1`) under its buttons, 12 px text in `--vg-text-2`. A new kind of screen joins that rule. AdobeWan, 2026-12-29: "have verseglass incorporate a rule so things like this don't happen in the future." `tests/editor-look.spec.js` measures it.
- A label sits next to its field (paired boxes, like Figma). No label on the far left with its value on the far right. (2026-10-17)
- Wide, open typefaces, the same on the widgets as in the editor. No web fonts: the file carries them and works offline. (2026-10-24, widgets 2026-12-27)

## Quality gates before anything is called done

The gates are "Done means", "Look at the details", "Golden tests" and "Tests run once" in [CLAUDE.md](../CLAUDE.md). This is where they came from.

- **No duplicate controls, check against AdobeWan's words and not the build, walk the first run, never assume a mapping, keep binding state clean.** AdobeWan, 2026-12-15, after a beta build failed at its first step.
- **A test request comes with the exact zip attached and numbered steps**, with what the pilot should see after each step. (AdobeWan, 2026-12-14)
- **Look at the details, and run tests once.** AdobeWan, 2026-12-28: "These excessive tests and misses on small details are becoming more common than they ever were before." The wording of the steps is Claude's. What each one would have caught:
  - Measure against something else: the Hull and Shield bar shipped 4 px off center because its tests compared it only with itself.
  - Check each download: You're Set stretched a broken-image icon in Lite and In-Game, which have no cockpit screenshots.
  - Check that the game gets its clicks and keys back: In-Game kept them after the editor was closed from the page.
  - No silent limits: a 64 px limit nobody asked for moved the Gladius's light away from its lens.

`docs/ui-review-checklist.md` is the longer pre-release checklist.

## What only a person with the hardware can verify

Automated tests use a simulated Gamepad API in headless Chromium. They cannot show any of the following. Say "not verified on hardware" for each one that applies, and ask AdobeWan to check it.

- **Real devices**: what a real stick, throttle or pedal set reports (axis numbers, resting values, noise, calibration), and whether twin sticks come up in the same order after a replug or reboot.
- **OBS itself**: the Browser source and its Interact window, OBS's cached copy of the page after an update, storage shared between local pages, and what OBS's older Chromium supports.
- **Input while the game has focus**: OBS may stop passing inputs to the page; keyboard keys never arrive in the background.
- **The four-controller limit** in Chromium and OBS.
- **Capture**: the OBS WebSocket with a real password, capturing a real game window, pasting inside OBS Interact.
- **Performance** on a GPU-busy machine while the game runs, and anything about G-Sync.
- **How it looks on stream**: legibility over a real cockpit, and whether a size feels right.

## Risky changes: plan first

The list, and what a plan says, are under "Needs AdobeWan's yes first" in [CLAUDE.md](../CLAUDE.md).
