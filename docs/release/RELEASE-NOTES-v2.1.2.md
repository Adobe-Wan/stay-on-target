**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, open source, no account, and nothing is sent over the internet.

![Ship Layouts for Star Citizen cockpits](https://github.com/Adobe-Wan/stay-on-target/raw/main/docs/release/ship-layouts-all.jpg)

## Which download do I need?

Pick by who should see the overlay. Most people need **one** file.

| I want to... | Download | What it is |
|---|---|---|
| **Show my inputs to viewers** on my stream or recording | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v2.1.2/StayOnTarget.zip)** (Lite, about 5 MB) | **Stay On Target for OBS.** One file you add to OBS as a Browser source, plus the optional helper Stay On Target Link |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v2.1.2/StayOnTarget-Full.zip) (about 20 MB) | The OBS version plus ship cockpit pictures to place widgets against. Get it **instead of** Lite |
| **See my own inputs on my own screen** while I fly | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v2.1.2/StayOnTarget-InGame.zip)** (about 2 MB) | **Stay On Target In-Game.** A Windows app that draws over the game. No OBS and no Link needed. |

`SHA256SUMS.txt` has checksums for every zip. "Source code" below is for developers.

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). Needs Windows 10 or 11. The apps aren't code-signed yet, so Windows SmartScreen may warn: choose **More info → Run anyway**.

## New in 2.1.2
**Security update. If you use Stay On Target Link or Stay On Target In-Game, please update.** In earlier versions, a harmful web page open on the same PC could ask the running app for key presses: up to 32 chosen keys at a time per connection from Link, and up to three at a time from In-Game while Ship Detection was connected to the game. Now keys go only to OBS. If you use only the OBS overlay and never ran `StayOnTarget-Link.exe`, this did not affect you.

- **Replace Link too, not just the overlay file.** Quit Link from its tray icon, replace the `Stay On Target Link` folder, and start the new one. If it starts with Windows, untick and tick **Start With Windows** in its tray menu.
- **Keycaps need OBS's Local file option.** They light up through Link only in a Browser source with **Local file** ticked, as in the setup guide.

Also in this version:
- **Keys work in OBS's Interact window** when you bind a key or test a keycap.
- **Every setup goes on to choosing a look**, on a PC that already has a layout too. A new profile is suggested only when you have changed something worth keeping.
- **Drake ships:** slimmer borders and marks, more contrast, and the Buccaneer's row sits clear of its radar.

## New in 2.1.1
- **Stay On Target Link now comes inside both OBS downloads**, in the `Stay On Target Link` folder. There is no separate Link zip anymore. Link is still **optional**: it isn't an overlay, and nothing runs until you start `StayOnTarget-Link.exe`. Run it if you want the OBS version to switch layouts with your ship, take your flight bindings from the game, or light up keycaps while you fly.

**Already using Link?** Quit it from its tray icon, delete your old copy, and start the one in the new download. If it started with Windows, untick and tick **Start With Windows** in its tray menu, so Windows starts the new copy.

## New in 2.1
- **Use My Star Citizen Bindings.** Pitch, yaw, roll, strafe and throttle come straight from the game's own controls file, which is read and never changed. Then you check each one. Rebind in the game and the overlay follows. Built into In-Game; in OBS it needs Link.
- **Display Style.** Switch a ship layout between **Instrument Panel**, **Projection** and **Minimalist** from the left panel, and keep your bindings, names and colors. **X** swaps the first two.
- **In-Game reads your controllers itself.** In 2.0 some sticks and pedals weren't detected. If one is still missing, right-click the tray icon → **Controller Report** and send it with your feedback. A note at launch now says to press **Ctrl+Alt+E** to begin.
- **Percent values inside each widget**, on by default. **Show Values** in the Theme window, or **V**, turns them all on or off.
- **Keycaps light up while you fly in OBS**, with Link running and Ship Detection on. Link reads only the keys your widgets show.
- **Setup by ship detection.** With telemetry on, the ship you're sitting in sets up its own layout.
- **Ship Layouts:** 72 ships with the new Origin M60, widgets kept clear of the window and crosshair, and Projection light that comes from real parts of each dash.
- **A new editor look**, and changes made just before OBS closes are now saved.

**Updating from 2.0, a beta or JOI?** Download `profile.js` from **Profiles** as a backup, replace your files with the new ones, and in OBS press **Refresh cache of current page** in the Browser source's properties. Your layouts carry over.

## Known issues
- Star Citizen bindings and stick detection work on AdobeWan's own setup, but your devices may differ. Keycaps lighting up in OBS through Link haven't been confirmed over the live game yet. Please tell us how they work for you.
- In-Game: mouse movement widgets don't move yet (mouse buttons do), and Keep-Clear Zones stretch on ultrawide.
- In-Game: tools that record only the game (ShadowPlay, a Discord stream of the game window) will likely leave the overlay out. Use the OBS version to stream it.
- With head tracking the cockpit moves and the widgets stay put, which shows most in Projection.
- OBS shows at most four game controllers.

## Feedback
**Help → Send Feedback** in the app, the **Feedback** form on the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Please say whether you use OBS or In-Game, your version (top of Help) and what you fly with.

Stay On Target is an unofficial fan project. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots were captured in Star Citizen by AdobeWan.
