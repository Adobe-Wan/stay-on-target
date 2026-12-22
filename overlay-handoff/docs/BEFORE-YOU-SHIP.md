# Before you ship

## Rename

- `starter/src/config.rs`: all seven values.
- `starter/Cargo.toml`: `name`, `[lib] name`, `[[bin]] name`, `description`. If you rename the lib, also change
  `overlay_starter` in `main.rs` and `telemetry.rs`.
- `starter/assets/`: `app.ico`, and `tray-32.rgba` (32 by 32 pixels, raw RGBA, 4,096 bytes).
- `starter/web/overlay.js`: `STORE`, `EDIT_HOTKEY`, `HIDE_HOTKEY`. `overlay.html`: the title.
- `starter/checks/*.ps1`: the names in the `param` line.
- `starter/package.ps1` and `.github/workflows/overlay.yml`: the exe name.

## Licenses

- **Stay On Target code (MIT).** Keep the copyright line and license text (`starter/LICENSE`) in your app's download.
- **Fonts.** Barlow and JetBrains Mono are under the Open Font License. Keep the two `OFL-*.txt` files beside them.
- **Rust packages.** Your download must list them with their licenses. `cargo install cargo-about` makes the list. Save it
  as `starter/THIRD-PARTY-NOTICES.txt`, and `package.ps1` includes it.
- **Game art.** Neither this kit nor its license gives you any.

## Star Citizen telemetry terms

`starter/telemetry/` uses Roberts Space Industries' (RSI's) SDK under its Developer Terms, in full in
`starter/telemetry/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt`. This is a summary to help you decide, not legal advice.

- AdobeWan accepted these terms for Stay On Target. Read them again for the new app before you turn telemetry on.
- It is for Star Citizen only. Another game, Squadron 42, or a general-purpose product needs RSI's written permission.
- The app and all its features must be free. No ads, paywalls or sponsorship. Donations have their own rules.
- Say that the app is unofficial, and not endorsed or supported by RSI or Cloud Imperium Games.
- Before install, tell players what it reads and give a support and privacy contact.
- Telemetry stays on the player's PC and never triggers an action in the game.
- Include the license file and say what you changed. `package.ps1 -Telemetry` adds the file.

If any of that doesn't fit the new app, leave the feature off and delete `starter/telemetry/`, `starter/src/telemetry.rs`, the
telemetry lines in `Cargo.toml` and `overlay.js`, and the `feature = "telemetry"` parts of `main.rs`.

If you do ship it, rename what players see: the status texts in `starter/telemetry/src/lib.rs` and the `hello` message in
`starter/telemetry/src/server.rs` still say Stay On Target.

## Tell players

- Use Borderless.
- Which hotkey starts editing.
- G-Sync or FreeSync may turn off on some PCs with any always-on-top window. Say how to check and how to hide the overlay.
- Windows warns about an unknown publisher until the app is code-signed.
- Exactly which keys the app reads, and that nothing is saved or sent.
