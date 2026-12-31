# Setup, bindings and the flight model

Part of the [product rules](../PRODUCT-RULES.md), which say how to read a date, a quote or "not decided". What Link reads for setup, the mouse and Star Citizen's bindings, and setup's four screens: [Link, saved data and updates](link-data-and-updates.md).

## Game types come first

AdobeWan, 2026-12-15: setup starts by asking **what type of game** the pilot is mapping for, before they pick their inputs. The game type decides which jobs exist, so nobody playing a flight sim is asked to bind a strafe that their game does not have. The long-term aim is any game a content creator streams.

| Game type | Examples | Jobs that exist | Jobs that do not exist |
| --- | --- | --- | --- |
| **Space (six degrees of freedom)** | Star Citizen, Elite Dangerous | Pitch, yaw, roll, strafe left/right, strafe up/down, throttle (forward/back) | none: the craft can move in any direction at any time |
| **Flight sim** (planes in air) | DCS, Microsoft Flight Simulator | Pitch, roll, yaw (rudder), throttle, wheel brakes | Strafes |
| **Racing** | any driving game | Steering (left/right), accelerator, brake; often clutch, handbrake and gear shifts | Strafes, pitch, roll |
| **FPS** | any shooter | Gamepad: move stick, look stick, triggers, face buttons. Or mouse and keyboard: WASD to move, mouse to look | Flight jobs |

Status:

- **Space is the only type being built and hardened now.** Everything under "The Space flight model" is the Space model.
- Flight sim, racing and FPS are **not built**. Do not build them, and do not add their jobs to the Space flow, until AdobeWan asks.
- The game type question as the first setup step is a rule from 2026-12-15. Whether a given build has it yet is a fact to check in the app, not to assume.

### Then the inputs the pilot uses

AdobeWan, 2026-12-15: after the game type, the welcome asks the pilot to **select the flight inputs they use**: Joystick, Throttle, Pedals, Keyboard, Mouse, Controller. Two joysticks make a HOSAS setup. Pedals are one input among the others, not a lone checkbox beside a list of named setups. Setup then asks only for the jobs that game type has, on the inputs that were selected.

Research notes behind the table (not AdobeWan's words): flight sims bind pitch, roll, rudder and throttle as their primary axes and treat left and right toe brakes as separate axes; Elite Dangerous has the same six axes as Star Citizen. Helicopters (collective) and per-engine throttles are **not decided**.

## The Space flight model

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

AdobeWan, 2026-12-15 (also a quality gate):

- Never presume what a device or axis maps to. **Ask for the flight job, then let the pilot show the input on whatever device they use.** This is also an accessibility rule: setups vary.
- In Star Citizen the game itself can answer (AdobeWan, 2026-12-22): **Use My Star Citizen Bindings** reads each job's control from the game's file, then **Check Your Controls** opens filled in and the pilot checks it. Reading what the pilot set in the game is not assuming. Any job the file can't answer (a second slider, one of two identical sticks) is asked as above, that job only. A stick with one of its two jobs in the file keeps that one bound and is asked only the other. A widget the pilot bound by hand is never changed by the file.
- **Any controls** (AdobeWan, 2026-12-26: "create a flexible tool that serves anyone nearly out of the box"; plan approved 2026-12-27, the details are Claude's). A hat, two buttons and two keys count as controls, from the game's file and by hand, so HOSAM, HOTAS with a hat, and mouse and keyboard set themselves up. For each job the first of these that the pilot has: their own control in the file; the game's default on the first stick, unless they gave that control another job; the mouse, on pitch and yaw, unless they cleared it; keys. Rebind offers the others. A hat, button or key never goes on by itself in setup: it is shown first and waits for Use This. Pedals keep to axes.
- **Triggers go in pairs** (AdobeWan's pick, 2026-12-30: "Ask for both triggers"). A gamepad's trigger pulls one way only, so a job that goes two ways asks for one trigger and then the other, like two buttons, and the widget shows how far each is pulled. Released is 0%. A plain bar with no flight job still takes one trigger, end to end, and a layout already bound to one trigger keeps it.
- **A gamepad isn't in the game's file.** When the file sets up only the mouse and keyboard and a gamepad is connected, Check Your Controls says so and points to Rebind. (Claude's wording, from the 3.3.0 walkthrough)
- **What Do You Want to Show?** (AdobeWan, 2026-12-27: "have them choose which they want to use. Right now it defaults to joysticks - a user may have a joystick bound but wants to display their mouse instead"). It comes after Use My Star Citizen Bindings when the file has both a controller and the mouse for flying. Nothing is picked beforehand. The names are AdobeWan's: **Joysticks (HOSAS)**, **Mouse and Keyboard (M&K)**, **Joystick and Mouse (HOSAM)**, **Joystick and Throttle (HOTAS)**, and **Other / Custom**, which goes through the binding wizard one control at a time. "Everyone having pedals is an assumption": each card names only the controls the file has, says what each one shows, and pedals or a throttle appear only when they fly something. A controller whose name doesn't say what it is stays "Controller". A job that isn't on what the pilot picked shows what does fly it. Each profile keeps its pick when the game's file changes later. The input icons are used here only; the joystick, throttle, pedals and key move with the pilot's own controls, and the mouse stays still. While nothing happens the joysticks lean left and back, slowly and with a longer rest than the move (AdobeWan, 2026-12-27: "have them idly do it at a frequency and pace that isn't distracting"). With less motion asked for they don't sway.
- **This Is** (AdobeWan's yes, 2026-12-28, after a pilot's pedals behind vJoy were drawn as a joystick): a controller whose name doesn't say what it is gets a plain controller picture, never a guess. Check Your Controls then asks what it is, once per controller, on the first line that uses it: Pedals, Throttle or Joystick. The pick is kept on that PC and changes only setup's words and pictures, never a binding. A controller the name does tell apart isn't asked about.
- **Widgets keep the HOSAS spots** whatever flies them: Strafe left, Roll and Throttle in the middle, Pitch / Yaw right, also when that is the mouse, keys or two bars.
- **Keys fly the same widgets as sticks** (AdobeWan, 2026-12-27: "Think critically about what Twitch viewers would be interested in seeing", then "offer both as options. Make the new layout the default"). W, A, S, D and the rest move Strafe, Throttle and Roll, and each key's name lights at the end it pushes toward, in place of a percent that could only say 0 or 100. The names sit in the rows of the axis values (AdobeWan: "The key labels aren't aligned with the axis values"). A key is on or off, so its dot goes halfway, onto the grid line, and never covers a name. **Show Keys As** (Check Your Controls and the Theme window) switches to **Keycaps**, one per key. The choice is kept for the next setup.
- **No setup adds mouse buttons** (AdobeWan, 2026-12-27: "Don't display left and right mouse button ... Viewers can clearly see when the pilot is shooting because...the guns fire"). Saved layouts keep theirs.

- On Start, **Use My Star Citizen Bindings** and **Set Up by Hand** have equal weight (AdobeWan, 2026-12-25: "they don't know they can trust me"): same size, side by side. The card says that Link isn't signed, before Windows does, and that setting up by hand needs no other app. The two cards are named **Automatic** and **By Hand**, as in the guides (AdobeWan, 2026-12-31: yes to the rename); the buttons keep their names. Automatic's first line says that the layout changes to fit the ship (Claude's wording, for AdobeWan to review).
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

## Setup screens

- **Pick Your Ship is two cards** (AdobeWan chose "Two cards, ships on demand", 2026-12-28): Let Telemetry Pick My Ship, already picked, and Pick a Ship Myself. The ships show only for the second: makers on the left, one maker's ships on the right. The telemetry card always says in short what is read and that nothing leaves the PC; **What It Reads** has the whole list. A change to what is read updates that list, its summary and the Settings dialog.
- **No Connect screen without a reason:** With Link and the game already connected, Next on Let Telemetry Pick My Ship goes straight to You're Set (AdobeWan, 2026-12-27: "this step seems redundant"); the Connect Stay On Target Link screen shows only while something is missing, and goes on by itself once it isn't. You're Set then becomes the ship's as soon as the pilot takes its seat.

- **Start Over in What's New (it was Start Fresh) starts from nothing.** (AdobeWan, 2026-12-28: "When I clicked 'Start Fresh' the Esperia branding persisted, like it's not a true reset". The details are Claude's.) It opens an empty profile in the app's own colors before setup, so no ship colors, bindings or last Display Style come along, and the ship's cockpit picture behind the editor goes back to the sample. The profile before stays in Profiles, and Undo goes back to it. The pilot's own cockpit capture stays, and so do settings shared by every profile (scale, grid, the overlay switches).
