# Paste this into Claude Code in the other project

Fill in the two blanks, then paste everything below the line.

---

I want this app to have an in-game overlay, built from the kit in the `overlay-handoff` folder.

- The app: ______ (its name and what it does)
- What the overlay should show over the game: ______

Read these first: `overlay-handoff/START-HERE.md`, `overlay-handoff/docs/HOW-IT-WORKS.md`, and this project's own rules
(CLAUDE.md, if there is one). This project's rules win where they differ from the kit.

Then, before writing code, give me a short plan that says:

1. Which parts of the kit you will take and which you will leave out.
2. How it fits what this project already has. If it is already an Electron, Tauri or native app, carry the window rules
   over to it. Don't add a second app beside it unless you say why.
3. The name, data folder and hotkeys you suggest. They must differ from Stay On Target In-Game's (Ctrl+Alt+E and
   Ctrl+Alt+H) so both can run at once.
4. Whether it needs Star Citizen telemetry. If so, stop and show me the terms in `overlay-handoff/docs/BEFORE-YOU-SHIP.md`.

After I say yes:

- Set `starter/src/config.rs`, the names in `Cargo.toml`, the icons, and `STORE` and the hotkey names in
  `starter/web/overlay.js`.
- Get the unchanged sample building and running on my PC before you replace its page. That way, if something breaks, we
  know which change did it.
- Keep every rule in HOW-IT-WORKS under "Window rules" and "Page rules". Each one fixed a real problem.
- Don't inject into the game, read its memory, or send it input.
- Don't guess what a controller's axis does. Ask the player to move it.
- Run the kit's tests (`cargo test`, `npm test`) and add tests for the new page.
- Tell me what you ran and saw, apart from what you only expect. Real controllers, G-Sync, and how it looks over the game
  can only be checked on my PC: give me the steps in `docs/CHECK-ON-YOUR-PC.md`.
