**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. It's free, needs no account, and stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file, on Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.4.0/StayOnTarget.zip)**, for OBS |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.4.0/StayOnTarget-InGame.zip)**, which draws over the game. No OBS needed |
| Show viewers, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.4.0/StayOnTarget-Full.zip): the OBS version with cockpit pictures. Get it **instead of** the first one |

**New here?** Follow the steps for [OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). If Windows warns about an app, choose **More info → Run anyway**: the apps aren't code-signed yet, so Windows doesn't know who made them.

**Already have it?** See [Updating](#updating) below.

## New in 3.4.0

**Hull and Shield has two new looks.** **Ring** is a thin line, and **Gauge** is small ticks between two rails. They are for the Arcs and Sides positions around your crosshair. New setups start with Ring, and yours keeps the look it has. To change it, press **E** to open the editor, click Hull and Shield, and pick one under **Look**.

**Hull and Shield is easier to read on a bright sky.** In the Arcs and Sides positions, a thin dark edge now goes around it, in layouts you already have too. Don't like it? Click Hull and Shield in the editor and set **Stroke Width** to 0.

**You can edit Hull and Shield like any other widget.** Give it a name, a background or a border, put it behind other widgets, or select it together with them.

**Groups can have their own background and border.** Select several widgets, press **Ctrl+G**, and open the **Group** tab. **Auto Layout**, on the same tab, keeps them in a tidy row or column with even gaps. [How groups work](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/arranging.md#groups).

**A gamepad's two triggers can work as a pair.** Setup asks for one trigger, then the other, and shows how far each is pulled. To change a widget you already have, select it, press **Rebind** and pull them.

**Lighter Drawing helps a PC that struggles beside the game.** It is one switch, off until you turn it on in **Settings → Performance**. **Boost Glow** also needs less work now, with nothing to turn on.

**Setup asks for your Field of View.** When the game doesn't give the number, the last setup screen has an empty box for it, so your widgets line up with your cockpit. You can also say which **Game Screen** you play on: 16:9, 21:9 or 32:9.

**Head tracking has step-by-step setup.** It is for **Stay on the Dash**, the experimental switch that keeps your widgets on your cockpit's dash while you look around. Pick Beam Eye Tracker, Tobii or OpenTrack, and a line tells you what is missing. It can work in OBS too, with Stay On Target Link. Nobody has flown this version with a real tracker yet. It is off until you turn it on. [Head tracking guide](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/head-tracking.md).

**The Start screen has clearer names.** **Automatic** sets itself up from your game. **By Hand** is for doing it yourself.

**Dragging in the editor has new keys.** **Alt** drags a copy, **Shift** keeps to a straight line, and **Ctrl** moves without snapping.

## Changed

- **Esc no longer closes the editor.** It only steps back. Press **E** to leave, or **Ctrl+Alt+E** in In-Game.
- **To edit one widget in a group, double-click it.** One click selects the whole group.

## Fixed

- **In-Game could stay on top of your other programs after a restart,** even with **Hide Outside Star Citizen** on. It now hides after every start. It is also on again after **Reset All**.
- **New widgets landed on top of your gauges.** They now go beside them.
- **Undo** left the wrong cockpit picture behind after you changed ships.
- **On a 4K screen,** the card that offers your Star Citizen bindings cut off its own button.
- **Two Stay On Target sources in OBS** could make an extra copy of your profile when your Field of View changed.
- **Shield Recharge Countdown** (experimental) could learn too short a wait when you were hit again.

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

**Something wrong?** You can go back: download [3.3.2](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.3.2) and copy its files over your folder. Settings that are new in 3.4.0, such as a group's background, won't show there.

## Help us test

Try to break it, then tell us what happened. We tested this version with simulated controls, and only partly in the real game. These help the most:

- **Hull and Shield:** can you read it on a bright sky? Is the dark edge thin enough on your screen?
- **Gamepad triggers:** does a half pull show about half? Does each trigger go the right way?
- **Hide Outside Star Citizen:** start In-Game, click into the game, then switch to another program. Does the overlay hide, and come back with the game?
- **Stay on the Dash:** does the line under the switch find your tracker? Tell us which one you use.
- **Does the overlay cost you FPS?** Tell us your FPS with it shown and hidden (**Ctrl+Alt+H**), your graphics card and your resolution.

## Known issues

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
- Stay on the Dash follows your head turning, not leaning, and doesn't work with TrackIR.

## Feedback

Bugs and feature requests are both welcome: **Help → Send Feedback** in the app, the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues), or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
