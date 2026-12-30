[← Guide](../../README.md#guide)

# Privacy, license and credits

## Privacy

No account, no ads, no tracking of our own, and Stay On Target stays offline unless you check for updates.

- **The OBS version** is one HTML file that makes no network requests. It connects only to programs on your own PC, and only when you ask: OBS, for **Capture Cockpit**, and Stay On Target Link.
- **Check for Updates** is a separate file in your folder, and in the OBS version the only part that goes online. It runs only when you double-click it. It asks GitHub for the newest release and, if you say yes, downloads it. GitHub sees your IP address, as when you open its website. Nothing about you, your devices or your layouts is sent.
- **Update Notices** in In-Game are off until you turn them on, at the end of setup, in What's New or in **Settings → Updates**. While they're on, In-Game asks GitHub for the newest release each time it starts, and again when you open the editor hours later. It downloads one only when you press **Update and Restart**. GitHub sees your IP address, and nothing else about you is sent.
- **In-Game and Link** connect to the internet for nothing else, and Link never does. In-Game draws its page with Microsoft's WebView2, a part of Windows that can [send Microsoft diagnostic data](https://learn.microsoft.com/microsoft-edge/webview2/concepts/data-privacy). Your Windows **Diagnostic data** setting controls the optional part. In-Game and Link read your controllers through Windows, as any game does. They add nothing to Star Citizen, install no driver and never read the game's memory.
- **Game files:** they read two, and never change them. The telemetry passphrase is for Ship Detection. `actionmaps.xml` is for **Use My Star Citizen Bindings**: your flight controls, their saturation, and your keys for the mouse and for head tracking. Your Field of View is in the same file as the passphrase (`attributes.xml`), and is read only for **Use My Star Citizen Bindings** or while **Settings › Field of View › Follow Star Citizen** is on. Four head tracking settings are in that file too, and are read only while **Stay on the Dash** is on.
- **Keys:** they check only the keys your widgets show, the ones you set under **Controls** and, with Ship Detection on, Esc and whether the mouse pointer shows, to notice the pause menu. They do it only while Star Citizen is the window in front. What you type in the game's own chat can still light a key your widgets show. In-Game listens for Ctrl+Alt+E and Ctrl+Alt+H at any time. Nothing is logged or sent off your PC.
- **Mouse:** if your layout has a Pitch / Yaw widget, they read how far the mouse moves, only while Star Citizen is in front. They never read where the pointer is. They also check your keys for Interact, free look and mouse mode.
- **Head tracking:** only while **Stay on the Dash** is on, which starts off, In-Game, or Link for OBS, reads which way your head points from Beam Eye Tracker or OpenTrack on your PC, and checks the key or button that turns head tracking on or off in the game. To say what is missing, it also looks for four programs by name among those running (Beam, Tobii Game Hub, OpenTrack and TrackIR) and reads four settings from the game's options file: whether head tracking is on, its Source, and whether the seat's roll and position offset are on. When you press **Set Timing for Me**, In-Game also looks at small pictures of the screen the overlay is on, for up to 20 seconds and only while Star Citizen is in front, to see how far the view is behind your head. Nothing is saved or sent off your PC.
- **Your screen:** besides **Set Timing for Me**, In-Game and Link look at it only while **Hide Behind the mobiGlas** is on, which starts off. When you press what you have set in the game for **mobiGlas**, **Map** or **CommLink App**, they look at the bottom of the screen Star Citizen is on, four times a second, for 8 seconds and while your mobiGlas is open. They read those bindings from `actionmaps.xml` and check them only while the game is in front. The pictures are never saved or sent.
- **Your profiles** stay on your PC.
- **Link's key file:** Link writes a small `link-key.js` beside `StayOnTarget.html`, so the page can connect when you open it in a browser and websites can't.

[SECURITY.md](../../SECURITY.md) has the details, and how to report a problem privately.

## License and credits

The license files are in `docs\licenses` of each download, and Stay On Target Link's are in `docs\link`.

- **MIT license** (see [LICENSE](../../LICENSE)). Use, share and change Stay On Target for free, as long as the license notice stays with it.
- **Fonts:** Barlow and JetBrains Mono, under the SIL Open Font License (`OFL-*.txt`). There is no other third-party code in `StayOnTarget.html`.
- **In-Game and Link** use open-source libraries, listed in `THIRD-PARTY-NOTICES.txt`. The Star Citizen SDK parts are used under RSI's developer terms (`LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt`).
- **Color themes** are fan-made and not official assets.
- **Cockpit screenshots** were captured from Star Citizen. Game imagery belongs to Cloud Imperium.

This is an unofficial Star Citizen fan project, not affiliated with the Cloud Imperium group of companies, and neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen®, Roberts Space Industries® and Cloud Imperium® are trademarks of Cloud Imperium Rights LLC. Ship manufacturer names are used only to describe color themes.
