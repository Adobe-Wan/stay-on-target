Stay On Target Link
===================

An optional helper for the OBS version of Stay On Target. It is not an overlay: on its own it shows nothing. It is a small
tray app that gives the overlay in OBS six things it can't get by itself:
- Which Star Citizen ship and seat you're in, so it can switch to your layout for that ship and hide while you're on foot.
- Your flight bindings, if you press Use My Star Citizen Bindings.
- The keys your widgets show, so they light up while the game has focus.
- The mouse, if your layout has a Pitch / Yaw widget.
- Whether your mobiGlas is open, if you turn on Hide Behind the mobiGlas (experimental).
- Which way your head points, if you turn on Stay on the Dash (experimental, for head tracking).

It comes inside the Stay On Target for OBS downloads: StayOnTarget-Link.exe, beside StayOnTarget.html. Nothing runs until
you open it, and the overlay works without it: if you don't want it, leave it alone or delete it.
Using Stay On Target In-Game instead? You don't need this app:
it is built in.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
Cloud Imperium Games. Free, with no ads, accounts or paid features.

What it shares
- Only the ship's name, its maker and type, your seat (pilot, gunner, crew, on foot, in a menu) and
  whether the ship is landed or boosting. The game doesn't say when its pause menu is open, so Link checks your Esc key
  and whether the mouse pointer shows, only while Star Citizen is the window in front. It passes on neither.
- Only with Quantum Travel on in Stay On Target (it is, until you turn it off): how far your ship has calibrated for a
  Quantum jump, the seconds to arrival and what kind of place is ahead (planet, station, surface, asteroids or a marker). Never the place's name.
- Only with Speed Wall on in Stay On Target: your ship's speed, Gs, master mode and whether it
  flies coupled, while
  you fly in space.
- Only with Status Overlays on in Stay On Target: your ship's hull, its shield and each
  shield face, in percent, its master mode (SCM, NAV or stealth), its hit warning light, and whether
  you are scanning, mining or salvaging.
- Your flight controls, only if you press Use My Star Citizen Bindings in Stay On Target: which stick, pedal, hat,
  buttons or keys fly pitch, yaw, roll, strafe and throttle, which way, each axis's saturation and each move's curve. They come from the game's own controls file (actionmaps.xml),
  which is read and never changed. For the mouse, also whether it is on
  pitch or yaw, and your keys for Interact, free look and Cycle Mouse Mode, and what turns
  head tracking on or off.
  No other binding is passed on, except with Hide Behind the mobiGlas on (below).
- Your Field of View, only if you press Use My Star Citizen Bindings or turn on Follow Star Citizen in Settings >
  Field of View: one number from the game's options file (attributes.xml), which is read and never changed. It places
  your ship layouts around your cockpit.
- The up and down of the keys your widgets show (W, Space ...), only while Ship Detection is on and Star Citizen is
  the window in front. The only other keys are the ones named in this file, and there is never a log. They go only to an OBS Browser source with Local file ticked, never to a page opened in a
  normal browser. Turn it off in Settings > Ship Detection > Show Keys While You Fly.
- Whether your mobiGlas is open, only with Hide Behind the mobiGlas on in Stay On Target (it starts off). The game
  doesn't say, so when you press what you have set in the game for mobiGlas, Map or CommLink App, Link looks at the bottom
  of the screen Star Citizen is on for the mobiGlas's row of tabs: four times a second, for 8 seconds and while it is open.
  The pictures are never saved or sent. Those bindings come from actionmaps.xml, and only the ones on a controller are
  passed on, because the overlay listens to those.
- Which way your head points, only with Stay on the Dash on in Stay On Target (it starts off): the angles Beam Eye Tracker or
  OpenTrack leaves for games on this PC. So the overlay can say what is missing, also which of four tracker programs is
  open (Beam, Tobii Game Hub, OpenTrack or TrackIR), and four head tracking settings from the game's options file
  (attributes.xml): whether it is on, its Source, and whether the seat's roll and position offset are on. And the key or
  button that turns head tracking on or off in the game. Never saved or sent off this PC.
- How far the mouse moves, only if your layout has a Pitch / Yaw widget, only while Star Citizen is in front, and only to the
  same OBS source, with the up and down of your keys for Interact, free look and mouse mode. Never where the pointer
  is, and never a log. Turn it on or off in Settings > Ship Detection > Show Mouse While You Fly.
- Only with the Stay On Target overlay, on this PC (127.0.0.1, port 2943). It never connects to the internet and
  refuses websites. Nothing is saved, apart from a passphrase you paste (Windows Credential Manager, your user only), whether it
  starts with Windows, and a random key (in %LOCALAPPDATA%\StayOnTarget, and in link-key.js beside StayOnTarget.html). The
  key lets StayOnTarget.html connect when you open it in a browser. A website can't read it.
- It never presses anything in the game. It doesn't use the game's Actions.

Set up (once)
1. In Star Citizen: Options > Comms, FOIP, VR & Head Tracking. Set Game Telemetry to Yes (and, if your game shows
   Local Services Access there, Local Only). If those options aren't there, RSI's StarDeck read-me describes the
   other way: the line  server.game.telemetry.enabled = 1  in user.cfg in the game's LIVE folder.
2. Open StayOnTarget-Link.exe, beside StayOnTarget.html. The first time, it asks whether to start with Windows; nothing is
   set unless you press Start With Windows. Windows may warn that it's from an unknown publisher (it isn't code-signed yet): More info > Run anyway. It has no window: its icon sits in the tray by the clock (click ^ if hidden).
3. In Stay On Target (Edit Mode): Settings > Star Citizen > Ship Detection > Pick Layouts: With Telemetry.
   The toolbar chip shows what it sees.

Passphrase
Stay On Target Link reads the telemetry passphrase the game saves in your profile, so usually there's nothing to do.
If the tray says it needs the passphrase: in the game, copy Game Telemetry Passphrase (same Options page), then
right-click the tray icon > Paste Passphrase.

Tray menu (right-click the icon)
- Paste Passphrase, Start With Windows, Open Read Me, Quit.

Keys
Show Anyway (Insert by default), Load Offered Layout and Pause Ship Detection are set in Stay On Target's
Settings > Ship Detection > Controls. Stay On Target Link checks those keys 25 times a second while the game is
connected, and the keys your widgets show 40 times a second while an overlay asks for them. It also checks Esc, 25
times a second, to notice the pause menu. While your widgets, Stay on the Dash or Hide Behind the mobiGlas need them, it
also checks your game's keys for head tracking, the mobiGlas, Map, CommLink App and mouse mode. It checks no other
keys, and doesn't take any from the game or other apps.

Resource use
It has no window and draws nothing, so it can't affect G-Sync or the game's frame pacing. It reads the game only while
an overlay is connected, and tells the overlay only when your ship or seat changes, or it lands or takes off.
With Hide Behind the mobiGlas on, it also copies a strip of your screen four times a second after you open your
mobiGlas and while it is open.
With Stay on the Dash on, it also reads your head's angles about 125 times a second and tells the overlay when they
change, and looks at which programs are running every 2 seconds while no angles arrive.
That has not been measured beside the game yet. Check it on your PC with
Check-Performance.ps1 (right-click > Run with PowerShell) while flying.

Support and privacy questions
GitHub Issues on Adobe-Wan/stay-on-target.

Licenses
Stay On Target: LICENSE-STAY-ON-TARGET.txt. Star Citizen SDK parts: LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt.
Other open-source parts: THIRD-PARTY-NOTICES.txt.
