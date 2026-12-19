**Beta for testers.** This is a pre-release. Start with `BETA.md` inside the zip.

## New in beta.2
- **Full-strength widgets.** Widgets no longer fade while their device hasn't been seen yet. In the editor an orange **!** marks a widget that isn't bound or whose device hasn't been seen; it never shows on stream.
- **Switching ships replaces the layout.** Picking another ship now swaps the current ship's widgets instead of stacking a second set on top.
- **Rounded ends** on the THR bar and the Roll arc.
- **Clear of the radar.** Six ships moved off their radars: Origin 890 Jump, Esperia Blade, Origin 325a, RSI Mantis, RSI Perseus and Mirai Guardian.
- Testers on beta.1: replace `StayOnTarget.html` with the new one and press **Refresh cache of current page** in the Browser source's properties. Your layout carries over.

![71 ship layouts, ready to use](https://github.com/Adobe-Wan/stay-on-target/raw/main/docs/release/ship-layouts-all.jpg)

## Which download?

| File | Size | What's in it |
|---|---|---|
| **StayOnTarget.zip** (Lite) | about 3 MB | The app, README with setup pictures, BETA.md, and 16:9 / 21:9 sample cockpits |
| **StayOnTarget-Full.zip** | about 18 MB | Everything in Lite, plus a 1920 × 1080 cockpit screenshot of every ship in Ship Layouts, so the editor shows your ship even when the game isn't running |
| SHA256SUMS.txt | | Checksums for both zips |

Both run the same `StayOnTarget.html`. Extract, then follow **Set up in OBS** in the README.

## What's new in 2.0
- **Stay On Target** is the new name (it was JOI). Saved layouts and settings load as before.
- **71 Ship Layouts.** Pick your ship and its widgets sit around that cockpit's HUD, MFDs and radar, in its maker's colors. Three looks for each: **Projection** (default), **Instrument Panel** and **Minimalist**, chosen in the Look window beside the ship list with a live preview. E or Enter moves through each step.
- **Inputs first.** The welcome asks what you fly with (joystick, two sticks, throttle, pedals, keyboard, mouse, controller) and never assumes what your pedals or second stick do.
- **Binding you can check.** Each step names the flight action and the move, shows what it found, and waits for **Use This** or **Try Again**. **Check Your Bindings** ends the run and offers **Start From a Ship Layout**, which moves your bound widgets (sticks, or keyboard and mouse) into your ship's layout.
- **Capture Cockpit**, one button with three ways in: **From OBS** (WebSocket), **Pick the Game Window** (Chrome or Edge) or **Paste a Screenshot**. After a capture, Stay On Target can recognize the ship and offer its layout.
- **Layers** on the left (Shift+L), right-click menus, groups that move together, and the frame drawn on the input area itself.
- **Keep-Clear Zones**, **Theme** window (T), **Review** heatmap, Undo / Redo.
- **Help → Send Feedback** and the version and build id in the welcome and Help.

## Setting up OBS's WebSocket (for From OBS)
OBS: **Tools → WebSocket Server Settings** → tick **Enable WebSocket server** → **Server Port** is the port (4455 unless changed) → **Show Connect Info** shows **Server Password** → **Apply**. Paste both into Stay On Target's Capture Your Cockpit dialog. Pictures in the README under *Capture your cockpit*.

## Known issues
- Keep-Clear Zones follow the window, not the cockpit: check them again after changing aspect ratio or field of view.
- Ship layouts are drawn for a straight-ahead view; with head tracking the cockpit moves and the widgets stay put.
- Ship layouts are a starting point: on some ships the group may need a nudge to clear a screen. Drag the group, or press **Reset to Ship Layout** to start again.
- Switching profiles clears that session's Review.
- At most four game controllers show up in OBS.
- After updating, refresh the Browser source's cache (or remove and re-add it).
- Not verified on every PC: real sticks and pedals in every combination, inputs while the game has focus (see the README section "Inputs freeze while the game is in front").

## Feedback
- Quick notes and screenshots: Discord, https://discord.gg/TSrKTfAav
- Bugs: **Help → Send Feedback** in the app, or the **Beta feedback** form on the Issues tab.

Please include your version and build (top of Help) and what you fly with.

Cockpit screenshots were captured in Star Citizen by AdobeWan. Star Citizen and its artwork belong to Cloud Imperium; this is an unofficial fan project, not affiliated with or endorsed by Cloud Imperium.
