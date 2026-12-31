# Security

Stay On Target is a single HTML file. It loads no remote code and stores your layout only in the browser's local storage and in files you save yourself. It connects only to programs on this PC, and the page's Content Security Policy allows nothing but `ws://localhost`:

- **Capture Cockpit**, when you use it, asks OBS's WebSocket server for pictures of your game.
- **Ship Detection** and **Use My Star Citizen Bindings**, both off until you turn them on, talk to **Stay On Target Link** (or Stay On Target In-Game) on port 2943.

Link accepts connections from this PC only and refuses websites. A page opened from a file in a normal browser must say a random key to connect. Link writes that key into `link-key.js` beside `StayOnTarget.html`, where a website can't read it. That page then gets your ship, seat, flight bindings and Field of View, and what you turned on for Stay on the Dash and Hide Behind the mobiGlas (below), but no key presses and no mouse movement: those go only to an OBS Browser source with **Local file** ticked.

Link and In-Game read the keys your widgets show, and mouse movement, only while Star Citizen is the window in front. In-Game also listens for its own two hotkeys, Ctrl+Alt+E and Ctrl+Alt+H, at any time. With Ship Detection on, they also check the Esc key and whether the mouse pointer shows, only while Star Citizen is in front, to notice the pause menu. The page is told only that the game is in a menu.

Link and In-Game never read the clipboard or Windows Credential Manager. The one secret they read is the game's telemetry passphrase, from the game's own `attributes.xml`, to connect to the game on this PC. They don't save it.

**Stay on the Dash**, off until you turn it on, lets In-Game, or Link for OBS, read your head's angles from the shared memory where Beam Eye Tracker or OpenTrack leaves them for games on this PC. It also looks for the names of four tracker programs among the running ones, and reads four head tracking settings from the game's `attributes.xml` (whether head tracking is on, its Source, and whether the seat's roll and position offset are on), never the telemetry passphrase in the same file. It also checks whether your key for head tracking goes down, only while Star Citizen is in front. The page is told only the angles, whether they arrive, whether the game is in front, those names and settings, and that key or button. In In-Game, **Set Timing for Me** looks at small pictures of the screen the overlay is on, for up to 20 seconds and only while Star Citizen is in front. Each picture is compared with the one before and dropped; none is saved or sent.

**Hide Behind the mobiGlas**, off until you turn it on, lets In-Game, or Link for OBS, look at the bottom of the screen Star Citizen is on, to see whether the mobiGlas is open. It looks only after you press what you have set in the game for **mobiGlas**, **Map** or **CommLink App**, four times a second, for 8 seconds and while the mobiGlas is open, and only while the game is in front. It reads those bindings from `actionmaps.xml`. Each picture is dropped as soon as it has been checked; none is saved or sent. The page is told only open, closed, still looking or can't see, and which controller buttons to listen to.

The OBS WebSocket password is kept in memory until the page reloads, unless **Remember the Password on This PC** is ticked, as it is until you untick it. Then it's in the browser's local storage, which other local HTML files can read. It's never written to a layout or profile file.

Two things go on the internet, both only to GitHub. **Check for Updates** is a separate script in each download and does so when the pilot runs it. **Update Notices** in In-Game are off until the pilot turns them on: then the app, never the page, asks for the newest release at start, and downloads it when the pilot presses **Update and Restart** (`ingame/src/update.rs`). Both download from this repository's releases, refuse a file whose SHA-256 isn't the one GitHub lists, and never install an older version. Someone who took over this repository's releases could change both the file and its checksum. The attestation below shows which code a zip was built from.

## Reporting a problem

Please report security problems privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Don't open a public issue for them.

Include what you found, the steps to reproduce it, and the release version you downloaded.

## Verifying a download

Each release lists a SHA-256 checksum for every file it ships, in `SHA256SUMS.txt`. To check a download on Windows, open PowerShell in the folder that holds the zip and run:

```
Get-FileHash StayOnTarget.zip -Algorithm SHA256
```

The hash it prints should match the line for that file in `SHA256SUMS.txt`.

Releases after 3.2.0 also carry a build attestation: GitHub's signed record that the zip was built by this repository's Release workflow, and from which commit. With the [GitHub CLI](https://cli.github.com/):

```
gh attestation verify StayOnTarget.zip --repo Adobe-Wan/stay-on-target
```

It proves where the zip came from. It isn't a Windows code signature, so Windows can still warn about an unknown publisher.

## Sharing layouts safely

A shared layout `.json` file is data only: Stay On Target checks every value when it imports one. A `profile.js` file is a script that runs when the overlay loads, so only use one you saved yourself. Never use a `profile.js` someone else sent you.
