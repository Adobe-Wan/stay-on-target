Stay On Target Link
===================

A small tray app that tells the Stay On Target overlay which Star Citizen ship and seat you're in, so the overlay can
switch to your layout for that ship and hide while you're on foot. It reads the game's own telemetry, on this PC.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
Cloud Imperium Games. Free, with no ads, accounts or paid features.

What it shares
- Only the ship's name, its maker and type, and your seat (pilot, gunner, crew, on foot, in a menu).
- Your flight controls, only if you press Use My Star Citizen Bindings in Stay On Target: which stick or pedal flies
  pitch, yaw, roll, strafe and throttle, and which way. They come from the game's own controls file (actionmaps.xml),
  which is read and never changed. No other binding is passed on.
- Only with the Stay On Target overlay, on this PC (127.0.0.1, port 2943). It never connects to the internet and
  refuses web pages. Nothing is saved, apart from a passphrase you paste (Windows Credential Manager, your user only).
- It never presses anything in the game. It doesn't use the game's Actions.

Set up (once)
1. In Star Citizen: Options > Comms, FOIP, VR & Head Tracking. Set Game Telemetry to Yes (and, if your game shows
   Local Services Access there, Local Only). If those options aren't there, RSI's StarDeck read-me describes the
   other way: the line  server.game.telemetry.enabled = 1  in user.cfg in the game's LIVE folder.
2. Run StayOnTarget-Link.exe. Windows may warn that it's from an unknown publisher (it isn't code-signed yet): More info > Run anyway. It has no window: its icon sits in the tray by the clock (click ^ if hidden).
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
Settings > Ship Detection > Controls. Stay On Target Link only checks those keys, 25 times a second, while the game
is connected. It doesn't take them from the game or other apps.

Resource use
It has no window and draws nothing, so it can't affect G-Sync or the game's frame pacing. It reads the game only while
an overlay is connected, and tells the overlay only when your ship or seat changes. Check it on your PC with
Check-Performance.ps1 (right-click > Run with PowerShell) while flying.

Support and privacy questions
GitHub Issues on Adobe-Wan/stay-on-target.

Licenses
Stay On Target: LICENSE-STAY-ON-TARGET.txt. Star Citizen SDK parts: LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt.
Other open-source parts: THIRD-PARTY-NOTICES.txt.
