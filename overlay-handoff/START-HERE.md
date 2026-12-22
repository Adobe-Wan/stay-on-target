# Overlay handoff kit

Everything another app needs to use the overlay system behind Stay On Target In-Game: a see-through window that sits on
top of a game, ignores the mouse until you press a hotkey, and shows a web page.

Taken from [Stay On Target](https://github.com/Adobe-Wan/stay-on-target), `main` at commit `dee211d` (2026-12-21), after
release 2.0.0. Owner: AdobeWan. Everything is MIT except `starter/telemetry/`, which has Star Citizen's own terms (see
[BEFORE-YOU-SHIP](docs/BEFORE-YOU-SHIP.md)).

## Start in the other project

1. Copy this whole folder into the other project.
2. Open that project in Claude Code and paste the text from [PROMPT.md](PROMPT.md). Fill in the two blanks at its top.
3. When it has a build, run the checks in [CHECK-ON-YOUR-PC](docs/CHECK-ON-YOUR-PC.md).

## Take only the part you need

| Your other app | Take |
| --- | --- |
| Should show over a game, on the player's own screen | `starter/`. This is the usual case. |
| Is already an Electron, Tauri or native app | The window rules and the page messages in [HOW-IT-WORKS](docs/HOW-IT-WORKS.md), plus `starter/src/pads.rs` and `hid_win.rs` if it reads controllers. |
| Only shows on stream, in OBS | `starter/web/`. OBS shows a web page by itself, so there is no app to build. |
| Only needs the look | `design/` and `starter/web/verseglass/`. |
| Needs the Star Citizen ship or seat | `starter/telemetry/`, after reading its terms. |

## What's here

| Folder | What it is |
| --- | --- |
| `starter/` | A small overlay app with no Stay On Target branding or features. It builds and runs as it is. |
| `starter/src/config.rs` | The name, data folder and hotkeys. Change these first. |
| `starter/web/` | The page: a sample with controllers, keys, a ship line and drag to move. Replace it with your own. |
| `starter/web/overlay-bridge.js` | How the page and the app talk. Keep it. |
| `starter/checks/` | Two scripts for your PC: G-Sync, and CPU, memory and GPU use. |
| `starter/telemetry/` | The Star Citizen ship and seat reader, a copy of Stay On Target Link. Off unless you turn it on. |
| `design/` | Verseglass 2.0: guide, tokens, contrast report, maker themes and maker borders. |
| `docs/` | How it works, [how hard it is to adopt](docs/FEASIBILITY.md), what to do before you ship, and what to check on your PC. |

Not included: Stay On Target's editor, binding wizard and ship layouts. They live in one large file, `StayOnTarget.html`,
and are tied to that product. Read them in the repository if you need one.

## What is proven and what isn't

| Part | State |
| --- | --- |
| See-through, click-through window with an edit hotkey | Used by AdobeWan in the released 2.0.0 app |
| Star Citizen ship and seat reader | Worked for AdobeWan with the live game, through the separate Link app |
| Reading sticks, throttles and pedals in the app | Passes its tests. **Not yet confirmed with real controllers.** The 2.0.0 way (WebView2's own) found none, and this replaced it. |
| G-Sync staying on | A separate test app kept it in December 2026 and lost it in October 2026 on the same PC. **Check it on each PC.** |
| This starter | Its tests pass and the Windows app compiles. **It has not been run on Windows.** |
