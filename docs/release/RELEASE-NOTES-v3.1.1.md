**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and nothing is sent over the internet.

## Which download do I need?

Most people need **one** file. Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.1.1/StayOnTarget.zip)** (Lite), for OBS |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.1.1/StayOnTarget-Full.zip): adds ship cockpit pictures. Get it **instead of** Lite |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.1.1/StayOnTarget-InGame.zip)**: draws over the game. No OBS or Link needed |

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). The apps aren't code-signed yet: if Windows warns, choose **More info → Run anyway**. `SHA256SUMS.txt` has the checksums.

## Fixed in 3.1.1

**In-Game no longer blocks your mouse and keyboard.** When you closed the editor from the page (the **E** key, **Edit Mode**, **Start Flying** or **Esc**), the In-Game window stayed in front, so clicks and key presses didn't reach Star Citizen. Now they reach the game as soon as the editor closes, whichever way you close it. This was in every In-Game version so far, so **please update if you use In-Game**.

The same fix lets the overlay page and the In-Game app talk to each other, so setup takes your mouse and keyboard from the first start.

The OBS version works as in 3.1.0, but update it too if you use both.

## New in 3.1

**Choose your overlays.** The last step of setup lists what shows over your game: Input Overlays, Status Overlays, Speed Wall Indicators, Quantum Travel and Boost Glow. All are on in a new setup. In layouts you already have, turn the new ones on in the **Theme** window, under **In Flight**. All but Input Overlays need [Ship Detection](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/ship-detection.md) on.

**Speed Wall Indicators (first version).** The edge of the screen warns you as your ship runs out of acceleration the way you push: yellow, then orange, then red and **WALL**. **Red Below** sets how soon it turns red. From an idea by Yie.

**Status Overlays (first version).** Your ship's hull in green and shield in blue, with percentages, in the same colors on every ship. Below half, each turns yellow, orange, then red. **Position** puts it in one bar under the crosshair, beside the ship diagram, or by the crosshair.

**Quantum Travel.** A circle in your ship maker's style draws itself while you calibrate, then a tunnel takes your sticks' place, with the time to arrival. It is on, in saved layouts too: turn it off in the Theme window.

**Boost Glow.** Whatever you push glows while your ship boosts.

**Any controls.** Two sticks, stick and throttle, stick and mouse, or mouse and keyboard: setup asks what you want to show. Hats, buttons and keys count as controls.

**Mouse.** Pitch / Yaw follows your mouse when you fly with it.

**A new look.** The default color and the widget typefaces changed, in saved layouts too. Colors and fonts you picked yourself stay.

**Update needed.** If the overlay and Link come from different downloads, the overlay says so when it opens. In OBS it stays quiet while you stream or record.

## Updating

Your profiles, layouts and settings carry over.

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Link or In-Game from the tray icon. Replace the folder's files, **Link included**, and start it again. The new features need the new Link.
3. In OBS, press **Refresh cache of current page** in the source's properties.

## Known issues

- Speed Wall Indicators is a first version. When it turns red may need tuning, so tell us your ship and which direction was early or late.
- Speed Wall stays quiet in an atmosphere, and covers only the strafes and throttle your layout shows.
- Status Overlays is a first version. It shows what the game reports, which has no armor. Its places are measured on a 16:9 screen, so tell us if it covers something on yours.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- OBS shows at most four game controllers.

## Feedback

**Help → Send Feedback** in the app, the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
