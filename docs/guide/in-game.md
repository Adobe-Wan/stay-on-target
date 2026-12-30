[← Guide](../../README.md#guide)

# Set up In-Game

For seeing your own inputs on your own screen while you fly. No OBS and no Stay On Target Link needed.

You need Windows 10 or 11 with Microsoft Edge WebView2, which is part of Windows.

## Install

1. In Star Citizen, set **Graphics → Window Mode → Borderless**. No overlay can show over exclusive Fullscreen.
2. Download [StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-InGame.zip), right-click it, choose **Extract All…**, and put the folder somewhere it can stay.
3. Run `StayOnTarget-InGame.exe`. If Windows warns about an unknown publisher, choose **More info → Run anyway**. The app's icon sits in the tray by the clock (click **^** if it's hidden).

If Star Citizen or the RSI Launcher runs as administrator, run Stay On Target In-Game as administrator too. Otherwise Windows hides your sticks from it while you play.

## The four screens

The first time, setup opens over your game.

<p align="center"><img src="../setup/setup-ingame.jpg" width="720" alt="The Start screen over a cockpit: Use My Star Citizen Bindings and Set Up by Hand, side by side"></p>

1. **Start.** Press **Use My Star Citizen Bindings**, and your flight controls come [from the game](bindings.md#bindings-from-star-citizen). Or press **Set Up by Hand**, pick **Space Sim** and what you fly with, press **Set Up These Inputs**, and make each move it asks for.
2. **Check Your Controls.** Move each control once: its line turns green. **Rebind** any that are wrong, then press **Next**.
3. **Pick Your Ship.** **Let Telemetry Pick My Ship** is already picked: press **Next**, and each ship you sit in [loads its own layout](ship-detection.md). Or press **Pick a Ship Myself**, choose a maker and a ship, and press **Place Layout**. **Arrange My Own** goes without a ship.
4. **You're Set.** Press **Start Flying**. The game gets its mouse back.

The screens look the same as [in OBS](obs.md#the-four-screens), with pictures of each.

## Hotkeys

The overlay is click-through: your mouse and keyboard go to the game until you press **Ctrl+Alt+E**.

| Keys | What they do |
|---|---|
| **Ctrl+Alt+E** | Open the editor over the game. Press again to give the mouse back |
| **Ctrl+Alt+H** | Hide or show the overlay |

Both work while the game has focus. Right-click the tray icon for the same two, and for **Move to Next Monitor**, **Paste Telemetry Passphrase**, **Controller Report**, **Open Folder**, **Read Me** and **Quit**.

## Good to know

- **Only over the game.** With **Hide Outside Star Citizen** on, the overlay hides when you switch to another program, on any monitor, and comes back with the game. The editor always shows. It is on in a new setup, and off in a layout you already had. Change it in **Settings → Outside the Game**. Turn it off if you fly another game: the overlay would never show there.
- **Mouse movement** shows only while Star Citizen is in front. [Match it to your mouse mode](keys-and-mouse.md#mouse-movement).
- **Capture Cockpit** and Keep-Clear Zones are only in the OBS version. Here you arrange widgets over the live game.
- **Recordings and streams.** The overlay is its own window over the game. Tools that record only the game, such as a Game Capture in OBS, NVIDIA ShadowPlay or a Discord stream of the game window, will likely leave it out. Sharing your whole screen should include it. Neither is tested yet. To show it to viewers, use [the OBS version](obs.md), or [a Display Capture](head-tracking.md#show-in-game-on-stream) if you want this one on stream.
- **Ultrawide.** Ship layouts go on the centered 16:9 area, where the cockpit should be. This isn't tested in the game yet. If yours sits elsewhere, drag the ship's group into place.
- **Speed.** The overlay draws at most 60 times a second, or 120 while **Stay on the Dash** follows your head.

## Stay on the Dash (Experimental)

If you look around with head tracking, your widgets normally move with your view. **Stay on the Dash** keeps them in their place on the cockpit's dash instead. It follows your head with a Beam Eye Tracker, or with another tracker through [OpenTrack](https://github.com/opentrack/opentrack), and it is off until you turn it on under **Experimental Features**, in **Settings** or on **You're Set**, the last step of setup. **Set Up Your Tracker**, under the switch in Settings, walks you through it, and a line says what is missing. The [OBS version](head-tracking.md#in-obs) has it too.

[Head tracking](head-tracking.md) has the steps for each tracker: [Beam Eye Tracker](head-tracking.md#beam-eye-tracker), [Tobii](head-tracking.md#tobii-eye-tracker) and [TrackIR](head-tracking.md#trackir), which doesn't work with it today unless you also use a webcam. It also says [how to show it on stream](head-tracking.md#show-in-game-on-stream).

## Hide Behind the mobiGlas (Experimental)

Your overlay sits on top of the game, so it also covers your mobiGlas. With **Hide Behind the mobiGlas** on, under **Experimental Features** in **Settings** or on **You're Set**, it hides while the mobiGlas is open. It is off until you turn it on. [How it knows, and what it looks at](ship-detection.md#hide-behind-the-mobiglas-experimental).

## Update to a new version

**From inside the app.** Turn on **Update Notices**: the switch is on the last screen of setup, in What's New after an update, and in **Settings → Updates**. It starts off, and while it's off In-Game stays offline. With it on, In-Game asks GitHub for the newest version each time it starts.

1. When there is a newer one, a note says **Update Available** over the game for 12 seconds. Press **Ctrl+Alt+E**.
2. Press **Update Available** in the toolbar. The window lists what changed between your version and the newest.
3. Press **Update and Restart**. In-Game downloads it, checks it against the checksum GitHub lists, replaces the files, and closes and opens again.
4. **What's New** opens, with a switch for each new overlay. Then choose to keep your layout or start over.

**Without it.** In your Stay On Target In-Game folder, double-click **Check for Updates**. It says which version you have and which is newest, lists what's new, and changes nothing until you type **Y**. Then it downloads the same version of Stay On Target you have, checks it against the checksum GitHub lists, and replaces the files. In-Game closes and opens again by itself if it was running. Either way, the files it replaced are in `docs\Previous Version`: to go back, quit In-Game and copy them over your folder.

Your layouts are kept in `%LOCALAPPDATA%\StayOnTarget\InGame`, not in the folder. The first time you open the editor after an update, **What's New** shows what your version didn't have. **Keep My Layout** leaves everything as it is. **Reset My Layout** puts a ship layout's widgets back in their standard places: your bindings stay, and a copy of the layout you had stays in **Profiles**. A layout that isn't from Ship Layouts has **Start Over** instead: a new setup, and the layout you had stays in **Profiles**. **Reset Everything** asks first, then removes every profile, binding and setting and opens setup. It can't be undone.

**No Check for Updates in your folder**, or Windows blocks it? It came after 3.2. Update by hand: right-click the tray icon → **Quit**, replace the folder's files with the ones from the [newest zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest), and start the app again.

A stick is missing? See [troubleshooting](troubleshooting.md#a-device-isnt-showing-up).
