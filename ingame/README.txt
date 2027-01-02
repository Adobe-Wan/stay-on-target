Stay On Target In-Game
======================

START HERE
1. In Star Citizen: Graphics > Window Mode > Borderless. (An overlay can't show over exclusive Fullscreen.)
2. Unzip this whole folder somewhere it can stay and run StayOnTarget-InGame.exe.
   Windows warns about an unknown publisher? It isn't code-signed yet: More info > Run anyway.
3. Follow the four screens over your game: Start, Check Your Controls, Pick Your Ship, You're Set.
   Automatic (first choice): set the game's Game Telemetry option to Yes, press Use My Star Citizen Bindings, and the
   layout changes by itself to fit the ship you fly. To design it yourself, press Set Up by Hand.
4. Press Start Flying. CTRL+ALT+E opens the editor again. Until you press it, your mouse and keyboard go to the game.

About
See your own stick, throttle, pedal and key inputs over Star Citizen, on your own screen, without OBS. To show them to
viewers, get Stay On Target for OBS (StayOnTarget.zip) instead, or use both. This is the same StayOnTarget.html as the
OBS version, in one transparent window over the game. The game keeps your mouse, keyboard and focus.
The app's icon sits in the tray by the clock. A note at the top of the screen names the editor's keys each time it starts.
If Star Citizen or the RSI Launcher runs as administrator, run this app as administrator too, or Windows hides your
sticks from it while the game has focus.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
Cloud Imperium Games. Free, with no ads, accounts or paid features.

Hotkeys (they work while the game has focus)
- Ctrl+Alt+E   Edit Layout: the overlay takes the mouse and keyboard and the editor opens over the live game.
               Press again (or Done / E in the editor) to give the mouse back to the game.
- Ctrl+Alt+H   Hide / Show Overlay. Hidden means the window is gone, so Windows stops drawing it at all.

Only over the game (optional)
Edit Layout > Settings > Outside the Game > Hide Outside Star Citizen: the overlay hides when you switch to another
program, on any monitor, and comes back with the game. The editor always shows. It is on in a new setup, and off in a
layout you already had. Turn it off if you fly another game.

Tray menu (right-click the icon)
- Edit Layout, Hide Overlay, Move to Next Monitor, Controller Report, Open Folder, Read Me, Quit.

Sticks or pedals not showing
The app reads your controllers itself, the way OBS's browser does, so a layout bound in OBS finds the same devices,
axes and buttons. If one is missing:
- Tray > Controller Report opens a text file listing every controller the app sees, and what WebView2 sees. Send it
  with your feedback; it shows product names and USB ids only.
- Check that Windows sees it: Win+R, joy.cpl.
- HidHide users: add StayOnTarget-InGame.exe to HidHide's allowed apps.

Bindings from Star Citizen (optional)
Press Use My Star Citizen Bindings: in first setup, in the bar at the top of the editor if you already have a
layout, or in Profiles > + New From Template. The app reads which
stick, pedal, hat, buttons or keys fly each of the six flight jobs, each axis's saturation and each move's curve, from the game's controls file, then Check Your Controls shows the
result. It updates when you change them in the game. It also reads
your Field of View from the game's options file, to place your ship layouts around your cockpit. Turn them off in Settings >
Star Citizen Bindings and Settings > Field of View.

Your layout
The app keeps its own copy of your layouts (in %LOCALAPPDATA%\StayOnTarget\InGame). To use a layout you made in OBS:
in OBS's Interact window, Profiles > Download .json (or Download profile.js for every profile) and save the file. Here,
open the editor, then Profiles > Import a Profile, and pick it.

Ship detection (optional)
Edit Layout > Settings > Star Citizen > Ship Detection > Pick Layouts: With Telemetry. In the game: Options >
Comms, FOIP, VR & Head Tracking > Game Telemetry: Yes. If the tray tooltip says to check
Game Telemetry and it is already Yes, regenerate the passphrase on that page. If Stay On Target Link is already running,
the overlay uses it instead; nothing else changes.

What it reads
- Sticks, throttles and pedals: through Windows (Raw Input and XInput), as any game does. Nothing is injected into Star Citizen, no driver
  or hook is installed, and the game's memory is never read.
- Game files: only the telemetry passphrase (for Ship Detection) and, if you use them, your flight bindings
  (actionmaps.xml), your Field of View and, with Stay on the Dash on, four head tracking settings (attributes.xml).
  They are read, never changed. Your clipboard and the passwords saved in Windows are never read.
- Keys: only the keys your widgets show (W, A, S, D ...), checked about 60 times a second while the overlay
  shows and Star Citizen is the window in front. Ctrl+Alt+E and Ctrl+Alt+H are checked at any time. If your overlay in OBS uses Ship Detection too, also the keys its widgets show and its three hotkeys,
  sent only to that overlay on this PC. Nothing is saved or sent anywhere else.
- Pause menu: with Ship Detection on, your Esc key and whether the mouse pointer shows, only while Star Citizen is the
  window in front, so the overlay can hide while the menu is open.
- Windows: whether Star Citizen is the window in front, by its program's name (StarCitizen.exe).
- Mouse: how far it moves, only while a Pitch / Yaw widget is showing (here, or in your overlay in OBS) and Star Citizen is in
  front, and your keys for Interact, free look and mouse mode. Never where the pointer is.
- Head tracking: only with Stay on the Dash on (Settings > Experimental Features, it starts off), which way your head
  points, from Beam Eye Tracker or OpenTrack on this PC, and your key or button for head tracking on and off in the game.
  To say what is missing, also which of four tracker programs is open (Beam, Tobii Game Hub, OpenTrack or TrackIR), and four
  head tracking settings from the game's options file (attributes.xml): whether it is on, its Source, and whether the seat's
  roll and position offset are on. If your overlay in OBS has Stay on the Dash on, it gets the same. Never sent off this PC.
- Screen, with Hide Behind the mobiGlas on (Settings > Experimental Features, it starts off): the bottom of the screen Star
  Citizen is on, to see if your mobiGlas is open. Only after you press what you have set in the game for mobiGlas, Map or
  CommLink App (read from actionmaps.xml), four times a second, for 8 seconds and while it is open. Never saved or sent.
- Screen, when you press Set Timing for Me (under Stay on the Dash): small pictures of the screen the overlay is on,
  for up to 20 seconds and only while Star Citizen is in front, to see how far the view is behind your head. Never saved or sent.
- Ship, seat and whether the ship is landed or boosting, with Quantum Travel on, your calibration, the time to arrival
  and the kind of place ahead (never its name), with Speed Wall on, your speed, Gs, master mode and
  whether you fly coupled, and with Status Overlays on, your
  ship's hull, shield, hit warning light and master mode and whether you are scanning, mining or salvaging: from the game's telemetry on this PC (127.0.0.1). The app goes on
  the internet only for updates, and only if you say so: with Update Notices on (it starts off), it asks GitHub for the
  newest release each time it starts, and downloads it when you press Update and Restart. Check for Updates does the same
  when you run it. GitHub sees your IP address; nothing about you or your layouts is sent.
  Microsoft's WebView2, the part of Windows that draws the page, can send Microsoft diagnostic data.

Checks you can run
(In the docs folder.)
- Check-GSync.ps1: measures whether G-Sync keeps following the game with the overlay showing and hidden (needs
  Intel PresentMon), and asks for your monitor's own refresh counter.
- Check-Performance.ps1: CPU, memory and GPU of the app and its WebView2 processes while you fly.

Update: turn on Update Notices (Settings > Updates) and press Update Available in the editor, or double-click Check
for Updates in this folder. Your layouts stay.
Guide with pictures: Guide.html in the docs folder. It needs no internet. The licenses are in docs\licenses.
Newest version and feedback: https://github.com/Adobe-Wan/stay-on-target

Needs Windows 10 or 11 with Microsoft Edge WebView2 (built into Windows; WebView2Loader.dll is Microsoft's loader).
