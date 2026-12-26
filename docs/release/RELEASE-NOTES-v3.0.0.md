**Stay On Target** shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and nothing is sent over the internet.

![Ship Layouts for Star Citizen cockpits](https://github.com/Adobe-Wan/stay-on-target/raw/main/docs/release/ship-layouts-all.jpg)

## Which download do I need?

Most people need **one** file. Windows 10 or 11.

| I want to... | Download |
|---|---|
| **Show my inputs to viewers** | **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.0.0/StayOnTarget.zip)** (Lite, about 5 MB), for OBS |
| The same, and arrange layouts **without the game running** | [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.0.0/StayOnTarget-Full.zip) (about 20 MB): adds ship cockpit pictures. Get it **instead of** Lite |
| **See my inputs on my own screen** | **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/download/v3.0.0/StayOnTarget-InGame.zip)** (about 2 MB): draws over the game. No OBS or Link needed |

**Start here:** [set up in OBS](https://github.com/Adobe-Wan/stay-on-target#set-up-in-obs) or [install In-Game](https://github.com/Adobe-Wan/stay-on-target#install-stay-on-target-in-game). The apps aren't code-signed yet: if Windows warns, choose **More info → Run anyway**. `SHA256SUMS.txt` has the checksums.

## New in 3.0

**Drag it into OBS.** Unzip, drag `StayOnTarget.html` onto the OBS window, right-click the new source and choose **Interact**. (Or [add it by hand](https://github.com/Adobe-Wan/stay-on-target/blob/main/docs/guide/obs.md#add-it-by-hand).)

**Link sits beside the overlay.** Open `StayOnTarget-Link.exe` once, and it offers to start with Windows.

**Setup is four short screens,** the same in OBS and In-Game:

1. **Start:** press **Use My Star Citizen Bindings**, or **Set Up by Hand** with no other app needed.
2. **Check Your Controls:** move each one once, and its line turns green.
3. **Pick Your Ship.**
4. **You're Set** says what works and what to do next.

By hand, a clear move goes on by itself. Setup stops to ask only when it isn't sure.

**A simpler panel.** Each tab opens with what you change most. The rest moved under **More**, at the end of the tab:

- **Layout → More:** exact width and height, padding, corners, 3D depth, grid, fonts, and where names and values sit.
- **Style → More:** effects, border, tilt and Projector.

Nothing was removed. **More** says how many settings in it are custom.

**Ships take your controls along.** Pedals, keys, mouse buttons and labels move with you to the next ship, also when Ship Detection switches. The next ship starts in the look you chose last.

**Pedals fit into ship layouts.** Yaw, roll or throttle on your pedals gets its own bar among the ship's widgets. Pedals with toe brakes stay a Pedals widget.

**Several OBS sources, one layout.** Change it in one, and the others follow. If two change the same profile at once, both versions are kept.

**Lighter at rest.** In-Game does about a quarter of the work it did while your controls are still.

Also new:

- You're Set in OBS says when your keys won't show over the game yet, and how to fix it.
- A damaged save no longer stops the app. It keeps a copy and starts setup.
- A [guide](https://github.com/Adobe-Wan/stay-on-target#guide) with pictures, also offline in `docs\Guide.html`.

## Updating

Your profiles, layouts and settings carry over.

1. Press **Download profile.js** in **Profiles**, as a backup.
2. Quit Link or In-Game from the tray icon. Replace the folder's files, and start it again. In the OBS version, delete the old `Stay On Target Link` folder.
3. In OBS, press **Refresh cache of current page** in the source's properties.

**Coming from before 2.1.2?** That was a [security update](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v2.1.2): replace Link and In-Game too.

## Known issues

- Not tried on a real PC yet: dragging onto OBS, the new setup with real sticks and pedals, and keycaps lighting up through Link over the live game. Please tell us how yours does.
- Windows blocks dragging when OBS runs as administrator. Add the page by hand.
- In-Game doesn't show mouse movement yet, only mouse buttons.
- ShadowPlay, or a Discord stream of the game window, will likely leave In-Game out. Use the OBS version to stream.
- OBS shows at most four game controllers.

## Feedback

**Help → Send Feedback** in the app, the Issues tab, or [Discord](https://discord.gg/TSrKTfAav). Say whether you use OBS or In-Game, your version and what you fly with.

Stay On Target is an unofficial fan project, neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen and its artwork belong to Cloud Imperium. Cockpit screenshots by AdobeWan.
