**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. It's free, needs no account, and stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file, on Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.2/StayOnTarget.zip)**, for OBS |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.2/StayOnTarget-InGame.zip)**, which draws over the game. No OBS needed |
| Show viewers, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.2/StayOnTarget-Full.zip): the OBS version with cockpit pictures. Get it **instead of** the first one |

**New here?** Follow the steps for [OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). If Windows warns about an app, choose **More info → Run anyway**: the apps aren't code-signed yet, so Windows doesn't know who made them.

**Already have it?** See [Updating](#updating) below.

## New in 3.3.2

**The overlay can hide while your mobiGlas is open.** Your widgets get out of the way, and come back when you close it. It's experimental and off at first. To turn it on, open the editor and go to **Settings → Experimental Features → Hide Behind the mobiGlas**. In OBS it needs Stay On Target Link, the helper app in your folder. To know when your mobiGlas is open, it looks at the bottom of the game's screen after you press the key or button for it. It never saves or sends a picture. If your game stutters, turn it off. [More about it](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/ship-detection.md#hide-behind-the-mobiglas-experimental).

**Experimental Features are in setup too.** The last setup screen has a row for features we're still trying out. They may be unstable, so they're all off until you turn them on.

## Fixed

- **The overlay stayed on top of the pause menu.** It now hides about 2 seconds after you press Esc, and comes back when you close the menu. This works with Ship Detection on **Auto**. To notice the menu, Link and In-Game check your Esc key and whether the mouse pointer shows, only while Star Citizen is in front. Neither is saved or sent. We haven't tried it in the real game yet.

Coming from 3.3.0 or older? See what [3.3.1](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.3.1) and [3.3.0](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.3.0) added.

## Updating

Your profiles, layouts and settings stay.

**From 3.3.0 or 3.3.1:**

1. In your Stay On Target folder, double-click **Check for Updates**. Type **Y** and press Enter.
2. In OBS, click **StayOnTarget.html** under **Sources** and press **Refresh**, below the picture. Do this for every Stay On Target source you have: one left on the old version can drop your new settings. In-Game needs no refresh.

**From 3.2 or older,** update by hand this once:

1. As a backup, open **Profiles** and press **Download profile.js**.
2. Close Link and In-Game: right-click their icons by the clock and choose **Quit**.
3. Download the new zip, extract it, and copy its files over the ones in your folder. Start Link or In-Game again if you use them.
4. In OBS, do step 2 above.

**Do you use both the OBS version and In-Game?** Update both.

## Help us test

Try to break it, then tell us what happened. These help the most:

- **Pause menu:** open and close it with Esc, and with **Return to Game**. Does the overlay hide and come back?
- **mobiGlas:** open and close it every way you know. If the overlay stays, or hides when it shouldn't, tell us your screen resolution, Field of View and ship.
- **Shield Recharge Countdown and Early Warning** (both experimental): do they match what your ship does?
- **Your controls:** does a stick, throttle, pedal or gamepad not show, or show in the wrong place?

## Known issues

**In OBS and on stream**

- OBS shows at most four game controllers.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- Typing in Star Citizen's own chat can still light a key you show.

**Hiding by itself**

- The pause menu isn't noticed if you open it without Esc, such as from a gamepad. If you press Esc while holding Interact, the overlay may hide until you let go.
- The mobiGlas isn't noticed if you open it from the inner thought wheel. We haven't tried this feature with G-Sync, HDR, ultrawide screens or a turned head.
- **Hide Outside Star Citizen** hasn't been tried with several monitors or with G-Sync.

**In flight**

- Hull and Shield is placed for a normal 16:9 widescreen. If it covers something in your cockpit, tell us your ship. It shows no armor, because the game doesn't report it.
- Speed Wall may turn red too early or too late. Tell us your ship and the direction.
- Stay on the Dash follows your head turning, not leaning, and doesn't work with TrackIR. Set it up with the [head tracking guide](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/head-tracking.md).

## Feedback

Bugs and feature requests are both welcome: **Help → Send Feedback** in the app, the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues), or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
