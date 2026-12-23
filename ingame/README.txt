Stay On Target In-Game
======================

For seeing your own stick, throttle, pedal and key inputs over Star Citizen, on your own screen, without OBS. To show them
to viewers on a stream, get Stay On Target for OBS (StayOnTarget.zip) instead, or use both. This is the same
StayOnTarget.html as the OBS version, in one transparent window that sits on top of the game. The window is
click-through: the game keeps your mouse, keyboard and focus. Ship layouts switch by themselves from Star Citizen's
telemetry (Stay On Target Link is built in).

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
Cloud Imperium Games. Free, with no ads, accounts or paid features.

Start
1. Star Citizen: Graphics > Window Mode: Borderless. (An overlay can't show over exclusive Fullscreen.)
2. Unzip this whole folder anywhere, then run StayOnTarget-InGame.exe. Windows may warn that it's from an unknown
   publisher (it isn't code-signed yet): More info > Run anyway.
   If Star Citizen or the RSI Launcher runs as administrator, run this app as administrator too, or Windows hides
   your sticks from it while the game has focus.
3. Its icon sits in the tray by the clock. The first time, the editor opens for first setup, over the game.
4. PRESS CTRL+ALT+E TO BEGIN. The overlay is click-through: your mouse and keyboard go to whatever is behind it,
   so you can't click it until you press Ctrl+Alt+E. That opens the editor over the game. Press Ctrl+Alt+E again
   (or Done) to give the mouse back. A note at the top of the screen says this each time the app starts.

G-Sync / FreeSync
Any always-on-top window can make Windows turn variable refresh off for the game on some PCs (tearing, or your
monitor's refresh counter stuck at its maximum). Check with your monitor's own counter, overlay showing and hidden
(Ctrl+Alt+H). If it only breaks while the overlay shows, keep it hidden while you fly or use the OBS version.
Tobii users: the Tobii eye-tracking app's own on-top window can turn G-Sync off by itself. Quit it and check again.

Hotkeys (they work while the game has focus)
- Ctrl+Alt+E   Edit Layout: the overlay takes the mouse and keyboard and the editor opens over the live game.
               Press again (or Done / E in the editor) to give the mouse back to the game.
- Ctrl+Alt+H   Hide / Show Overlay. Hidden means the window is gone, so Windows stops drawing it at all.

Tray menu (right-click the icon)
- Edit Layout, Hide Overlay, Move to Next Monitor, Paste Telemetry Passphrase, Controller Report, Open Folder,
  Read Me, Quit.

Sticks or pedals not showing
The app reads your controllers itself, the way OBS's browser does, so a layout bound in OBS finds the same devices,
axes and buttons. If one is missing:
- Tray > Controller Report opens a text file listing every controller the app sees, and what WebView2 sees. Send it
  with your feedback; it shows product names and USB ids only.
- Check that Windows sees it: Win+R, joy.cpl.
- HidHide users: add StayOnTarget-InGame.exe to HidHide's allowed apps.
- If Star Citizen or the RSI Launcher runs as administrator, run this app as administrator too.

Bindings from Star Citizen (optional)
Press Use My Star Citizen Bindings: in first setup, in the bar at the top of the editor if you already have a
layout, or in Profiles > + New From Template. The app reads which
stick or pedal flies each of the six flight jobs from the game's controls file, then Check Your Bindings shows the
result. It updates when you change them in the game. Turn it off in Settings > Star Citizen Bindings.

Your layout
The app keeps its own copy of your layouts (in %LOCALAPPDATA%\StayOnTarget\InGame). To use a layout you made in OBS:
in OBS's Interact window, Profiles > Download profile.js, and save profile.js in this folder, next to
StayOnTarget.html. It loads the next time the app starts.

Ship detection (optional)
Edit Layout > Settings > Star Citizen > Ship Detection > Pick Layouts: With Telemetry. In the game: Options >
Comms, FOIP, VR & Head Tracking > Game Telemetry: Yes. If the tray tooltip says the passphrase is needed, copy Game
Telemetry Passphrase on that page, then tray > Paste Telemetry Passphrase. If Stay On Target Link is already running,
the overlay uses it instead; nothing else changes.

What it reads
- Sticks, throttles and pedals: through Windows (Raw Input and XInput), as any game does. Nothing is injected into Star Citizen, no driver
  or hook is installed, and the game's memory is never read.
- Game files: only the telemetry passphrase (for Ship Detection) and, if you use them, your flight bindings
  (actionmaps.xml). They are read, never changed.
- Keys: only the keys your keycap widgets show (W, A, S, D ...), checked about 60 times a second while the overlay
  shows. Nothing is saved or sent anywhere.
- Ship and seat: from the game's telemetry on this PC (127.0.0.1). The app never connects to the internet.

Checks you can run
- Check-GSync.ps1: measures whether G-Sync keeps following the game with the overlay showing and hidden (needs
  Intel PresentMon), and asks for your monitor's own refresh counter.
- Check-Performance.ps1: CPU, memory and GPU of the app and its WebView2 processes while you fly.

Full guide, G-Sync note and feedback: https://github.com/Adobe-Wan/stay-on-target

Needs Windows 10 or 11 with Microsoft Edge WebView2 (built into Windows; WebView2Loader.dll is Microsoft's loader).
