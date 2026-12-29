**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and it stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file. Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.0/StayOnTarget.zip)** (Lite), for OBS |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.0/StayOnTarget-Full.zip): adds ship cockpit pictures. Get it **instead of** Lite |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.0/StayOnTarget-InGame.zip)**: draws over the game. No OBS or Link needed |

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). The apps aren't code-signed yet: if Windows warns, choose **More info → Run anyway**. `SHA256SUMS.txt` has the checksums.

## New in 3.3

**Hull and Shield stand around your crosshair.** Two new positions, **Arcs** and **Sides**: Hull on the left, Shield on the right, clear of the game's Advanced HUD. New setups start on Arcs. If you already use the bars above the dash, they stay there, now in your ship's own border, with Shield in five segments and Hull in ten. In every position the colors are now the game's own soft green and pale blue, with its glow.

**Layouts fit your Field of View.** Ship layouts line up with the cockpit at any Field of View. Follow Star Citizen's setting or enter your own in **Settings**, then use **Cockpit Height** if your dash sits higher or lower.

**Percentages follow your in-game saturation.** With bindings from the game, a widget reaches 100% where Star Citizen does.

**Updating is easier.** Double-click **Check for Updates** in your folder to get the next version. In-Game can also tell you when there is one: turn on **Update Notices**, which start off. After an update, **What's New** lists each new overlay with its switch, and you choose to keep your layout or reset it.

**Let telemetry pick your ship again.** Picked a ship yourself? The way back is at the top of **Ship Layouts**.

**Move Hull and Shield in one profile or all of them.** The first time you move it, you choose which. **Layers** shows it, and you can change it there.

**Better pedals and mouse.** If a controller's name doesn't say what it is (vJoy, for example), setup lets you say whether it is pedals, a throttle or a joystick. The mouse dot no longer changes mode when you click back into the game, and in Relative mode it reaches the edge on fast monitors.

**Cleaner widgets.** The roll arc shows on the M60 and 25 more ships, borders are even around cut corners, and Roll and Throttle share one panel without a dark band across it. In **Projection**, names and values on 21 ships with a bright dash are easier to read, and the Hull B's beams start on its light strip. The Drake Golem's widgets sit at the bottom center of the screen instead of off to the left. In a layout you already have, press **Reset to Ship Layout** to get the new roll arc, the Projection fixes and the Golem's new spot.

## Experimental Features

New ideas to try early, in **Settings**. All are off until you turn them on, and may change or go away.

- **Stay on the Dash** (In-Game only): with head tracking through OpenTrack, your widgets, **Hull and Shield** and **Quantum Travel** keep their place on the dash while you look around. [How to set it up](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/head-tracking.md) with a Tobii or Beam Eye Tracker (Beam isn't tried yet). It doesn't work with TrackIR.
- **Shield Recharge Countdown**: a thin line beside Shield fills until your shield starts to recharge. It times each ship by itself, so the first recharge in a ship shows no line.
- **Early Warning**: Speed Wall Indicators warn sooner and say EASE OFF.

## Updating

Your profiles, layouts and settings carry over. Coming from 3.2 or older, update by hand this once, because **Check for Updates** is new:

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Link and In-Game from their tray icons. Replace the folder's files, **Link included**, and start it again. **If you use both the OBS version and In-Game, update both.**
3. In OBS, press **Refresh cache of current page** in the properties of every Stay On Target source. One left on the old version can drop your new settings.

## Known issues

- Hull and Shield is placed from pictures of each cockpit, on a 16:9 screen. In flight a dash can sit differently, so tell us your ship if it covers something. The game reports no armor, so none is shown.
- Stay on the Dash follows your head's turns, not leaning. Turn off X, Y, Z and Roll in OpenTrack's output, as the guide says. **Set Timing for Me** is new and hasn't been tried beside the game: if it can't tell, set **Timing** by hand.
- When Speed Wall turns red may need tuning. Tell us your ship and which direction was early or late.
- Typing in Star Citizen's own chat can still light a key you show.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- OBS shows at most four game controllers.

## Feedback

**Help → Send Feedback** in the app, the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
