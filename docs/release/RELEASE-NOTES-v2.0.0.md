**Stay On Target 2.0** is the first public release: flight input overlays for Star Citizen, now in two versions that share one editor and your layouts.

![71 ship layouts, ready to use](https://github.com/Adobe-Wan/stay-on-target/raw/main/docs/release/ship-layouts-all.jpg)

## Which download?

| File | Size | What it is |
|---|---|---|
| **StayOnTarget.zip** | about 3 MB | **Stay On Target for OBS.** Add `StayOnTarget.html` to OBS as a Browser source. Includes the guide and 16:9 / 21:9 sample cockpits |
| **StayOnTarget-Full.zip** | about 18 MB | The same, plus a cockpit screenshot of every ship in Ship Layouts |
| **StayOnTarget-InGame.zip** | about 2 MB | **Stay On Target In-Game.** A Windows app that draws the overlay over the game on your own screen, no OBS needed. Ship Detection built in |
| **StayOnTarget-Link.zip** | about 1 MB | **Stay On Target Link.** Tray helper for Ship Detection in the OBS version |
| SHA256SUMS.txt | | Checksums for every zip |

Setup steps with pictures are in the [README](https://github.com/Adobe-Wan/stay-on-target#readme). The apps aren't code-signed yet, so Windows SmartScreen may warn: choose **More info → Run anyway**.

## What's in 2.0
- **Two versions.** **Stay On Target for OBS** for your stream, and the new **Stay On Target In-Game** for your own screen: a see-through, click-through window over Star Citizen. **Ctrl+Alt+E** edits your layout over the live game, **Ctrl+Alt+H** hides it.
- **Setup that asks, never guesses.** Step 1 asks what you fly with and lets you show which control does each flight action, checking each one. Step 2 asks how it should look: **Let Telemetry Pick My Ship**, **Choose My Ship** or **Arrange My Own**.
- **71 Ship Layouts** around each cockpit's MFDs and radar, in its maker's colors, with three looks: **Instrument Panel** (default), **Projection** and **Minimalist**.
- **Ship Detection (optional).** Star Citizen's own telemetry, on your PC, tells Stay On Target which ship you're in: your layout for it loads by itself, and the overlay hides on foot and in menus. Nothing goes on the internet.
- **Capture Cockpit** (from OBS, the game window, or a pasted screenshot), **Layers**, right-click menus, groups, **Keep-Clear Zones**, the **Theme** window, **Review** heatmap and Undo / Redo.
- **Sharper** at 1440p, 4K and ultrawide.

**Coming from JOI or a 2.0 beta?** Replace `StayOnTarget.html` and press **Refresh cache of current page** in the Browser source's properties. Your layouts carry over.

## Please read: G-Sync and the In-Game app
Any always-on-top window can make Windows turn off G-Sync or FreeSync for a game on some PCs. Stay On Target In-Game is such a window. On our test PC it kept G-Sync working, but check yours: watch your monitor's own refresh counter with the overlay showing and hidden (**Ctrl+Alt+H**). **Tobii users:** the Tobii app's own on-top window can turn G-Sync off by itself; quit it and check again. The OBS version can't affect G-Sync. Details in the [README](https://github.com/Adobe-Wan/stay-on-target#g-sync-freesync-and-other-overlays-please-read).

## Known issues
- In-Game: mouse movement widgets don't move yet (mouse buttons do), and Keep-Clear Zones stretch on ultrawide.
- In-Game: recording tools that capture only the game (ShadowPlay, a Discord stream of the game window) will likely leave the overlay out. Use the OBS version to stream it.
- Ship layouts are drawn for a straight-ahead view. With head tracking the cockpit moves and the widgets stay put, which shows most in Projection.
- OBS shows at most four game controllers.
- After updating in OBS, refresh the Browser source's cache (or remove and re-add it).

## Feedback
- **Help → Send Feedback** in the app, or the **Feedback** form on the Issues tab.
- Discord: https://discord.gg/TSrKTfAav

Please include your version and build (top of Help), OBS or In-Game, and what you fly with.

Stay On Target is an unofficial fan project. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots were captured in Star Citizen by AdobeWan.
