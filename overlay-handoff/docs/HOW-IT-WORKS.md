# How it works

```mermaid
flowchart LR
  C[Sticks, pedals, pads] -->|Raw Input, XInput| H
  K[Keys the page asked for] -->|key state, 60 a second| H
  H[Overlay app<br/>window, tray, hotkeys] -->|overlayHost calls| P[Web page<br/>draws everything]
  P -->|window.ipc messages| H
  G[Star Citizen telemetry] -.->|optional| T[telemetry reader]
  T -.->|ws://localhost:2943| P
```

The app owns the window and reads input. The page draws and keeps the layout. The game is never touched: no injection, no
reading its memory, no input sent to it.

| File | Job |
| --- | --- |
| `src/config.rs` | Name, ids, data folder, page, hotkeys |
| `src/main.rs` | Window, WebView2, tray, focus, hide (Windows only) |
| `src/lib.rs` | Hotkey, key and message logic, with tests that run on any system |
| `src/pads.rs`, `src/hid_win.rs` | Controllers: the numbering rules, and the Windows reading |
| `src/telemetry.rs` | Optional Star Citizen reader |
| `web/overlay-bridge.js` | The page's side of the messages |

## Build it

You need Windows 10 or 11, [Rust](https://rustup.rs) 1.95 or newer, and the Visual Studio C++ Build Tools (the Rust
installer offers them).

```
cd starter
cargo run                                   # debug build, reads web/ from this folder
cargo build --release                       # target\release\Overlay-Starter.exe
.\package.ps1 -Exe target\release\Overlay-Starter.exe
```

- To inspect the page inside the app, set `OVERLAY_DEVTOOLS=1`, use `cargo run`, open Edit, then press F12.
- To work on the page alone, open `web/overlay.html` in a browser. Ctrl+Alt+O toggles the editor there too.
- To build with telemetry, install [protoc](https://github.com/protocolbuffers/protobuf/releases) and add
  `--features telemetry`.
- `.github/workflows/overlay.yml` runs the tests and builds the Windows zip on GitHub.

## Messages between the page and the app

Use `overlay-bridge.js` and you never write these by hand. They are here for an app that replaces one side.

Page to app, as JSON text through `window.ipc.postMessage`:

| Message | Meaning |
| --- | --- |
| `{"t":"ready"}` | The page's handlers are in place. The app answers with the controllers. |
| `{"t":"edit","on":true}` | The page opened or closed its editor itself. |
| `{"t":"keys","codes":["KeyW","MouseLeft"]}` | The only keys to read, 64 at most. Replaces the last list. |
| `{"t":"report","lines":["..."]}` | The page's half of the Controller Report. |

App to page, as calls on `window.overlayHost`:

| Call | Meaning |
| --- | --- |
| `edit(true)` | Open or close the editor. |
| `keys([["KeyW",true]])` | Keys that changed. |
| `pads([{i,id,m,a,b,n}])` | Every controller: slot, id, `"standard"` for Xbox-style pads, axes -1 to 1, buttons 0 to 1, and a count that goes up when it changed. |
| `report()` | Send the `report` message. |

Telemetry, from `ws://localhost:2943` (version 1):

| Message | Meaning |
| --- | --- |
| `{"t":"hello","v":1,"app":"...","ver":"..."}` | First message. Stop if `v` isn't 1. |
| `{"t":"status","s":"waiting"}` | `waiting`, `passphrase`, `locked`, `connected` or `changed`. |
| `{"t":"seat","state","role","cls","name","maker","vtype"}` | `state` is `seated`, `foot`, `eva` or `menu`. `role` is `pilot`, `gunner`, `crew` or empty. |

One app at a time can hold port 2943. The starter tries it and, if Stay On Target already has it, its page reads from
that one. The server refuses web pages from the internet: only a page opened from a file gets in.

## Window rules

1. **Never focusable while playing.** If the overlay can take focus, one stray click drops the player out of the game.
2. **Click-through is off only while editing.** Leaving the editor, by any route, turns it back on and gives the game its
   focus back.
3. **Hotkeys are polled, not registered.** A registered hotkey may never fire while the game has focus, and it takes the
   key away from the game.
4. **Hide removes the window.** An invisible window can still cost G-Sync. A hidden one can't.
5. **Say how to begin.** The first thing AdobeWan met was an overlay that ignored every click. The sample shows a hint.
6. **The game must be Borderless.** Nothing can draw over exclusive Fullscreen.
7. **Don't let WebView2 throttle.** It slows pages it thinks are covered or in the background, which an overlay always is.
   `BROWSER_ARGS` in `main.rs` turns that off.
8. **If the game runs as administrator, so must the overlay.** Otherwise Windows hides input from it.

## Page rules

1. **Draw only when something changed.** The sample asks for no frames at rest, and a test checks it.
2. **Fixed sizes.** A widget must not grow or shrink while its values move.
3. **Whole pixels.** Text and lines placed between two pixels look soft, most of all at 1440p.
4. **No internet.** The page's Content Security Policy blocks it. If you must load something, load it in the app.
5. **Outside text is text.** Set device and ship names with `textContent`, never as HTML.
6. **Storage names are forever.** Renaming `STORE` or `DATA_FOLDER` after release loses everyone's layout.

## Controllers

- The app numbers axes and buttons the way Chromium does, so a layout made in OBS or Chrome should find the same ones.
  That is by design and tested on sample data, not yet on real hardware.
- It reads up to eight controllers. A browser, and so OBS, stops at four.
- A hat switch at rest reads above 1. Clamp it.
- Two identical sticks have the same name. Tell them apart by slot, and ask the player to move one.
- Never assume what an axis does. Pedals may be throttle, roll or yaw.
- Tray > Controller Report lists what the app sees and what the browser sees. Ask for it in every "my stick is missing"
  report. It holds device names and USB ids only.
