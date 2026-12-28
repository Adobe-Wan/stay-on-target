**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and nothing is sent over the internet.

## Which download do I need?

Most people need **one** file. Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.2.0/StayOnTarget.zip)** (Lite), for OBS |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.2.0/StayOnTarget-Full.zip): adds ship cockpit pictures. Get it **instead of** Lite |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.2.0/StayOnTarget-InGame.zip)**: draws over the game. No OBS or Link needed |

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). The apps aren't code-signed yet: if Windows warns, choose **More info → Run anyway**. `SHA256SUMS.txt` has the checksums.

## New in 3.2

**In-Game no longer blocks your mouse and keyboard.** When you closed the editor from the page (the **E** key, **Edit Mode**, **Start Flying** or **Esc**), the In-Game window stayed in front, so clicks and key presses didn't reach Star Citizen. Now they reach the game as soon as the editor closes. This was in every In-Game version up to 3.1.0, so **please update if you use In-Game**.

**Smaller Hull and Shield, close to the dash.** Two small bars, Shield over Hull, sit just above your ship's dash, clear of its radar and of Arena Commander's score tally. Hull is in five segments, so you can tell the two apart without color. In **Edit Mode** you can now drag and resize it like any widget.

**Speed Wall is easier to see.** A soft glow grows in from the edge you push toward and flashes once at the wall. It replaces the thin lines, in saved layouts too, and stays quiet in NAV mode.

**Projection looks like part of the cockpit.** On the Gladius, Vanguard and Ares the light comes from the lens under the radar again. Ships lit from their own lens, vent or lamp get **Soft Haze**, a glow without hard lines. In a layout you already have, press **Reset to Ship Layout** to get it. Projector lights you moved yourself now stay where you put them.

**A simpler Pick Your Ship.** Setup shows two choices: let telemetry pick, or pick a ship yourself.

**Keys light up only in the game.** In flight, keys and mouse buttons show only while Star Citizen is the window in front, on LIVE and PTU. Typing in Discord or a browser lights nothing.

**Link is closed to websites.** A website you visit could ask Link for your ship, seat and flight bindings. Link now refuses it.

Coming from 3.0 or older? See also [what was new in 3.1](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v3.1.0).

## Updating

Your profiles, layouts and settings carry over.

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Link and In-Game from their tray icons. Replace the folder's files, **Link included**, and start it again. **If you use both the OBS version and In-Game, update both:** the old In-Game can't get your ship from the new Link.
3. In OBS, press **Refresh cache of current page** in the source's properties.
4. If you moved Hull and Shield in a test build, press **Reset Position and Size** to get its new place.

## Known issues

- Hull and Shield is placed from pictures of each cockpit, on a 16:9 screen. In flight a dash can sit differently, so tell us your ship if the bars cover something. The game reports no armor, so none is shown.
- When Speed Wall turns red may need tuning. Tell us your ship and which direction was early or late. It stays quiet in an atmosphere, and covers only the strafes and throttle your layout shows.
- Typing in Star Citizen's own chat can still light a key you show.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- OBS shows at most four game controllers.

## Feedback

**Help → Send Feedback** in the app, the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
