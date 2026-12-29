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

- **Mouse movement** shows only while Star Citizen is in front. [Match it to your mouse mode](keys-and-mouse.md#mouse-movement).
- **Capture Cockpit** and Keep-Clear Zones are only in the OBS version. Here you arrange widgets over the live game.
- **Recordings.** The overlay is its own window over the game. Tools that record only the game, such as NVIDIA ShadowPlay or a Discord stream of the game window, will likely leave it out. Sharing your whole screen should include it. Neither is tested yet. To show it to viewers, use [the OBS version](obs.md).
- **Ultrawide.** Ship layouts go on the centered 16:9 area, where the cockpit should be. This isn't tested in the game yet. If yours sits elsewhere, drag the ship's group into place.
- **Speed.** The overlay draws at most 60 times a second.

## Stay on the Dash (Experimental)

If you look around with head tracking, your widgets normally move with your view. **Stay on the Dash** keeps them in their place on the cockpit's dash instead.

It works with [OpenTrack](https://github.com/opentrack/opentrack), which takes a webcam, a Tobii or another head tracker as its input.

1. In OpenTrack, set **Output** to **freetrack 2.0 Enhanced** and press **Start**. In Star Citizen, set the head tracking source to **TrackIR**.
2. In OpenTrack's **Options → Shortcuts**, set **Center** to the key or button you like. It recenters the game's view and your widgets together. The game's own recenter key is for everything "except TrackIR", as the game's key list says, so it isn't used here.
3. In the same place, set **Zero** to the button that turns head tracking on and off. It turns the game's view and your widgets forward together, and back again. Leave head tracking on in Star Citizen and use only this one: the game doesn't say whether its own is on, so two switches can end up opposite.
4. In **Options → Output**, set the source of **X**, **Y** and **Z** to **Disabled**, so the game's view turns but doesn't lean. The widgets don't follow leaning, so with it on they slide off their spot.
5. In Stay On Target's editor, open **Settings → Experimental Features** and turn on **Stay on the Dash**. The line under it says whether OpenTrack is running.
6. Set your **Field of View** in Settings, or follow Star Citizen's.
7. Press **Set Timing for Me**. Star Citizen has to run in Borderless or Windowed, and you sit in your ship, parked. The editor closes, and a note at the top of the screen says when to turn your head left and right, for about 10 seconds. Your widgets are away until it's done. Then the note says what **Timing** was set to, or what to change before you try again.
8. Fly, and turn your head quickly. To fine-tune by hand: if the widgets move before the dash, raise **Timing**. If they trail behind, lower it.

Good to know:

- **Set Timing for Me** measures how far the game's view is behind your head. For those seconds only, In-Game looks at small pictures of the screen the overlay is on, while Star Citizen is in front. It compares each one with the one before, and saves and sends nothing.
- **Hull and Shield** turns with the cockpit too.
- If you do use your Star Citizen key or button that turns head tracking on and off, the widgets count its presses, once your [bindings come from the game](bindings.md#bindings-from-star-citizen). Until then it is Numpad /, the game's own. If they end up opposite, turn **Stay on the Dash** off and on.
- Free look and zoom move the view without your head, so the widgets don't follow those.
- Status Overlays, Speed Wall Indicators and Quantum Travel stay fixed to the screen. In Edit Mode nothing turns.

## Update to a new version

**From inside the app.** Turn on **Update Notices**: the switch is on the last screen of setup, in What's New after an update, and in **Settings → Updates**. It starts off, and while it's off In-Game stays offline. With it on, In-Game asks GitHub for the newest version each time it starts.

1. When there is a newer one, a note says **Update Available** over the game for 12 seconds. Press **Ctrl+Alt+E**.
2. Press **Update Available** in the toolbar. The window lists what changed between your version and the newest.
3. Press **Update and Restart**. In-Game downloads it, checks it against the checksum GitHub lists, replaces the files, and closes and opens again.
4. **What's New** opens, with a switch for each new overlay. Then choose to keep your layout or start over.

**Without it.** In your Stay On Target In-Game folder, double-click **Check for Updates**. It says which version you have and which is newest, lists what's new, and changes nothing until you type **Y**. Then it downloads the same version of Stay On Target you have, checks it against the checksum GitHub lists, and replaces the files. In-Game closes and opens again by itself if it was running. Either way, the files it replaced are in `docs\Previous Version`: to go back, quit In-Game and copy them over your folder.

Your layouts are kept in `%LOCALAPPDATA%\StayOnTarget\InGame`, not in the folder. The first time you open the editor after an update, **What's New** shows what your version didn't have. **Keep My Layout** leaves everything as it is. **Reset My Layout** puts a ship layout's widgets back in their standard places: your bindings stay, and a copy of the layout you had stays in **Profiles**. A layout that isn't from Ship Layouts has **Start Over** instead: a new setup, and the layout you had stays in **Profiles**.

**No Check for Updates in your folder**, or Windows blocks it? It came after 3.2. Update by hand: right-click the tray icon → **Quit**, replace the folder's files with the ones from the [newest zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest), and start the app again.

A stick is missing? See [troubleshooting](troubleshooting.md#a-device-isnt-showing-up).
