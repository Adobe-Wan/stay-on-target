**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and it stays offline unless you turn on update notices or check for updates.

## Which download do I need?

Most people need **one** file. Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.1/StayOnTarget.zip)** (Lite), for OBS |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.1/StayOnTarget-Full.zip): adds ship cockpit pictures. Get it **instead of** Lite |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.3.1/StayOnTarget-InGame.zip)**: draws over the game. No OBS or Link needed |

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). The apps aren't code-signed yet: if Windows warns, choose **More info → Run anyway**. `SHA256SUMS.txt` has the checksums.

## New in 3.3.1

**Hull and Shield work like any other group.** In Edit Mode, double-click Hull or Shield to pick just that one, then move or resize it by itself. They stay one group. Right-click them, on the screen or in **Layers**, for more, such as **Separate Hull and Shield**, which makes two layers. **Combine Hull and Shield** puts them back.

**Set the bars your way.** **Segments** goes from 1 to 20 and **Bar Width** from 2 to 12 px, in the same panel. **Sides** now starts as thin as Arcs. A layout already on Sides keeps its wider bars until you pick Sides again or press **Reset Bars**.

**In-Game can hide when you leave the game.** With **Hide Outside Star Citizen** on, the overlay hides while another program is in front, and comes back with the game. It is on in a new setup, and off in a layout you already have: turn it on in **What's New** or in **Settings › Outside the Game**. Turn it off if you fly another game.

**Reset Everything is in What's New.** After an update you can keep your layout, reset it, or remove every profile, binding and setting and set up again. It asks first, because it can't be undone.

**The Theme window stays below the toolbar.** Drag its bottom edge to make it shorter. It remembers the height.

## Fixed

- **Hull bar in two greens.** One pilot saw part of the bar at half its width. We think their graphics card drew the lines at the wrong width, so the bars are now drawn another way. We couldn't reproduce it, so [tell us](https://github.com/Adobe-Wan/stay-on-target/issues) if you still see it.
- **Set Timing for Me** (experimental) should follow an eye tracker's big, fast turns, and says what was missing when it can't tell. Not tried with a real Beam Eye Tracker yet.
- **Shield Recharge Countdown** (experimental) now waits for hits that land while your shield is down, has a line from a ship's first fight, and ignores going to NAV and back. It needs the new Link or In-Game. Not tried in flight yet.
- **Pedals** placed beside a ship's row keep their whole percent on the screen.
- **Sides on the Mirai Fury** sit above the dash's upright readouts.
- **Minimalist** has even gaps on the Drake Clipper, Drake Cutter, P-72 and Razor.
- **Edit Mode warns you when you're live.** Viewers can see the editor and the cockpit picture behind it. The app used to say they couldn't.
- One press of **Ctrl+Alt+E** no longer closes the editor and opens it again.

In a layout you already have, pedals stay where they are: drag them up a little if their percent is cut off. For Minimalist's new spacing, press **Reset to Ship Layout**.

## Updating

Your profiles, layouts and settings carry over. From 3.3.0, double-click **Check for Updates** in your folder, then do step 3 if you use OBS. From 3.2 or older, update by hand this once:

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Link and In-Game from their tray icons. Replace the folder's files, **Link included**, and start it again. **If you use both the OBS version and In-Game, update both.**
3. In OBS, press **Refresh cache of current page** in the properties of every Stay On Target source. One left on the old version can drop your new settings.

## Known issues

- Hull and Shield is placed from pictures of each cockpit, on a 16:9 screen. In flight a dash can sit differently, so tell us your ship if it covers something. The game reports no armor, so none is shown.
- Stay on the Dash follows your head's turns, not leaning. Turn off X, Y, Z and Roll in OpenTrack's output, as the [guide](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/head-tracking.md) says. It doesn't work with TrackIR.
- **Hide Outside Star Citizen** hasn't been tried with several monitors or with G-Sync yet.
- When Speed Wall turns red may need tuning. Tell us your ship and which direction was early or late.
- Typing in Star Citizen's own chat can still light a key you show.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- OBS shows at most four game controllers.

## Feedback

**Help → Send Feedback** in the app, the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
