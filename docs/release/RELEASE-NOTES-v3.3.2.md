**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and it stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file. Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.2/StayOnTarget.zip)** (Lite), for OBS |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.2/StayOnTarget-Full.zip): adds ship cockpit pictures. Get it **instead of** Lite |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.2/StayOnTarget-InGame.zip)**: draws over the game. No OBS or Link needed |

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). The apps aren't code-signed yet: if Windows warns, choose **More info → Run anyway**. `SHA256SUMS.txt` has the checksums.

## New in 3.3.2

**The overlay can hide while your mobiGlas is open.** Turn on **Hide Behind the mobiGlas** (experimental) and your widgets get out of the way, then come back when the mobiGlas closes, however you close it. After you press what opens the mobiGlas, Map or CommLink App, it looks at the bottom of the game's screen for the row of tabs. Pictures are never saved or sent. Looking uses some processor and graphics card, so turn it off if your game stutters. It works in In-Game, and in OBS with Link.

**Experimental Features are in setup too.** The last step, **You're Set**, has a folded row with the features still being tried: Early Warning, Shield Recharge Countdown, Hide Behind the mobiGlas and, in In-Game, Stay on the Dash. They may be unstable, so all of them are off until you turn them on. The same switches are in **Settings › Experimental Features**.

## Fixed

- **The overlay stayed on top of the pause menu.** With Ship Detection on **Auto**, it now hides about 2 seconds after you open the menu with Esc, and comes back when you close it. The game doesn't tell other programs about this menu, so Link and In-Game now check your Esc key and whether the mouse pointer shows, only while Star Citizen is in front. Neither is saved or sent. Not tried beside the real game yet.

Coming from 3.3.0 or older? See what [3.3.1](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.3.1) and [3.3.0](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.3.0) added.

## Help us test

Try to break it, then tell us what happened. These need real ships, screens and controls the most:

- **Pause menu:** open and close it with Esc, and with **Return to Game**. Does the overlay hide and come back?
- **mobiGlas:** open and close it every way you know. Tell us your resolution, Field of View and ship if the overlay stays, or hides when it shouldn't.
- **Shield Recharge Countdown and Early Warning:** do they match what your ship does?
- **Your setup:** sticks, throttles, pedals or gamepads that don't show, or show in the wrong place.

## Updating

Your profiles, layouts and settings carry over. From 3.3.0, double-click **Check for Updates** in your folder, then do step 3 if you use OBS. From 3.2 or older, update by hand this once:

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Link and In-Game from their tray icons. Replace the folder's files, **Link included**, and start it again. **If you use both the OBS version and In-Game, update both.**
3. In OBS, press **Refresh cache of current page** in the properties of every Stay On Target source. One left on the old version can drop your new settings.

## Known issues

- A pause menu opened without Esc, such as from a gamepad, isn't noticed. If you press Esc while holding Interact, the overlay may hide until you let go.
- A mobiGlas opened from the inner thought wheel isn't noticed. Hide Behind the mobiGlas hasn't been tried with G-Sync, HDR, ultrawide screens or a turned head yet.
- Hull and Shield is placed from pictures of each cockpit, on a 16:9 screen. In flight a dash can sit differently, so tell us your ship if it covers something. The game reports no armor, so none is shown.
- Stay on the Dash follows your head's turns, not leaning. Turn off X, Y, Z and Roll in OpenTrack's output, as the [guide](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/head-tracking.md) says. It doesn't work with TrackIR.
- **Hide Outside Star Citizen** hasn't been tried with several monitors or with G-Sync yet.
- When Speed Wall turns red may need tuning. Tell us your ship and which direction was early or late.
- Typing in Star Citizen's own chat can still light a key you show.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- OBS shows at most four game controllers.

## Feedback

Bugs and feature requests are both welcome: **Help → Send Feedback** in the app, the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues), or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
