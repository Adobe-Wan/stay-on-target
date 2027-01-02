**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. It's free, needs no account, and stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file, on Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.6.0/StayOnTarget.zip)**, for OBS |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.6.0/StayOnTarget-InGame.zip)**, which draws over the game. No OBS needed |
| Show viewers, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.6.0/StayOnTarget-Full.zip): the OBS version with cockpit pictures. Get it **instead of** the first one |

**New here?** Follow the steps for [OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). If Windows says it **protected your PC** from an app it doesn't recognize, choose **More info → Run anyway**: the apps aren't code-signed yet, so Windows doesn't know who made them. A message that names a **virus or threat** is different: see [Known issues](#known-issues).

**Already have it?** See [Updating](#updating) below.

## New in 3.6.0

**The dot, bar and percent can follow your in-game curves.** If you set a curve on your stick, throttle or pedals in Star Citizen, a small push gives your ship less than your hand does. The overlay can now show what the ship gets: with a curve of 2, half a push reads 25%. A full push still reads 100%. To turn it on:

1. Press **E** to open the editor, then open **Settings → Star Citizen Bindings**.
2. Turn on **Match In-Game Curves**. The line under it lists the curves it found.

It works on controls set up with **Use My Star Citizen Bindings**, and needs the Stay On Target Link or In-Game app from this version. It starts off in the layouts you already have, and on when you set up from the game again. [More about curves](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/bindings.md).

This is new, and not yet tested in flight. Star Citizen's makers don't publish how curves work, so the numbers follow what the community has worked out. If yours look wrong, turn the switch off and [tell us](#feedback).

**Link and In-Game no longer touch your clipboard or saved Windows passwords.** To find your ship, they need a passphrase that Star Citizen makes for its telemetry, the flight data it shares with apps on your PC. They now read it only from the game's own settings file, so **Paste Passphrase** is gone from the tray menu, by the clock.

- **Does Ship Detection say Check Telemetry?** In Star Citizen, open **Options → Comms, FOIP, VR & Head Tracking** and set **Game Telemetry** to **Yes**. If it already says Yes, regenerate the passphrase there.
- **Did you paste a passphrase before?** Windows still has the old copy, and nothing uses it now. To delete it, open **Credential Manager** from the Start menu, choose **Windows Credentials**, and remove **StayOnTargetLink/TelemetryPassphrase**.

## Changed

- **Newer Windows building blocks inside Link and In-Game.** You shouldn't notice a difference.

## Updating

Your profiles, layouts and settings stay.

**From 3.3.0 or newer:**

1. In your Stay On Target folder, double-click **Check for Updates**. Type **Y** and press Enter.
2. In OBS, click **StayOnTarget.html** under **Sources** and press **Refresh**, below the picture. Do this for every Stay On Target source you have: one left on the old version can drop your new settings. In-Game needs no refresh.

**From 3.2 or older,** update by hand this once:

1. As a backup, open **Profiles** and press **Download profile.js**.
2. Close Link and In-Game: right-click their icons by the clock and choose **Quit**.
3. Download the new zip, extract it, and copy its files over the ones in your folder. Start Link or In-Game again if you use them.
4. In OBS, do step 2 above.

**Do you use both the OBS version and In-Game?** Update both.

**Something wrong?** You can go back: download [3.5.0](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.5.0) and copy its files over your folder.

## Help us test

Try to break it, then tell us what happened. Our automatic tests use simulated controls, and your ships and hardware are different. These help the most:

- **Match In-Game Curves:** does the percent fit what your ship does? Tell us the control, its curve in the game, and what half a push shows.
- **Ship Detection:** does it still connect by itself? Tell us if it stays on **Check Telemetry** with Game Telemetry set to Yes.
- **Early Warning:** how often does it warn when there is no wall, or too late? Tell us your ship and the direction.
- **Quantum Travel:** is the ring centered on your widgets in your ship?
- **Resizing a group:** is the drag smooth, on a 4K screen too?
- **Hull and Shield:** can you read it on a bright sky? Is the dark edge thin enough on your screen?
- **Gamepad triggers:** does a half pull show about half? Does each trigger go the right way?
- **Hide Outside Star Citizen:** start In-Game, click into the game, then switch to another program. Does the overlay hide, and come back with the game?
- **Stay on the Dash:** does the line under the switch find your tracker? Tell us which one you use.
- **Does the overlay cost you FPS?** Tell us your FPS with it shown and hidden (**Ctrl+Alt+H**), your graphics card and your resolution.

## Known issues

**Downloading**

- **Windows may say it found a virus in the In-Game download.** Microsoft Defender did so on one pilot's PC with version 3.4.0. AdobeWan sent that file to Microsoft, whose analyst answered that it does not meet their criteria for malware and that the detection has been removed. That answer covers the 3.4.0 file only. Every version is a new file, so a warning can come back. If you see this warning, leave the file blocked, keep your antivirus on, and tell us the name Windows shows. The [source code](https://github.com/Adobe-Wan/stay-on-target) is public, and you can [check that a download was built from it](https://github.com/Adobe-Wan/stay-on-target/blob/main/SECURITY.md#verifying-a-download).

**In OBS and on stream**

- OBS shows at most four game controllers.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- Typing in Star Citizen's own chat can still light a key you show.

**Hiding by itself**

- The pause menu isn't noticed if you open it without Esc, such as from a gamepad. If you press Esc while holding Interact, the overlay may hide until you let go.
- The mobiGlas isn't noticed if you open it from the inner thought wheel. We haven't tried this feature with G-Sync, HDR, ultrawide screens or a turned head.
- **Hide Outside Star Citizen** hasn't been tried with several monitors.

**In flight**

- **Match In-Game Curves** doesn't count deadzones. It also misses a curve set on a whole group of controls instead of a single move.
- One pilot lost about 10 FPS with In-Game shown. We're looking for the cause.
- Hull and Shield is placed for a normal 16:9 widescreen. If it covers something in your cockpit, tell us your ship. It shows no armor, because the game doesn't report it.
- Speed Wall may turn red too early or too late. Tell us your ship and the direction.
- **Early Warning** can warn with no wall there when you turn while you push. When you boost backward and sideways at once, it comes too late.
- Stay on the Dash follows your head turning, not leaning, and doesn't work with TrackIR.

## Feedback

Bugs and feature requests are both welcome: **Help → Send Feedback** in the app, the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues), or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
