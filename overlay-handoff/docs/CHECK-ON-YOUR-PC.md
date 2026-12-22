# Check on your PC

Tests can't prove these. Run them once with the unchanged sample, then again with your own page.

1. **Run the app with the game in Borderless.** Expect: a tray icon, and a hint at the top of the screen.
2. **Click where a widget is.** Expect: the click goes to the game.
3. **Press Ctrl+Alt+O.** Expect: the mouse appears, widgets get a gold outline, and the editor bar shows.
4. **Drag a widget, then press Done.** Expect: it stays there, and the game has the mouse and keyboard again.
5. **With the game in front, move every stick, throttle and pedal.** Expect: each one is listed and its bars move. If one is
   missing, use tray > Controller Report.
6. **Hold W, then let go, in the game.** Expect: the W key lights and clears.
7. **Press Ctrl+Alt+J twice.** Expect: the overlay goes, then comes back.
8. **Quit from the tray and start it again.** Expect: your widget is where you left it.
9. **Two monitors: tray > Move to Next Monitor.** Expect: it fills that screen, with sharp text.
10. **Run `checks/Check-GSync.ps1`.** Expect: PASS with the overlay showing and with it hidden. It needs Intel's free
    PresentMon and your monitor's own refresh counter.
11. **Run `checks/Check-Performance.ps1` while you play.** Expect: PASS. The limits are 0.3% CPU at rest, 2% while moving,
    200 MB of memory and 64 MB of video memory.
12. **Telemetry builds only: open Edit, turn on Star Citizen Ship, and take a pilot seat.** Expect: the ship's name.

If 1 passes and 10 fails, the overlay costs that PC its G-Sync. Note the graphics driver, the Windows build, and any other
overlay that was running (Tobii's is a known cause), then hide the overlay while you play.
