**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. It's free, needs no account, and stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file, on Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.5.0/StayOnTarget.zip)**, for OBS |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.5.0/StayOnTarget-InGame.zip)**, which draws over the game. No OBS needed |
| Show viewers, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.5.0/StayOnTarget-Full.zip): the OBS version with cockpit pictures. Get it **instead of** the first one |

**New here?** Follow the steps for [OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). If Windows says it **protected your PC** from an app it doesn't recognize, choose **More info → Run anyway**: the apps aren't code-signed yet, so Windows doesn't know who made them. A message that names a **virus or threat** is different: see [Known issues](#known-issues).

**Already have it?** See [Updating](#updating) below.

## New in 3.5.0

**Resize a whole group at once.** Press **E** to open the editor, click a group and drag one of its corners. The widgets and the space between them grow or shrink together. Hold **Ctrl** to resize from the center. [How groups work](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/arranging.md#groups).

**Quantum Travel centers on low widgets.** In many ships the widgets sit at the bottom edge, so the ring around them was off center. They now rise to the middle of the ring while you line up a jump, and go back afterward. Your saved layout stays as it is.

**Early Warning knows four ships much better.** It is the experimental switch that warns you before your ship hits its top speed, called the speed wall. In the **Gladius**, **F7A Hornet Mk II**, **M80** and **Arrow** it now uses AdobeWan's own flight measurements. **EASE OFF** means let go a little, and **WALL** means you won't get any faster. Other ships keep the usual Speed Wall warning. To try it:

1. Press **T** to open Theme, and turn on **Speed Wall Indicators** under **In Flight**.
2. Open **Settings → Experimental Features** and turn on **Early Warning**.

It needs Ship Detection, and the Stay On Target Link or In-Game app from this version. [More about Early Warning](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/ship-detection.md#early-warning-experimental).

## Changed

- **Speed Wall reads one more thing from the game:** whether you fly coupled or decoupled. Like the rest, it stays on your PC.
- **The Quantum tunnel takes less work to draw.** It looks the same.
- **Link and In-Game no longer touch your clipboard or saved Windows credentials.** **Paste Passphrase** is gone from the tray menu, because they read the passphrase from the game. If Ship Detection says **Check Telemetry**, set **Game Telemetry** to **Yes** in the game's options, or regenerate the passphrase there. Did you paste one before? You can delete it: open **Credential Manager** in Windows, choose **Windows Credentials**, and remove **StayOnTargetLink/TelemetryPassphrase**.
- **Newer building blocks inside Link and In-Game.** You shouldn't notice a difference.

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

**Something wrong?** You can go back: download [3.4.0](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.4.0) and copy its files over your folder.

## Help us test

Try to break it, then tell us what happened. AdobeWan tested this version, and our automatic tests use simulated controls. Your ships and hardware are different. These help the most:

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

- **Windows may say it found a virus in the In-Game download.** Microsoft Defender did so on one pilot's PC with version 3.4.0. AdobeWan sent that file to Microsoft for review on December 31, 2026, and Microsoft's final answer is still open. If you see this warning, leave the file blocked, keep your antivirus on, and tell us the name Windows shows. The [source code](https://github.com/Adobe-Wan/stay-on-target) is public, and you can [check that a download was built from it](https://github.com/Adobe-Wan/stay-on-target/blob/main/SECURITY.md#verifying-a-download).

**In OBS and on stream**

- OBS shows at most four game controllers.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- Typing in Star Citizen's own chat can still light a key you show.

**Hiding by itself**

- The pause menu isn't noticed if you open it without Esc, such as from a gamepad. If you press Esc while holding Interact, the overlay may hide until you let go.
- The mobiGlas isn't noticed if you open it from the inner thought wheel. We haven't tried this feature with G-Sync, HDR, ultrawide screens or a turned head.
- **Hide Outside Star Citizen** hasn't been tried with several monitors.

**In flight**

- One pilot lost about 10 FPS with In-Game shown. We're looking for the cause.
- Hull and Shield is placed for a normal 16:9 widescreen. If it covers something in your cockpit, tell us your ship. It shows no armor, because the game doesn't report it.
- Speed Wall may turn red too early or too late. Tell us your ship and the direction.
- **Early Warning** can warn with no wall there when you turn while you push. When you boost backward and sideways at once, it comes too late.
- Stay on the Dash follows your head turning, not leaning, and doesn't work with TrackIR.

## Feedback

Bugs and feature requests are both welcome: **Help → Send Feedback** in the app, the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues), or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
