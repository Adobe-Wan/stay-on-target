# Stay On Target: product rules

These are the rules AdobeWan has set for Stay On Target. Every change must fit them. Each rule names where it came from, so nobody has to guess whether it is a rule or an opinion.

- **AdobeWan** with a date means AdobeWan said it. Treat it as fixed.
- **Research** means it was looked up to support a rule. It can be wrong; check before leaning on it.
- **Not decided** means nobody has ruled yet. Ask AdobeWan; do not pick for them.

If a rule here is wrong or out of date, say so to AdobeWan and change this file in the same pull request as the code. Do not work around a rule quietly.

## 1. What the product is

Stay On Target is a single HTML file (`StayOnTarget.html`) that draws a pilot's inputs (sticks, pedals, throttle, keys, mouse) over their stream as an OBS Browser source. It runs offline, from disk, with no server and no network requests. Streamers and pilots who coach others use it to show and review how they fly.

The first major release is for **Star Citizen**. (AdobeWan, 2026-12-15: "we will focus on Star Citizen for our first major release. Arguably the most complex.")

**Stay On Target In-Game** (`ingame/`, started 2026-12-20; AdobeWan: "Start development on the overlay standalone EXE version that does not use OBS. Overlays the inputs on your screen based on the ship the Telemetry provides.") shows the same `StayOnTarget.html` in one transparent, click-through, always-on-top window over the game. Rules for it:
- One page for both. In-game mode is `?ingame` plus the app's `window.ipc`; without both the page is exactly the OBS/browser page. In-game it is transparent in the editor too and hides Capture Cockpit and the preview chip (the live game is the background). Every other control is the same control, once.
- The window never takes focus while flying. Ctrl+Alt+E (or the tray) opens the editor over the game and leaving it gives the game its focus back; Ctrl+Alt+H hides the window itself (not just transparent). Hotkeys are read with GetAsyncKeyState, never registered, so the game keeps every key.
- The app reads only the keys the page's keycap widgets show, and how far the mouse moves while the page has a Pitch / Yaw widget and Star Citizen is in front. Nothing is injected into the game, no driver or hook, no game memory or files.
- The window is click-through at launch, so the page says how to begin (AdobeWan, 2026-12-21: "When the .exe launches, everything clicks through it. We need to tell the users to press Control+Alt+E to begin."): a note at the top of the screen until the editor first opens in-game, always while the layout is empty, and for 12 seconds at each later launch. After each exit from the editor it says for 12 seconds that Ctrl+Alt+E opens it, until Ctrl+Alt+E (or the tray's Edit Layout) has been used once. No text shown in-game says E opens the editor: E only closes it. Never in OBS or the browser.
- Controllers in-game come from the app, not WebView2's Gamepad API (AdobeWan, 2026-12-21: "my Pedals and joysticks were not being detected by the .exe"). The app reads HID controllers through Raw Input (background input on) and Xbox-style pads through XInput, with Chromium's ids, axis numbers and button numbers, so a layout bound in OBS works unchanged; the page's `navigator.getGamepads()` returns the app's list first, then any controller only the browser lists. Tray › Controller Report shows both lists side by side.
- In-game draws at most 60 frames a second while inputs move, and nothing at rest.
- Widgets must look sharp at every resolution: each widget canvas sits on whole screen pixels with one bitmap pixel per screen pixel (checked at 1080p, 1440p, 3440x1440, 5120x1440 and 4K, at 100%, 125% and 150% Windows scaling in `tests/ingame.spec.js`).
- Ship layouts, emitters and beams map onto the 16:9 area in the middle of a wider screen (the game shows the cockpit the same height and adds view at the sides); on any 16:9 screen nothing moves. Keep-clear zones still stretch to the full width (not changed yet).
- Ship detection: Link's reader runs inside the app unless Stay On Target Link is already running; the page talks to `ws://localhost:2943` either way.

## 2. Game types come first

AdobeWan, 2026-12-15: setup starts by asking **what type of game** the pilot is mapping for, before they pick their inputs. The game type decides which jobs exist, so nobody playing a flight sim is asked to bind a strafe that their game does not have. The long-term aim is any game a content creator streams.

| Game type | Examples | Jobs that exist | Jobs that do not exist |
| --- | --- | --- | --- |
| **Space (six degrees of freedom)** | Star Citizen, Elite Dangerous | Pitch, yaw, roll, strafe left/right, strafe up/down, throttle (forward/back) | none: the craft can move in any direction at any time |
| **Flight sim** (planes in air) | DCS, Microsoft Flight Simulator | Pitch, roll, yaw (rudder), throttle, wheel brakes | Strafes |
| **Racing** | any driving game | Steering (left/right), accelerator, brake; often clutch, handbrake and gear shifts | Strafes, pitch, roll |
| **FPS** | any shooter | Gamepad: move stick, look stick, triggers, face buttons. Or mouse and keyboard: WASD to move, mouse to look | Flight jobs |

Status:

- **Space is the only type being built and hardened now.** Everything in section 3 is the Space model.
- Flight sim, racing and FPS are **not built**. Do not build them, and do not add their jobs to the Space flow, until AdobeWan asks.
- The game type question as the first setup step is a rule from 2026-12-15. Whether a given build has it yet is a fact to check in the app, not to assume.

### Then the inputs the pilot uses

AdobeWan, 2026-12-15: after the game type, the welcome asks the pilot to **select the flight inputs they use**: Joystick, Throttle, Pedals, Keyboard, Mouse, Controller. Two joysticks make a HOSAS setup. Pedals are one input among the others, not a lone checkbox beside a list of named setups. Setup then asks only for the jobs that game type has, on the inputs that were selected.

Research notes behind the table (not AdobeWan's words): flight sims bind pitch, roll, rudder and throttle as their primary axes and treat left and right toe brakes as separate axes; Elite Dangerous has the same six axes as Star Citizen. Helicopters (collective) and per-engine throttles are **not decided**.

## 3. The Space flight model

AdobeWan, 2026-12-15. This has been misread more than once; read it twice.

There are six jobs. Each is **one axis**. Any job can live on **any device**.

| Job | Axis | Directions |
| --- | --- | --- |
| Pitch | rotation | nose up / nose down |
| Yaw | rotation | nose left / nose right |
| Roll | rotation | roll left / roll right |
| Strafe left/right | movement | slide left / slide right |
| Strafe up/down | movement | rise / sink |
| **Throttle** | movement | forward / back |

- Strafe up/down is one axis. Strafe left/right is another axis. Forward and back is **throttle**, a third axis of its own.
- **Never say "strafe forward" or "strafe back" to the pilot.** Forward/back is throttle. A stick that strafes carries left/right and up/down, not forward/back.
- In HOSAS the left stick typically does strafe up, down, left and right. Throttle can be on pedals, a button, a twist, anything.
- AdobeWan's own setup, as one example only: left stick = strafes, left twist = roll, pedals = throttle. "Not everyone will do it that way."

### Never assume what a device does

AdobeWan, 2026-12-15 (also quality gate 4 below):

- Never presume what a device or axis maps to. **Ask for the flight job, then let the pilot show the input on whatever device they use.** This is also an accessibility rule: setups vary.
- In Star Citizen the game itself can answer (AdobeWan, 2026-12-22): **Use My Star Citizen Bindings** reads each job's control from the game's file, then **Check Your Controls** opens filled in and the pilot checks it. Reading what the pilot set in the game is not assuming. Any job the file can't answer (a second slider, one of two identical sticks) is asked as above, that job only. A stick with one of its two jobs in the file keeps that one bound and is asked only the other. A widget the pilot bound by hand is never changed by the file.
- **Any controls** (AdobeWan, 2026-12-26: "create a flexible tool that serves anyone nearly out of the box"; plan approved 2026-12-27, the details are Claude's). A hat, two buttons and two keys count as controls, from the game's file and by hand, so HOSAM, HOTAS with a hat, and mouse and keyboard set themselves up. For each job the first of these that the pilot has: their own control in the file; the game's default on the first stick, unless they gave that control another job; the mouse, on pitch and yaw, unless they cleared it; keys. Rebind offers the others. A hat, button or key never goes on by itself in setup: it is shown first and waits for Use This. Pedals keep to axes.
- **What Do You Want to Show?** (AdobeWan, 2026-12-27: "have them choose which they want to use. Right now it defaults to joysticks - a user may have a joystick bound but wants to display their mouse instead"). It comes after Use My Star Citizen Bindings when the file has both a controller and the mouse for flying. Nothing is picked beforehand. The names are AdobeWan's: **Joysticks (HOSAS)**, **Mouse and Keyboard (M&K)**, **Joystick and Mouse (HOSAM)**, **Joystick and Throttle (HOTAS)**, and **Other / Custom**, which goes through the binding wizard one control at a time. "Everyone having pedals is an assumption": each card names only the controls the file has, says what each one shows, and pedals or a throttle appear only when they fly something. A controller whose name doesn't say what it is stays "Controller". A job that isn't on what the pilot picked shows what does fly it. Each profile keeps its pick when the game's file changes later. The input icons are used here only; the joystick, throttle, pedals and key move with the pilot's own controls, and the mouse stays still. While nothing happens the joysticks lean left and back, slowly and with a longer rest than the move (AdobeWan, 2026-12-27: "have them idly do it at a frequency and pace that isn't distracting"). With less motion asked for they don't sway.
- **Widgets keep the HOSAS spots** whatever flies them: Strafe left, Roll and Throttle in the middle, Pitch / Yaw right, also when that is the mouse, keys or two bars.
- **Keys fly the same widgets as sticks** (AdobeWan, 2026-12-27: "Think critically about what Twitch viewers would be interested in seeing", then "offer both as options. Make the new layout the default"). W, A, S, D and the rest move Strafe, Throttle and Roll, and each key's name lights at the end it pushes toward, in place of a percent that could only say 0 or 100. The names sit in the rows of the axis values (AdobeWan: "The key labels aren't aligned with the axis values"). A key is on or off, so its dot goes halfway, onto the grid line, and never covers a name. **Show Keys As** (Check Your Controls and the Theme window) switches to **Keycaps**, one per key. The choice is kept for the next setup.
- **No setup adds mouse buttons** (AdobeWan, 2026-12-27: "Don't display left and right mouse button ... Viewers can clearly see when the pilot is shooting because...the guns fire"). Saved layouts keep theirs.
- **Choosing overlays** (AdobeWan, 2026-12-28: "users will need to choose which elements they want. Input Overlays, Status Overlays, Speed Wall Indicators - we want it easy to toggle these elements on. For now group them in the step where the Quantum and Boost glow toggles are and default them to on"). You're Set lists the five switches under Show Over Your Game; the Theme window has the same rows with their options. All are on in a new setup. Input Overlays is the layout's widgets: Off hides them in flight, never in the editor. A small window drops the pictures, then the hints, so every switch and Next stay in view (`tests/overlay-switches.spec.js`).
- **Boost Glow** (AdobeWan, 2026-12-27: "Since Boost can apply to any thruster direction, make it work on the 'active' part of all widgets and glow . Have a subtle 'pulse' effect in the direction of the input so it looks like energy. We want this to be noticeable but not distracting"). While the game's telemetry says the ship is boosting, the pushed part of every flight widget glows and one soft band of light runs from rest to the input. A widget at rest doesn't glow. It needs Ship Detection. The switch is on You're Set, at the end of setup, and in the Theme window. A new setup turns it on: AdobeWan asked for "active by default", so it is the exception to effects starting off. It is one switch for every profile, and a saved layout stays without it until the pilot turns it on or runs setup again. The pulse is a blending mode (AdobeWan, 2026-12-27: "make the pulse a blending mode effect so it works on all manufacturer colors"), and its light, timing and halo sizes are Verseglass tokens (`--vg-pulse-*`, `--vg-duration-pulse`, `--vg-glow-*`).
- **Quantum Travel** (AdobeWan, 2026-12-27: "a kind of 'lightspeed' indicator that replaces the sticks while in Quantum ... look like a HUD element for each manufacturer, with transparency"; approved after twelve rounds: "I'm happy with this. Implement it"). A glowing dot draws the maker's portal as far as the game's calibration has come, and backs up when that falls ("Keep the behavior for the product"). It starts as soon as the drive calibrates, before the pilot commits to the jump (AdobeWan, 2026-12-27: "I expected the animation for quantum to initiate while aligning in game"), and stays complete until the jump or until the calibration is lost. On the jump the stick dots merge and everything flies through; the tunnel is square, never stretched, has no border, fades at its edges and is about three times the stick's height ("grow 200%. The radar adds zero value in quantum anyway"); the time to arrival is the only number. The destination grows by kind (planet, station, surface, asteroids, marker), found by exclusion and never by a list of every place. No camera shake. Quantum in Star Citizen is mostly circular: only ARGO, Drake, Grey's, Kruger, Esperia, Banu and Gatac have other outlines. On by default (AdobeWan, 2026-12-27: "enable the quantum travel toggle by default"), and an update turns it on for layouts saved before it too (AdobeWan's yes, 2026-12-27, an exception to a saved layout looking the same after an update). A pilot's Off holds. One switch for every profile.
- **Speed Wall** (AdobeWan, 2026-12-27, from an idea by Yie: "a visual indicator on the edge of the screen", "subtle, but when you are 'slamming' the wall we want an indicator that says 'Wall' and blinks", "Keep it to the edges"). The wall is a direction the pilot holds while the Gs are gone: "Do it when your Gs are <1.25 and dropping. This may need to be dialed later or configured by the user." So **Red Below** offers 1.25 G (the default), 2.5 G and 3.5 G. Yellow, orange and red are Verseglass's alert colors, the same for every ship; it is a soft, see-through light from the edge (AdobeWan, 2026-12-28: "The speedwall effect is too subtle at the edges of the periphery ... Some kind of gradient perhaps?", then "make the edge glow the default new speedwall indicator"), which took the place of thin lines everywhere, saved layouts too. Forward lights all four edges, back the four corners. It flashes once at the hit and settles while the push is held, with a few sparks at the hit ("Emphasis on subtle, like those of the quantum ring"). On in a new setup (AdobeWan, 2026-12-28), off in saved layouts; one switch, on You're Set and in the Theme window, for every profile. The game gives speed and Gs without a direction, so the direction comes from the layout's own strafes and throttle, held at 85% or more. Claude's choices, open to change after test flights: silent in NAV mode, which is for travel, rather than only shown while boosting ("We don't necessarily want to spam the user when they are just traveling A-B"); quiet in an atmosphere, landed, in Quantum and while braking; the limit scales down for a direction that pushes with less than 5 G; two directions at once show only the wall itself.
- **Hull and Shield** (AdobeWan, 2026-12-27: "It is high value to a pilot to know how much Hull and Shield their ship has, with a percentage"). "have health always be green and shields always blue on all manufacturers." From half down each blends "Yellow at 50%, Orange at 25%, shifting toward red at 0%". Three positions ("Make both of them options", plus "a continuous bar option"); it starts on the bar. The bar is small ("It's currently a big large and in the way") and both drain right to left ("like it's a big HP bar"); each keeps its own bar, since "there will be cases where hull is missing but shields are full". Ships with four shield faces show each one, beside the ship diagram only ("fighters do not"); nothing calls out a direction. Nothing blinks. On in a new setup (AdobeWan, 2026-12-28), off in saved layouts; one switch, called Status Overlays, and one position for every profile. The game reports no armor, so none is shown; when it does, the design is three across: Hull, Armor, Shield ("I like the three across w. 2 across for now until we have the data we need"). A value the game doesn't give is left out, never drawn as 0. NAV mode raises no shield alarm (Claude's choice, not verified on hardware). **It never covers a radar or the crosshair** (AdobeWan, 2026-12-28: "make sure they do not overlap radars"): `tests/hull-shield.spec.js` checks every ship in all three positions. **The bar sits as close to the dash as possible** (AdobeWan, 2026-12-28, from the Arrow: "it seems way too high. We want this as close to the dash as possible without occluding the radar or other widgets. If we need to shrink it horizontally and lower the font size that's acceptable. Right now it's going to block the target you're trying to track"): each ship has its own height in `HULL_BAR_Y`, measured on its cockpit picture and kept clear of that ship layout's own widgets, and the bars are 88 px wide with 8 px numbers, which fits between the Arrow's speed and afterburner readouts. A new ship picture needs a line there. It never goes lower than 676, so it stays above Arena Commander's score tally, which pops up from 706 to 806 (AdobeWan, 2026-12-28: "The Arena Commander Score tally pops up where I have the bar placed"). In the bar position they are stacked, Shield over Hull, centered on the crosshair and equally long, each percent at its own bar's end (AdobeWan, 2026-12-28: "Many games stack the bars"). There are no names ("Do we even need the labels?"): Shield is solid, Hull in 5 segments ("I also like 5 segments instead of 10"), and each keeps its blue or green outline, so they stay apart without color ("Colorblind-Safe Differentiation") and an empty one reads as long as a full one. Both have the same straight ends ("why do we have a / / shape over a | | shape"), and no corners, frame or glass around them ("Disregard the corners", "Bars without glass"). They are always at full strength, undamaged too: dimmer versions were tried ("it still seems too bright") and dropped after flying them ("I guess I was wrong about the dim colors, they blend a little too well", then "make it full strength", 2026-12-28). **It is edited like a widget** ("Make them also editable elements like the inputs, so I could move them myself"): drag, snap, arrow keys, X and Y, Size, Layers, Undo. A spot the pilot picks is kept per position and holds for every profile and ship (`hullAt`); Reset Position and Size goes back to the ship's own.
- On Start, **Use My Star Citizen Bindings** and **Set Up by Hand** have equal weight (AdobeWan, 2026-12-25: "they don't know they can trust me"): same size, side by side. The card says that Link isn't signed, before Windows does, and that setting up by hand needs no other app.
- Pedals may be throttle, roll or yaw (or strafe). Pedals are not "yaw" by default.
- HOTAS and HOSAS do **not** imply pedals. Pedals are something the pilot adds.
- The same job must not be asked for twice (for example a strafe stick with up/down plus a separate Up / Down bar).
- After every capture, show what was found and let the pilot try again. A clean move goes on by itself after a pause long enough to read, which holds while the pointer or the keyboard is on the card; **Previous Step** still reaches it afterwards. One in doubt (another axis moved too, another device, a control already used) stops and asks. (AdobeWan's yes, 2026-12-24)

### Keyboard defaults

AdobeWan, 2026-12-15:

| Key | Job |
| --- | --- |
| W / S | Throttle forward / back |
| A / D | Strafe left / right |
| Space | Strafe up |
| Left Ctrl | Strafe down |

A key shown to the pilot is named by its **job** ("Strafe Up"), not only its keycap ("Space key"). Keys must be rebindable, and rebinding must work.

Not confirmed by AdobeWan: Q / E = roll, mouse = pitch / yaw. The v1.14.0 WASD + Mouse template used these and a community wiki lists them (research); confirm before changing them.

### Glossary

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

## 4. Design rules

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
- The same goes for everything we design, on the overlay too: "Be sure the colors and everything are tied to verseglass tokens. That should be a global requirement. If we design something that verseglass can't do- we have the conversation as to whether to add it." So a design Verseglass can't express is a question for AdobeWan first, not a one-off value. A saved layout still looks the same after an update. (2026-12-27)
- Where the overlay's values live: a maker's colors are written once, in the Verseglass makers block of `StayOnTarget.html` (`Verseglass.maker`); the Color Themes and the editor's accent read them there. How strongly each part of a widget shows is a `--vg-gauge-*`, `--vg-bevel-*`, `--vg-key-*` or `--vg-heat-*` token, the same for every maker. To change one, change Verseglass first, then paste its block again. (2026-12-27)
- **Base 4**: every space, radius, size, font size and line box is a multiple of 4 px. Strokes (1 px lines, 2 px rails) are the only exception. (2026-10-24)
- A label sits next to its field (paired boxes, like Figma). No label on the far left with its value on the far right. (2026-10-17)
- Wide, open typefaces, the same on the widgets as in the editor. No web fonts: the file carries them and works offline. (2026-10-24, widgets 2026-12-27)

**Widgets**

- **A widget never changes size while inputs move.** Readouts reserve their width. (2026-10-07)
- Every axis can show a percent. ~~In the default formation (joystick setups and ship layouts) values are hidden, and one click on **Values** shows them.~~ (2026-10-06; formation default kept "as is" by AdobeWan 2026-12-17)
- **Values are on by default, inside the widget** (2026-12-21: "make the % labels appear by default, with a checkbox during the configuration process that defaults to on. Put the % on each axis line... You may need to move the label + bar inside the widget boxes. Put the Roll value underneath the 'arc' in small text as a %... No need to show axis labels, only the values, plus or minus sign, and percent."). New formations and ship layouts show sign, number and percent with no axis letters, laid over the input area (`valueIn`) so the box never grows. Sticks: up / down on the center line at the outer side (mirrored), left / right at the bottom center (AdobeWan picked this on a card, 2026-12-21). Roll: small text under the arc. Throttle: under the bar's center mark. One **Show Values** switch for every widget: its home is the Theme window (T), key V; setup's Check Your Controls and the Ship Layouts Look step show the same switch because AdobeWan asked for it there. The choice is saved in the profile (`settings.showValues`) and new widgets follow it. Saved layouts keep what they had until the pilot flips it.
- Effects start **off**: scanlines, Motion, Float, Flicker, Color Fringe. Pilots add effects step by step. Any new effect starts off too. (2026-10-17) AdobeWan's exceptions: Boost Glow is on in a new setup, and Quantum Travel is on everywhere, saved layouts too. (2026-12-27) Status Overlays and Speed Wall Indicators are on in a new setup. (2026-12-28)
- Padding does not change during a resize. Size sliders scale from the widget's center. (2026-10-17)
- A new default applies to **new** widgets only. A saved layout must look the same after an update. (2026-12-15) One approved exception: the Default theme's accent (#5FD8F5) and the widget typefaces (Barlow, JetBrains Mono) are Verseglass's in "All layouts, saved too". A color or font the pilot picked stays. (2026-12-27)
- Sizes stay subtle and streamer-friendly, and widgets must not cover MFDs, the HUD or the radar. (2026-12-14)
- **Keep-clear zones are advice, not a rule.** A ship layout keeps its positions even where it overlaps a zone, and its zones and the amber warning start hidden. When the pilot sets a ship up on their own widgets (Choose Ship), the zones show, because the widgets were moved to fit them. Show Keep-Clear Zones (the ▾ beside Capture Cockpit) turns them on or off at any time. (AdobeWan 2026-12-17: "The keep clear is advice/a warning. Not a rule. Keep them hidden. But on the custom configuration wizard, show them.")
- **One control, one widget.** A physical control that does one job gets one widget for it. Pedals that are the throttle must not end up as a Throttle bar and a Pedals widget on the same axis. (2026-12-15: "during my bindings it mapped both throttle and pedals...this is strange.") In the build: the check offers My Pedals Do This and the separate bar leaves.

**Borders and ship looks**

- **Border Options** is the one control for a widget's border: its color, opacity, weight, style and Position. The old Border color folded into it (it is no longer in Colors). Style tiles are live previews in the widget's current colors. (2026-12-16: "more universal" than Stroke Options; Sides as "live preview tiles in the colors already selected in the UI")
- Each maker has its own border style, taken from the readouts it projects in its cockpits. When a maker contradicts itself, its **newest** flight-ready ship sets the style; older cockpits keep theirs. (2026-12-16)
- A group of widgets reads as one **mirrored** set: an asymmetric style puts its heavy side Left on the left widget and Right on the right one. A frame never cuts into a stick's input area. (2026-12-16)
- **Display Style**, at the top of the left panel in Edit Mode, switches a ship layout between Instrument Panel, Projection and Minimalist. It is the one visible switch and replaced the Look buttons on the ship's group in Layers. (AdobeWan, 2026-12-22: "In Edit Mode, add a lightweight way to switch between Instrument Panel, Projections, and Minimalist. Something like "Display Style" on the left hand panel.")
- **Switching keeps the pilot's work.** Bindings, names, text and highlight colors, added widgets and removed widgets stay in all three. Instrument Panel and Projection also keep spots and sizes, with no question: only light, glass and tilt change, and **X** swaps the two. Minimalist puts the sticks elsewhere, so it asks before it moves a widget the pilot moved. (AdobeWan, 2026-12-22: "need to be able to swap between instrument panels and projections more easily"; the X key and the details are Claude's.)
- **Projection is lit from the cockpit's own projector.** Where a ship's radar is projected from a lens above the widgets, every beam starts at that same point, at any distance; only a lens inside the radar's disc is left out. (AdobeWan, 2026-12-28, the Gladius: "they should have been able to 'emit' from the same place that the beams that make up the radar emit from, so they would look like part of the cockpit") A 64 px distance limit, Claude's choice on 2026-12-18, had moved the Gladius, Vanguard and Ares to light from below the screen.
- **Light from a ship's own emitter is a soft haze**, not lines: wide, uneven and subtle, with no outline, dot or wedge, so it holds up when head tracking moves the dash away from it. It is a Projector setting (Rays reach > Soft Haze). A layout saved earlier keeps its rays until Reset to Ship Layout. (AdobeWan, 2026-12-28: "Want to make sure things don't look blocky- they should look like natural projector beams that are subtle based on the in-game projectors"; picked from three mock-ups)
- **An emitter the pilot moved by hand stays where they put it** through Display Style, X and Minimalist. Only Reset to Ship Layout, or placing the ship again, puts back the ship's own. (AdobeWan, 2026-12-28: "some of my manually configured projector emitter positions got wiped")
- A widget saved before Border Options has the plain border (All) it always had.

- **Every way of placing a ship layout takes the pilot's own inputs along** (release 3 plan, 2026-12): setup, the Ships window and Ship Detection use one function (`placeShip`). Pedals, keys, mouse buttons and labels come too, bound, beside the ship's group. Pedals with no toe brakes are one axis, so they fill their job's own spot (Roll, Throttle, Yaw); with toe brakes they stay a Pedals widget. A stick whose two jobs are on two devices shows one bar for each, in the stick's spot and frame. A stick or bar is matched by the job the pilot gave it (its axis words, its name, the same axes in another profile, or Star Citizen's own bindings), never guessed; one whose job isn't known stays as it is. The next ship starts in the look the pilot chose last, Instrument Panel until then.
- **A new profile is suggested only when it protects something the pilot made.** (AdobeWan, 2026-12-23: "This profile system is confusing. If I'm using the suggested Drake Buccaneer profile, shouldn't it not create a new profile? I didn't customize anything". The details are Claude's.) A profile still as setup made it goes straight into the ship's layout, bindings kept, with no question. Binding, Show Values and I Don't Use This are part of setup, not changes. Once the pilot changed the profile, Place the Layout asks and suggests New Profile. The same goes for a profile that already holds a ship: as it was placed, replacing that ship is suggested; once the pilot moved or restyled it, New Profile is. Picking a Display Style is not a change. **This Profile** moves the pilot's own widgets; it never adds a second set (that choice is **Add Beside My Widgets**).

**Lining things up**

- **Snapping and alignment go by the input area** (the stick's grid, the bar, the dial), not the box around the name and values. (2026-12-15: "make the snapping apply to the input areas instead of the box surrounding the labels, etc. People will want to line up grids")
- Labels hang off the input without moving it, and the pilot can choose which side a value sits on. (2026-12-15: "users should be able to switch the side that their labels show up on... we want the alignment of those separate labels to be related to the actual input, not the bounding box of the labels.")
- Each value's side is the pilot's choice, per widget: a stick's up / down value left or right and its left / right value below or above; a bar's value below, above, left or right. Defaults are **symmetrical**: the left stick is as far from the center as the right stick, measured by grids and bars, with values mirrored. (2026-12-16: "It should be symmetrical, so the left stick is the same distance from the center as the right stick. The padding/alignment is based on the grids/bars, not the labels. User should be able to customize which side of the widget each axis value/label gets placed.")
- Names in a row must never run into a neighbor's. (2026-12-15, from a screenshot where STRAFE, THROTTLE and PITCH / YAW ran together; the rule's wording is Claude's.)
- **The frame goes around the input too.** Hovering, selecting and the resize handles outline the input area, not the box around the name and values. (2026-12-16: "the bounding boxes in v5 are still around the entire component, not the input itself.") The Keep-Clear warning still outlines the whole widget, because the labels are what would cover an MFD (Claude's choice).

**Layers**

- The left panel is as tall as what it lists, not the whole screen; the layer list gets a scroll bar only when the screen is too short for it. (AdobeWan, 2026-12-22)
- The Layers panel sits on the left and lists every widget, front first, with groups folded open and their members indented. **A layer's name is the widget's Label.** (2026-12-16: "Layer names will be the Labels applied to the widgets.") It replaces the home panel's On Screen list, so there is one list.
- **Pick** takes a color from the pilot's own cockpit capture (which carries their ReShade look), averaged over a 5 x 5 patch. There is one Pick button. (2026-12-16, AdobeWan's yes to the plan)

**AdobeWan's sample layouts**

- They are made for Star Citizen with **Advanced HUD off**, and must say so when picked. (2026-12-15: "minimalist is advised that Advanced HUD be turned off. there should be a warning when it is selected, otherwise it will overlap in game elements")

**Saved data**

- **Several pages, one saved profile.** Every OBS source and window with the overlay open shares one save. A page on stream takes over newer changes by itself, never with a note on stream. No page writes over a save it hasn't seen: changes to different profiles are merged; when both changed the same one, the newest stays (an open editor keeps its own) and the other is kept as "Name (Other Copy)", said once in the editor. An open editor never has its profile switched by another source: that waits until it closes. All sources show the same profile. (AdobeWan's yes to the fix, 2026-12-24; the details are Claude's.)
- Profiles from every earlier version must still load. Old storage keys and profile fields are kept on purpose; do not rename or drop them.
- The page makes no network requests. Imported profiles are untrusted input and are size-limited.
- One exception, set by AdobeWan (2026-12-19): Ship Detection, when the pilot turns it on, talks to Stay On Target Link on the same PC (`ws://localhost:2943`, the helper listens on 127.0.0.1 and ::1 only and refuses website origins). It carries the ship, the seat and whether the ship is landed (2026-12-26, for the mouse) or boosting (2026-12-27, for Boost Glow), and, while Quantum Travel is on, calibration, the time to arrival and the kind of destination, never its name (2026-12-27), while Speed Wall is on, the ship's speed and Gs in space and its master mode (2026-12-28, so it is silent in NAV), and, while Hull and Shield is on, the hull, the shield, its faces and the master mode (2026-12-27), nothing else. Off by default. Two ways in, both writing the same setting (AdobeWan said go, 2026-12-20): Settings › Ship Detection, first in Settings, and Let Telemetry Pick My Ship on setup's Pick Your Ship. **Setup is four screens** (AdobeWan's yes, 2026-12-24, in place of the two steps of 2026-12-20), the same in OBS and In-Game: Start, Check Your Controls, Pick Your Ship, You're Set. At most 4 clicks with Use My Star Citizen Bindings and 7 by hand for two sticks, moves counted apart (`tests/setup-walk.spec.js`). Everyone starts in Instrument Panel; Display Style changes it. What the bindings and telemetry read is said beside the button that turns each on, with no dialog after it. No tour or tip starts by itself. The welcome no longer has its own Start With a Ship Layout button; Ship Layouts in the toolbar (S) stays. Settings › Ship Detection's choice reads Pick Layouts: Manually / With Telemetry, and the Ship Layouts window says which one is on (2026-12-20, same ask). Only Settings and that button switch it. On Pick Your Ship it is the first choice and already picked (AdobeWan, 2026-12-26: "the top option after the user sets their bindings, and have it pre-selected"), and it says it requires Stay On Target Link, included in the folder. Nothing is read or connected until the pilot presses Next. With Ship Detection on, the same connection also lights keycap widgets while the game has focus (2026-12-21: "can we really not display key presses? There has to be a way."): the page sends Link the keys its keycap widgets show (`watch`, at most 32) and Link sends back only their up / down changes (`kd`). Settings › Ship Detection › Show Keys While You Fly turns it off. Link never reads any other key and keeps no log. Link and In-Game read keys only while Star Citizen's window is in front (AdobeWan, 2026-12-28: "Don't record keys unless star citizen is the focus"), on every channel, because LIVE, PTU and the rest all run `StarCitizen.exe`. In-Game's own Ctrl+Alt+E and Ctrl+Alt+H work at any time. A page with `Origin: null` connects only with the key Link writes into `link-key.js` beside the page (`link/src/page_key.rs`), so a website can't read the ship or the bindings. It takes `watch` and `keys` only from OBS (`http://absolute`), never from an `Origin: null` page, because a sandboxed frame on any website sends that too (2.1.2 security fix, AdobeWan's yes 2026-12-24). Stay On Target In-Game reads the same keys itself.
- **Check for Updates** (AdobeWan, 2026-12-28: "Even if it was a Check for Update .exe that they could opt into using? ... Similar to my get test build.cmd", then "proceed with the update plan"). `Check for Updates.cmd` sits in every download and is the only thing that goes online: running it is the opt-in. It asks before it changes anything, keeps the pilot's own files and never installs an older version. The page itself still makes no network requests.
- **What's New** (same day: "they'll be asked if they want to reset their layouts or keep them. If we add new overlays or options, we should call them out when a user updates"). Once after an update, as the editor opens: up to three overlays a saved layout keeps off, each with its switch, the rest as one line each, then **Keep My Layout** (already picked) or **Reset My Layout**. Reset keeps the bindings and leaves a copy of the old layout in Profiles. It replaced the "Stay On Target Was Updated" window and its Start Fresh; Profiles > + New From Template still starts a new setup.
- **Update needed** (AdobeWan, 2026-12-27: "Can there be an update indicator when you open it in not-edit mode?"). Link says which build of the page it was downloaded with. When that isn't the page that is open, or Link is too old to say, the overlay says so for 12 seconds, once each time it opens, and the Edit Mode chip says Update Needed. In OBS the overlay says it only while OBS reports that it isn't streaming, recording, buffering a replay or feeding a virtual camera, so viewers never see it. It works offline, so it can't know of a newer download the pilot doesn't have, and it needs Ship Detection on and Link running.
- The same exception covers **the mouse** (AdobeWan, 2026-12-26: "Enable the ability to have a Mouse Overlay ... behave like the Pitch/Yaw widget, but correlate to mouse input"). The game's telemetry has no pilot input, so Link and In-Game ask Windows for raw mouse movement (`link/src/mouse.rs`). They read it only while an overlay with a Pitch / Yaw widget the mouse can move asks, only while Star Citizen's window is in front, and pass on only the distance moved: no position, no log. Link sends it (`mm`) only to OBS (`http://absolute`), as with keys. Settings › Ship Detection › Show Mouse While You Fly controls it in OBS. A pilot who agreed to Ship Detection before the mouse was named has it off until they turn it on. New mouse widgets use Auto; saved ones without a mode stay Relative. VJoy holds the dot where it was pushed; Relative returns it to center.
  - **Auto** (AdobeWan, 2026-12-26: "can we derive whether the user is using relative or vjoy when we grab their bindings?"): the game's files hold no current mode, so it is worked out. VJoy at each pilot seat, then the other mode at each press of the pilot's Cycle Mouse Mode key, read with the flight bindings (three keys: Interact, free look, Cycle Mouse Mode). That each seat starts in VJoy comes from a player's Spectrum post from before 5.0: not verified on hardware.
  - **One Pitch / Yaw box** (AdobeWan, 2026-12-26: "just have the 'pitch/yaw' be the box, and the input changes based on what the user is actively changing"): a box on a stick shows the mouse once that flies while the stick rests, and the stick as soon as it moves. The game has the mouse on pitch and yaw beside any stick until the pilot clears it; read with the flight bindings, a cleared one keeps the box on the stick. Saved boxes do it too. **Show: Auto, the stick, Mouse** (AdobeWan, 2026-12-26: "a way to specify whether we want to show Mouse or a joystick when two options are offered"; approved 2026-12-27) picks one for good: on Check Your Controls when the game has both, and in the Input tab, where it replaces Follow the Mouse Too. Auto is preselected. Pitch and yaw on two controls are two bars that follow the mouse together, with one choice for both. + Add, Mouse gives no second box. Only movement in the game switches, not the editor's.
  - **Matching the game's arrow** (AdobeWan's clip, 2026-12-26): VJoy takes 900 counts from center to edge, measured on that one PC; Mouse Travel changes it. Relative keeps 500, so saved layouts don't change. The game's VJoy deadzone isn't applied, as with sticks: the box shows the input, not what the ship makes of it.
  - **When the dot starts over** (same message): on taking the pilot seat, on another ship, and on leaving the seat, as telemetry says; never on a gap in the telemetry. On foot, in gunner seats and while the ship is landed it doesn't move (landed: AdobeWan, 2026-12-26, "not have it affect it unless it's 'in air'"; the telemetry's own `is_landed`). The game's own cursor does move while landed (AdobeWan's clip, 2026-12-26), so it is followed out of sight and takeoff puts the dot where it is, not in the middle. A stick always shows. "If they're holding F (to engage Interact mode) we shouldn't track it": while Interact or free look is held it waits where it is.
- The same exception covers **flight bindings from the game** (AdobeWan, 2026-12-22: "In-Game and OBS together"). When the pilot presses **Use My Star Citizen Bindings**, Link (or In-Game, with Link built in) reads the six flight jobs from the game's own `actionmaps.xml` and sends only those (controller and axis, inverted or not, and since 2026-12-27, with AdobeWan's yes, the hat, buttons or keys set for them) and, for the mouse, three keys and whether it is on pitch or yaw. They go over their own connection (`ws://localhost:2943/bindings`), which carries nothing about the ship or the seat and never starts the telemetry reader; the Ship Detection connection carries no bindings. The game's files are read, never written, and only while an overlay asks. Off by default. The way in is the welcome's button, which says first what is read. A pilot who already has a layout never sees the welcome, so the same button shows once in a bar over the editor until they use it or press Not Now (AdobeWan, 2026-12-22, after updating: "it didn't offer to auto-bind"); the bar and the welcome never show together. It is the easiest way in and looks like it (AdobeWan, 2026-12-22: "more prominent, it should be the easiest way to do it"): the first thing on the welcome (pressing it answers Space; the kind of game is asked under Set Up by Hand), and the only filled button there. It always makes a new profile; the off switch is Settings › Star Citizen Bindings. **Every setup goes on to Pick Your Ship**, on a PC that already has a layout too (AdobeWan, 2026-12-23: "after I let it use my star citizen bindings it doesn't have me pick a look/feel or choose auto. This is supposed to be a self guided, intuitive wizard that lets them get up and running in seconds").

- **Pick Your Ship is two cards** (AdobeWan chose "Two cards, ships on demand", 2026-12-28): Let Telemetry Pick My Ship, already picked, and Pick a Ship Myself. The ships show only for the second: makers on the left, one maker's ships on the right. The telemetry card always says in short what is read and that nothing leaves the PC; **What It Reads** has the whole list. A change to what is read updates that list, its summary and the Settings dialog.
- **No Connect screen without a reason:** With Link and the game already connected, Next on Let Telemetry Pick My Ship goes straight to You're Set (AdobeWan, 2026-12-27: "this step seems redundant"); the Connect Stay On Target Link screen shows only while something is missing, and goes on by itself once it isn't. You're Set then becomes the ship's as soon as the pilot takes its seat.

## 5. Quality gates before anything is called done

AdobeWan, 2026-12-15, after a beta build failed at its first step. All five must pass before a feature is delivered or a test is requested.

1. **No duplicate controls.** List every way into the feature. If two lead to the same place, merge them or make the difference real and named. A test asserts it.
2. **Check against the stated requirement, not the build.** Re-read AdobeWan's words for the feature and confirm each one works. If something asked for was not built, say so plainly. Never report it done.
3. **Walk the first run like a new user**, in real conditions: a fresh profile, every first click, every prompt that appears.
4. **Never assume what a device or axis maps to.** Ask for the job, let the pilot show the input, show what was found, offer a redo.
5. **Binding keeps its state clean.** Reset between steps, guard against bleed from other axes, confirm what was detected.

And two that follow from them:

6. **The must-not-break tests pass.** `tests/golden/` pins behavior that worked in a release. See `tests/golden/README.md`. A golden test is never edited, skipped or deleted to get a green run without AdobeWan's yes.
7. **A test request comes with the exact zip attached and numbered steps**, with what the pilot should see after each step. (AdobeWan, 2026-12-14)
8. **The details were looked at, not only tested.** AdobeWan, 2026-12-28: "These excessive tests and misses on small details are becoming more common than they ever were before." The steps are under "Look at the details" in [CLAUDE.md](../CLAUDE.md); their wording is Claude's. What each one would have caught:
   - Measure against something else: the Hull and Shield bar shipped 4 px off center because its tests compared it only with itself.
   - Check each download: You're Set stretched a broken-image icon in Lite and In-Game, which have no cockpit screenshots.
   - Check that the game gets its clicks and keys back: In-Game kept them after the editor was closed from the page.
   - No silent limits: a 64 px limit nobody asked for moved the Gladius's light away from its lens.
9. **Tests run once.** The specs a change affects, golden and lint on the author's side, then GitHub's Checks. See [TESTING.md](TESTING.md).

`docs/ui-review-checklist.md` is the longer pre-release checklist.

## 6. What only a person with the hardware can verify

Automated tests use a simulated Gamepad API in headless Chromium. They cannot show any of the following. Say "not verified on hardware" for each one that applies, and ask AdobeWan to check it.

- **Real devices**: what a real stick, throttle or pedal set reports (axis numbers, resting values, noise, calibration), and whether twin sticks come up in the same order after a replug or reboot.
- **OBS itself**: the Browser source and its Interact window, OBS's cached copy of the page after an update, storage shared between local pages, and what OBS's older Chromium supports.
- **Input while the game has focus**: OBS may stop passing inputs to the page; keyboard keys never arrive in the background.
- **The four-controller limit** in Chromium and OBS.
- **Capture**: the OBS WebSocket with a real password, capturing a real game window, pasting inside OBS Interact.
- **Performance** on a GPU-busy machine while the game runs, and anything about G-Sync.
- **How it looks on stream**: legibility over a real cockpit, and whether a size feels right.

## 7. Risky changes: plan first

Before writing code for any of these, post a short plan and wait for AdobeWan's yes:

- the binding wizard, device detection or the flight model,
- the first-run flow or templates,
- the saved profile format, storage keys or import/export,
- capture,
- anything that removes or renames a control a pilot already uses,
- any change that makes a golden test fail.

The plan says: the requirement in AdobeWan's own words, what will change for the pilot, what will **not** change, which golden tests cover it, and what must be checked on hardware afterwards. If a requirement can be read two ways, ask; do not pick the reading that is easier to build.
