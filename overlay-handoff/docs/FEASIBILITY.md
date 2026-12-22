# How hard is it to adopt?

Short answer: for a Windows app that shows over a Borderless game, it is a small job. The risk is not the code. It is
the three things only a real PC can prove: real controllers, G-Sync, and this starter's first run on Windows.

Assessed 2026-12-22 against Stay On Target `main` at `dee211d`. "Confirmed" means it was run and seen that day.
"Inferred" means it was reasoned from the code.

## By kind of app

| The other app is | Effort | Why |
| --- | --- | --- |
| A web page shown in OBS only | Hours | Take `starter/web/`. There is no app to build. The bridge falls back to the browser's own controllers and keys (confirmed by a test). |
| A new overlay for a Windows game | About 1 to 3 days, then PC checks | Rename seven values, swap the icons, replace the sample page. The host is about 1,900 lines of Rust and is meant to stay as it is. |
| An existing Tauri app | A few days | Tauri is built on the same two libraries (tao and wry), so every window rule has a direct match. Inferred, not tried. |
| An existing Electron app | About a week | The window rules map to Electron's own settings. The controller reader is Rust, so it needs a small helper program or a native add-on. Inferred, not tried. |
| A native app in another language (C#, C++, a game engine) | 1 to 2 weeks | Nothing is reused as code. The window rules, the message table and the controller numbering rules are the value, and each must be rewritten. Inferred. |
| A Mac or Linux app | Not from this kit | Every window, hotkey and controller call is Windows-only. |

## What can't be done at all

- **Exclusive Fullscreen.** Nothing can draw over it without injecting into the game, which this system never does.
- **Star Citizen telemetry in a paid app, or for another game.** RSI's terms forbid it without written permission. See
  [BEFORE-YOU-SHIP](BEFORE-YOU-SHIP.md). Telemetry is off unless the app is built with `--features telemetry`.
- **Sending input to the game, or reading its memory.** Out of scope on purpose.

## Confirmed on 2026-12-22

- Starter host: 12 of 12 Rust tests pass, with and without the telemetry feature.
- Starter page: 7 of 7 Playwright tests pass in headless Chromium.
- Telemetry reader: 17 of 17 Rust tests pass (12 unit, 5 against a stand-in game).
- The Windows exe compiles, with and without telemetry (cross-built on Linux with MinGW; the release build uses MSVC).
- Clippy reports nothing.

## Not verified on hardware

- **The starter has never been run on Windows.** Stay On Target In-Game, which it was cut from, has. The cut removed
  branding and the editor and renamed the page calls, so a mistake there would show at first launch.
- **Controllers read by the app.** Tested on sample data only. No real stick, throttle or pedal has been through it yet.
- **G-Sync and FreeSync.** Results differed on the same PC between October and December 2026. Check each PC.
- **Anti-cheat.** The overlay is an ordinary window and touches no game process, so a ban is unlikely. Inferred. Check
  each game's own rules.
- **Performance beside a game, and how it looks at 1440p and 4K.**

## Costs to plan for

- **WebView2.** Windows 11 has it. A few Windows 10 PCs don't, and the app can't start without it.
- **Code signing.** Without it Windows warns about an unknown publisher. A certificate costs money each year.
- **Keeping up.** Fixes made in Stay On Target's `ingame/src` don't reach a copy by themselves. `pads.rs` and
  `hid_win.rs` differ from the originals by four lines, so they can be copied across again.
- **A second overlay on the same PC.** Both read keys and both sit on top. Give them different hotkeys and ids.

## Suggested order

1. Build the unchanged sample and run steps 1 to 9 of [CHECK-ON-YOUR-PC](CHECK-ON-YOUR-PC.md). This settles the biggest
   unknowns in under an hour.
2. Run the G-Sync and performance checks.
3. Only then rename it and replace the page.
