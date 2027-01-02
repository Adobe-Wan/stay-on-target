[← Guide](../../README.md#guide)

# Privacy, license and credits

## Privacy

**In short:** no account, no ads and no tracking of our own. Nothing you do or fly leaves your PC. Stay On Target itself goes online only to look for updates, and only when you ask. It never reads the game's memory, adds nothing to the game and presses nothing in it.

### What goes online

- **The OBS version:** nothing. It is one HTML file that makes no network requests. It talks only to programs on your own PC, and only when you ask: OBS, for **Capture Cockpit**, and Stay On Target Link.
- **Check for Updates,** the file in your folder: only when you double-click it. It asks GitHub for the newest release and, if you say yes, downloads it.
- **Update Notices** in In-Game: off until you turn them on. While they're on, In-Game asks GitHub for the newest release each time it starts, and again when you open the editor hours later. It downloads one only when you press **Update and Restart**.
- **Link:** never.

When something asks GitHub, GitHub sees your IP address, as when you open its website. Nothing about you, your devices or your layouts is sent.

In-Game draws its page with Microsoft's WebView2, a part of Windows that can [send Microsoft diagnostic data](https://learn.microsoft.com/microsoft-edge/webview2/concepts/data-privacy). Your Windows **Diagnostic data** setting controls the optional part.

### What In-Game and Link read on your PC

Nothing in this table leaves your PC, and no key presses are saved.

| What | When | Why |
|---|---|---|
| **Your controllers,** through Windows, as any game does | While they run | To show your inputs |
| **The keys your widgets show,** and the ones you set under **Controls** | Only while Star Citizen is in front | To light them up. Typing in the game's chat can light them too |
| **Esc, and whether the mouse pointer shows** | With Ship Detection on, while Star Citizen is in front | To notice the pause menu |
| **How far the mouse moves,** never where it is, and your keys for Interact, free look and mouse mode | If your layout has a Pitch / Yaw widget, while Star Citizen is in front | To show the mouse |
| **Ctrl+Alt+E and Ctrl+Alt+H** | In-Game only, at any time | To open the editor and hide the overlay |
| **Live flight data from the game:** [the full list](ship-detection.md#what-it-shares) | With Ship Detection on | To change layouts, hide the overlay and show your ship's state |
| **The telemetry passphrase,** from the game's `attributes.xml` | For Ship Detection | To connect to the game's telemetry |
| **Your flight controls,** their saturation and curves, and your keys for the mouse and for head tracking, from the game's `actionmaps.xml` | For **Use My Star Citizen Bindings** | So you don't have to bind by hand |
| **Your Field of View,** from `attributes.xml` | For **Use My Star Citizen Bindings**, or while **Follow Star Citizen** is on | To line widgets up with your cockpit |

They read the game's two files and never change them. They install no driver, and never read your clipboard or the passwords saved in Windows.

### Only if you turn it on

Both start off, under **Experimental Features**:

- **Stay on the Dash,** for head tracking. In-Game, or Link for OBS, reads which way your head points from Beam Eye Tracker or OpenTrack, and checks the key or button that turns head tracking on or off in the game. To say what is missing, it looks for four programs by name among those running (Beam, Tobii Game Hub, OpenTrack and TrackIR) and reads four settings from `attributes.xml`: whether head tracking is on, its Source, and whether the seat's roll and position offset are on. When you press **Set Timing for Me**, In-Game also looks at small pictures of the screen the overlay is on, for up to 20 seconds and only while Star Citizen is in front, to see how far the view is behind your head.
- **Hide Behind the mobiGlas.** It reads what you have set for **mobiGlas**, **Map** and **CommLink App** from `actionmaps.xml`, and checks those only while the game is in front. After you press one, In-Game or Link looks at the bottom of the screen Star Citizen is on, four times a second, for 8 seconds and while your mobiGlas is open. After you switch back to the game, it looks once.

The pictures are never saved or sent.

### What stays on your PC

- **Your profiles and settings.**
- **Link's key file:** a small `link-key.js` beside `StayOnTarget.html`, so the page can connect to Link when you open it in a browser and websites can't.

[SECURITY.md](../../SECURITY.md) has the details, and how to report a problem privately.

## License and credits

The license files are in `docs\licenses` of each download, and Stay On Target Link's are in `docs\link`.

- **MIT license** (see [LICENSE](../../LICENSE)). Use, share and change Stay On Target for free, as long as the license notice stays with it.
- **Fonts:** Barlow and JetBrains Mono, under the SIL Open Font License (`OFL-*.txt`). There is no other third-party code in `StayOnTarget.html`.
- **Ship limits** for Early Warning, inside `StayOnTarget.html`: by AdobeWan (Speedwall Lab), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [full file](https://github.com/Adobe-Wan/stay-on-target/tree/main/data/ship-limits) also holds values from the Star Citizen Wiki, treated as CC BY-SA 4.0. The overlay doesn't use those.
- **In-Game and Link** use open-source libraries, listed in `THIRD-PARTY-NOTICES.txt`. The Star Citizen SDK parts are used under RSI's developer terms (`LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt`).
- **Color themes** are fan-made and not official assets.
- **Cockpit screenshots** were captured from Star Citizen. Game imagery belongs to Cloud Imperium.

This is an unofficial Star Citizen fan project, not affiliated with the Cloud Imperium group of companies, and neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen®, Roberts Space Industries® and Cloud Imperium® are trademarks of Cloud Imperium Rights LLC. Ship manufacturer names are used only to describe color themes.
