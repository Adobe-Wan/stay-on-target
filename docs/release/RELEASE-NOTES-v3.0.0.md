**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, open source, no account, and nothing is sent over the internet.

![Ship Layouts for Star Citizen cockpits](https://github.com/Adobe-Wan/stay-on-target/raw/main/docs/release/ship-layouts-all.jpg)

## Which download do I need?

Pick by who should see the overlay. Most people need **one** file.

| I want to... | Download | What it is |
|---|---|---|
| **Show my inputs to viewers** on my stream or recording | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.0.0/StayOnTarget.zip)** (Lite, about 5 MB) | **Stay On Target for OBS.** One file you drag onto OBS, plus the optional helper Stay On Target Link |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.0.0/StayOnTarget-Full.zip) (about 20 MB) | The OBS version plus ship cockpit pictures to place widgets against. Get it **instead of** Lite |
| **See my own inputs on my own screen** while I fly | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.0.0/StayOnTarget-InGame.zip)** (about 2 MB) | **Stay On Target In-Game.** A Windows app that draws over the game. No OBS and no Link needed |

`SHA256SUMS.txt` has checksums for every zip. "Source code" below is for developers.

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). Needs Windows 10 or 11. The apps aren't code-signed yet, so Windows SmartScreen may warn: choose **More info → Run anyway**.

## New in 3.0

**Getting it into OBS is one drag.** Unzip, drag `StayOnTarget.html` onto the OBS window, right-click the new source and choose **Interact**. There are no settings to fill in. (Dragging doesn't work? [Add it by hand](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/obs.md#add-it-by-hand).)

**Setup is four short screens:** Start, Check Your Controls, Pick Your Ship, You're Set. They are the same in OBS and In-Game.

- **Fly Star Citizen? Skip the questions.** **Use My Star Citizen Bindings** is the first button, and says what it reads before you press it.
- **By hand, it keeps moving.** A clear move shows what it found and goes on by itself. It stops to ask only when it isn't sure.
- **You see that it works.** Move each control once and its line turns green.
- **It ends when you're done.** You're Set says what works and what to do next. The tour starts only if you press **Take the Tour**.
- **Leave early if you like.** Stay On Target says which controls are left, and **Bind Inputs** goes on from there.

**Ship layouts take your things along.** Pedals, keys, mouse buttons and labels move with you to the next ship, also when Ship Detection switches. The next ship starts in the look you chose last.

**Link is one double-click, once.** `StayOnTarget-Link.exe` sits right beside the overlay in the OBS download, says that it runs, and offers to start with Windows.

Also new:
- **Keyboard and mouse pilots are told the truth.** You're Set in OBS says when keys won't show over the game yet, and the one step that fixes it.
- **Pedals that already do a job aren't asked about it again.**
- **Undo keeps every widget in its place** after the window changes shape, and three long-named ships are no longer forgotten on reload.
- **Lighter at rest.** In-Game does about a quarter of the work it did while your controls are still.
- **Draw rate 30 FPS** does less work, In-Game too.
- **A damaged save no longer stops the app.** It says so, keeps a copy and starts setup.
- **Reset All** also turns off Ship Detection and Star Citizen Bindings.
- **Keycaps in OBS light up when In-Game does Link's job** on the same PC.
- **A [guide](https://github.com/Adobe-Wan/stay-on-target#guide) by task, also offline.** Each download has it with pictures in `docs\Guide.html`. The OBS folder starts with `START HERE.txt` and little else.
- **Opened the page in your browser first?** It says that this is a preview, and how to get it into OBS or onto your own screen.

## Updating

Your profiles, layouts and settings carry over.

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Stay On Target Link or In-Game from the tray icon, if you use it. Replace the whole folder's files, and start it again. In the OBS version, delete the old `Stay On Target Link` folder: Link now sits beside `StayOnTarget.html`.
3. In OBS, press **Refresh cache of current page** in the Browser source's properties.

**Coming from a version before 2.1.2?** That was a [security update](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v2.1.2). Replace Link and In-Game too, not just the overlay file.

## Known issues
- Dragging onto OBS follows OBS's own code, but we haven't tried it on a real PC yet. Windows blocks it when OBS runs as administrator: then add the page by hand.
- The new setup has been checked with simulated controllers, not yet on real sticks and pedals. Please tell us how yours does.
- Keycaps lighting up in OBS through Link haven't been confirmed over the live game yet.
- In-Game: mouse movement widgets don't move yet (mouse buttons do).
- In-Game: tools that record only the game (ShadowPlay, a Discord stream of the game window) will likely leave the overlay out. Use the OBS version to stream it.
- With head tracking the cockpit moves and the widgets stay put, which shows most in Projection.
- OBS shows at most four game controllers.

## Feedback
**Help → Send Feedback** in the app, the **Feedback** form on the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Please say whether you use OBS or In-Game, your version (top of Help) and what you fly with.

Stay On Target is an unofficial fan project. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots were captured in Star Citizen by AdobeWan.
