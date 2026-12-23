<p align="center"><img src="docs/brand/readme-header-1280x320.png" width="640" alt="Stay On Target"></p>

# Stay On Target

**Flight input overlays and a coach for your habits.**

Stay On Target shows your sticks, throttle, pedals, keys and mouse live over Star Citizen, so you, your viewers or a coach can see what your hands and feet are doing. It comes in two versions with the same editor and the same layouts. **Pick by who should see the overlay:**

| | **Stay On Target for OBS** | **Stay On Target In-Game** |
|---|---|---|
| **Pick it if** | You stream or record, and want **your viewers** to see your inputs | You want to see your own inputs **on your own screen** while you fly |
| **What it is** | One HTML file you add to OBS as a Browser source | A small Windows app that draws the overlay on top of the game. No OBS needed |
| **Who sees it** | Your stream and your OBS recordings. You don't see it over the game | You. Recordings of only the game's picture will likely leave it out |
| **G-Sync / FreeSync** | Can't affect it | Can turn it off on some PCs: [please read](#g-sync-freesync-and-other-overlays-please-read) |
| **Download** | [StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip) | [StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-InGame.zip) |

Want both? Use both. A layout made in one [works in the other](#install-stay-on-target-in-game).

Free and open source (MIT). No account, no ads, no telemetry about you, and nothing is sent over the internet.

![The Aegis Gladius ship layout (Instrument Panel look) over the Gladius cockpit: two sticks with Roll and Throttle in one plate between them](docs/overlay.jpg)

## Contents

- [Download](#download)
- [Stay On Target for OBS](#stay-on-target-for-obs): [features](#features-in-obs), [set up in OBS](#set-up-in-obs), [updating](#updating)
- [Stay On Target In-Game](#stay-on-target-in-game): [features](#features-in-game), [install](#install-stay-on-target-in-game), [hotkeys](#hotkeys-and-tray-menu), [known limits](#known-limits-in-game)
- [G-Sync, FreeSync and other overlays (please read)](#g-sync-freesync-and-other-overlays-please-read)
- [Ship Detection with Star Citizen telemetry](#ship-detection-with-star-citizen-telemetry)
- [Feedback and help](#feedback-and-help)
- [Full guide](#full-guide): positioning, capture, profiles, themes, keys, troubleshooting
- [Privacy, license and credits](#privacy)

## Download

Every file is on the **[latest release page](https://github.com/Adobe-Wan/stay-on-target/releases/latest)**. Most people need **one** file:

| File | Get it if | What it is |
|---|---|---|
| **[StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip)** (Lite, about 3 MB) | **You stream or record with OBS.** Start here | **Stay On Target for OBS.** The overlay file, this guide with its pictures, and 16:9 and 21:9 sample cockpits |
| [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-Full.zip) (about 18 MB) | You use OBS and want to arrange layouts **without the game running** | The same overlay, plus a cockpit picture of the ships in Ship Layouts to place widgets against. Get this **instead of** Lite, not as well |
| **[StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-InGame.zip)** (about 2 MB) | **You want the overlay on your own screen** while you fly | **Stay On Target In-Game.** A Windows app; no OBS needed. Everything Link does is built in. Read the [G-Sync note](#g-sync-freesync-and-other-overlays-please-read) first |
| [StayOnTarget-Link.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-Link.zip) (about 1 MB) | You use the **OBS version** and want it to know your ship, your game bindings or your keys | **Stay On Target Link.** An optional helper for the OBS version, not an overlay: on its own it shows nothing |
| SHA256SUMS.txt | You want to check a download | Checksums for every zip |

**What Link adds to the OBS version:** [Ship Detection](#ship-detection-with-star-citizen-telemetry) (your layout changes with your ship), [Use My Star Citizen Bindings](#bindings-from-star-citizen) (no binding by hand) and [keycaps that light up while you fly](#keyboard-keys-wasd-overlays). Sticks, throttles and pedals work in OBS without it.

**Requirements:** Windows 10 or 11, and any joystick, throttle, pedals, button box or gamepad that Windows sees as a game controller. The OBS version needs OBS Studio 28 or later. The In-Game version needs Microsoft Edge WebView2, which comes with Windows 10 and 11.

**Windows may warn about the download.** The apps aren't code-signed yet, so Windows SmartScreen can say they're from an unknown publisher. Choose **More info → Run anyway**. To check a file is the one we published, compare it with `SHA256SUMS.txt`: in PowerShell, `Get-FileHash .\StayOnTarget-InGame.zip`.

---

# Stay On Target for OBS

## Features in OBS

- **Every input you fly with.** Joysticks (one, or two for HOSAS), throttles, pedals with toe brakes, keyboard keys, mouse movement and buttons, gamepads and button boxes. Two identical sticks are told apart.
- **Setup that asks, never guesses.** First setup asks what you fly with, then names each flight action (pitch, yaw, roll, strafe left / right, strafe up / down, throttle) and lets you show which control does it. Each move shows what it found and waits for **Use This** or **Try Again**. Nothing assumes what your pedals or second stick do.
- **72 Ship Layouts.** Pick your ship and your widgets move around that cockpit's MFDs and radar, in its maker's colors. Three looks for each ship: **Instrument Panel** (default), **Projection** and **Minimalist**. With Ship Detection on, ships that don't have a layout yet get a safe one along the bottom of the screen.
- **Ship Detection (optional).** With [Stay On Target Link](#ship-detection-with-star-citizen-telemetry), Star Citizen's own telemetry tells the overlay which ship you're in. Your layout for that ship loads by itself, and the overlay hides on foot, in menus and in turrets.
- **Capture Cockpit.** Put a picture of your real cockpit behind the editor (from OBS, from the game window, or a pasted screenshot) and place widgets around your HUD. It never shows on stream.
- **A real editor.** Drag, snap, align and distribute, groups, Layers, right-click menus, Undo / Redo, Keep-Clear Zones for your MFDs and radar.
- **Make it look like your ship.** Manufacturer color themes, a floating Theme window, borders, Tilt and Light, Projector effects (all effects start off).
- **Review.** A heatmap of where your sticks spent the flight, to spot habits.
- **Profiles.** One per ship or setup. Back up to `profile.js`, share a layout as `.json`.
- **Sharp at any size.** Laid out at 1920 × 1080 and scaled to 1440p, 4K and ultrawide.
- **Light on your PC.** Draws only when an input changes, with a 30 FPS option.

## Set up in OBS

About five minutes the first time.

**1. Download and unzip.** Download [StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip), right-click it and choose **Extract All…**. Put the folder somewhere it can stay, such as `Documents\Stay On Target`. Keep everything in the folder together.

**2. Add a Browser source.** In OBS, under **Sources**, press **+**, choose **Browser**, name it *Stay On Target* and press **OK**. In its properties:

<p align="center"><img src="docs/setup/obs-browser-source.png" width="560" alt="Browser source properties: Local file ticked, StayOnTarget.html picked, Width 1920, Height 1080, Use custom frame rate ticked, FPS 60, Shutdown source when not visible unticked"></p>

| Field | Set it to |
|---|---|
| **Local file** | Ticked, then **Browse** to `StayOnTarget.html` in your folder |
| **Width / Height** | Your canvas size (**Settings → Video → Base (Canvas) Resolution**), usually 1920 × 1080 |
| **Use custom frame rate** | Ticked, **60** |
| **Shutdown source when not visible**, **Refresh browser when scene becomes active** | Both unticked, so your layout and live inputs stay loaded |

The picture is a diagram of the fields, not a screenshot of OBS: OBS looks a little different on each version and theme.

**3. Open the editor.** Right-click the source and choose **Interact**. Fly Star Citizen? [Use My Star Citizen Bindings](#bindings-from-star-citizen) fills in your flight controls for you (it needs Stay On Target Link running), and you can skip to checking them. To bind by hand, the welcome asks what kind of game you fly (**Space Sim**), then which inputs you use. Pick each one, for example two joysticks for HOSAS, and press **Set Up These Inputs**.

<p align="center"><img src="docs/setup/setup-1-welcome.jpg" width="720" alt="Welcome to Stay On Target, Step 1 of 2: Use My Star Citizen Bindings first, then Select the flight inputs that you use, with 2 Joysticks picked"></p>

**4. Bind your inputs.** Start with your hands off the controls. Each step names a flight action and a direction, for example *Strafe toward the target on the right of the box*. Make that move with whatever control you fly it with. The dialog then shows the device and axis it found, with a live meter. Press **Use This**, or **Try Again**. If nothing happens, wiggle the device once: the browser only lists a controller after it moves.

<p align="center"><img src="docs/setup/setup-2-check-control.jpg" width="720" alt="Is This the Right Control? The dialog shows Move: Strafe right, Device: VPC Alpha Prime R #1 of 2 (slot 1), Control: Axis 1 (X), a live meter at +82%, and Try Again and Use This"></p>

**Check Your Bindings** ends Step 1: every widget, what it listens to and its live value. Move each control once, **Rebind** any row that's wrong, then press **Next**.

<p align="center"><img src="docs/setup/setup-3-check-bindings.jpg" width="720" alt="Step 1 of 2, Check Your Bindings: Strafe, Throttle, Roll and Pitch / Yaw, each with its device, axis, live value and a Rebind button, and Next"></p>

**5. Choose how it looks.** Step 2 offers three ways to lay out your widgets. You can change your mind any time.

<p align="center"><img src="docs/setup/setup-4-look-and-feel.jpg" width="720" alt="Step 2 of 2, How Should Your Overlay Look? Automatic: Let Telemetry Pick My Ship. Manual: Choose My Ship. Manual: Arrange My Own."></p>

- **Let Telemetry Pick My Ship** (automatic): needs [Stay On Target Link](#ship-detection-with-star-citizen-telemetry). A checklist walks you through it.
- **Choose My Ship** (manual): pick the maker and ship yourself, then its look. Your bound widgets move into its layout, still bound.
- **Arrange My Own** (manual): your widgets stay where setup put them, for you to drag into place.

<p align="center"><img src="docs/setup/setup-5-ships.jpg" width="720" alt="Which Ship Do You Fly? 72 ships grouped by maker, each with a cockpit thumbnail in its maker's frame, a Find a ship or maker box, and Cancel and Next"></p>

After you pick a ship, **Choose a Look** shows each look on that cockpit as you pick it: **Instrument Panel** (recommended), **Projection** or **Minimalist**. Press **Place Layout** (or **E**).

<p align="center"><img src="docs/setup/setup-6-ship-look.jpg" width="720" alt="Choose a Look for the Gladius: Instrument Panel (Recommended), Projection and Minimalist, with the Gladius layout previewed on its cockpit, and Cancel, Back and Place Layout"></p>

**6. Place and tweak.** Drag widgets anywhere. Click one to change it in the side panel (**Layout**, **Style**, **Input**). The cockpit picture behind the editor is only there to place against: it never shows on stream. An orange **!** on a widget means it isn't bound yet, or its device hasn't moved since the page opened; it never shows on stream either.

<p align="center"><img src="docs/setup/setup-7-editor.jpg" width="720" alt="The editor with the Aegis Gladius layout: Display Style and Layers on the left with the Gladius group, the cockpit behind the widgets, and the profile's home panel with Make It Yours on the right"></p>

**7. Go live and back up.** Switch **Edit Mode** off (or press **E**) and close the Interact window. Then open **Profile → Download profile.js** and save it next to `StayOnTarget.html`, so your setup survives if OBS clears its cache. Inside OBS the Download button shows the file's text instead: press **Copy**, paste it into Notepad and save it as `profile.js` with **Save as type: All files**.

To place widgets against your own view, set up [Capture your cockpit](#capture-your-cockpit) next. Every step in more detail is in [Set up in OBS, step by step](#set-up-in-obs-step-by-step).

## Updating

1. In the version you have, open **Profiles** and press **Download profile.js**. That's your backup.
2. Download the new zip and replace `StayOnTarget.html` in your folder (same folder, same name).
3. In OBS, open the Browser source's properties and press **Refresh cache of current page**.
4. Open **Interact**. The welcome and **Help** show the version and a build id (for example `2.1.0 · build 4f2c1a`). If the build id hasn't changed, OBS is still showing the old file: restart OBS.
5. The first time a new build opens, it asks whether to **Keep My Layout** or **Start Fresh**. Your old profiles stay in **Profiles** either way.

Your profiles live in OBS's browser storage, not in the HTML file, so refreshing the cache never resets them. To start from nothing, use **Settings → Reset All** (after backing up).

**Coming from JOI (Joystick Overlay Inputs) or a 2.0 beta?** Put `StayOnTarget.html` in your folder next to your `profile.js` and point the Browser source at it. Your layouts and settings carry over, and an older `profile.js` still loads.

---

# Stay On Target In-Game

Stay On Target In-Game puts the same overlay on **your own screen**, over Star Citizen, without OBS. Use it to watch your own inputs while you practice, or while a coach watches your screen share.

## Features in-game

- **The same app as the OBS version.** Same editor, same widgets, Ship Layouts, themes and Review. It runs the same `StayOnTarget.html`.
- **Stays out of your way.** One see-through window over the game. Clicks go through to the game, and the window never takes focus while you fly.
- **Edit over the live game.** **Ctrl+Alt+E** opens the editor right on top of your cockpit, so you place widgets against exactly what you see. Press it again to hand the mouse and keyboard back to the game.
- **Hide it in one key.** **Ctrl+Alt+H** removes the window completely, and Windows stops drawing it.
- **Ship Detection built in.** Your layout changes with your ship, and the overlay hides on foot. No separate Link app needed.
- **Crisp at any resolution.** Widgets snap to your screen's pixels at 1080p, 1440p, 4K, 3440 × 1440 and 5120 × 1440. On ultrawide, ship layouts are placed on the cockpit area instead of stretching (see [known limits](#known-limits-in-game)).
- **Light.** Capped at 60 FPS, and it redraws only when an input changes.

## Install Stay On Target In-Game

1. **Set Star Citizen to Borderless.** In the game: **Graphics → Window Mode → Borderless**. No overlay can show over exclusive Fullscreen.
2. **Download and unzip.** Download [StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-InGame.zip), right-click it, choose **Extract All…**, and put the folder somewhere it can stay.
3. **Run `StayOnTarget-InGame.exe`.** If Windows SmartScreen warns about an unknown publisher, choose **More info → Run anyway**. Its icon appears in the tray by the clock (click **^** if it's hidden).
4. **First setup.** The first time, the editor opens for the same two-step setup as the OBS version: pick your inputs, bind them, then choose how it looks. See steps 3 to 6 of [Set up in OBS](#set-up-in-obs).
5. **Fly.** Press **Ctrl+Alt+E** (or **Done**) to leave the editor and give the game its mouse back.

**The overlay is click-through, so press Ctrl+Alt+E to begin.** Your mouse and keyboard go to whatever is behind the overlay, so you can't click it until you press **Ctrl+Alt+E**. A note at the top of the screen says so each time the app starts.

**A stick or pedal doesn't show?** Right-click the tray icon → **Controller Report**. It opens a text file listing every controller the app sees (it reads them itself, numbered the same way as in OBS) and what WebView2 sees. Include it in your feedback; it shows product names and USB ids only. HidHide users: add `StayOnTarget-InGame.exe` to HidHide's allowed apps.

**If Star Citizen or the RSI Launcher runs as administrator,** run Stay On Target In-Game as administrator too. Otherwise Windows hides your sticks from it while the game has focus.

**Already built a layout in OBS?** In OBS's Interact window, open **Profiles → Download profile.js** and save it in the Stay On Target In-Game folder, next to `StayOnTarget.html`. It loads the next time the app starts. The app keeps its own copy of your layouts in `%LOCALAPPDATA%\StayOnTarget\InGame`.

## Hotkeys and tray menu

| Keys | What it does |
|---|---|
| **Ctrl+Alt+E** | Edit Layout: the overlay takes the mouse and keyboard and the editor opens over the game. Press again, or **Done**, to hand them back |
| **Ctrl+Alt+H** | Hide or show the overlay |

Both work while the game has focus. Right-click the tray icon for **Edit Layout**, **Hide Overlay**, **Move to Next Monitor**, **Paste Telemetry Passphrase**, **Controller Report**, **Open Folder**, **Read Me** and **Quit**.

## Known limits in-game

- **Mouse movement widgets don't move in-game yet.** Mouse buttons do. Use the OBS version to show mouse movement.
- **Keep-Clear Zones stretch on ultrawide** rather than staying on the cockpit. Check them after changing aspect ratio.
- **Recordings and screen shares (not tested yet).** The overlay is its own window over the game. Tools that record only the game's picture, such as NVIDIA ShadowPlay or a Discord stream of the Star Citizen window, will likely leave it out. Sharing your whole screen should include it. To stream the overlay, use Stay On Target for OBS.
- **One monitor at a time.** Use **Move to Next Monitor** in the tray to pick which.
- **Ultrawide ship layouts (not tested in the game yet).** On a 21:9 or 32:9 screen, ship layouts are placed on the centered 16:9 area, where Star Citizen should keep the cockpit. If your cockpit sits elsewhere, drag the ship's group into place.

---

## G-Sync, FreeSync and other overlays (please read)

Any window that stays on top of a game, from any app, can make Windows switch off variable refresh (G-Sync or FreeSync) for that game on some PCs. You'd see it as tearing or stutter, or your monitor's refresh counter sitting at its maximum instead of following your frame rate.

- **Stay On Target for OBS can't cause this:** it lives inside OBS, not on top of the game.
- **Stay On Target In-Game is an on-top window.** On our test PC, test windows built the same way kept G-Sync working (Windows 11, a recent NVIDIA driver, Windows' *Optimizations for windowed games* on). Earlier tests on the same PC lost G-Sync with any on-top window, including Windows' own Game Bar widgets. Between those tests the NVIDIA driver and Windows were updated, and the Tobii eye-tracking app was no longer running; we don't know which of those made the difference. Your PC may differ.
- **How to check:** turn on your monitor's own refresh-rate counter (in its on-screen menu) and fly with the overlay showing, then hidden (**Ctrl+Alt+H**). If the number follows your frame rate both times, you're fine. If it's pinned at the maximum only while the overlay shows, keep it hidden while you fly, or use the OBS version. `Check-GSync.ps1` in the In-Game folder measures it for you (it needs Intel PresentMon).
- **Tobii users, a public service announcement:** the Tobii eye-tracking software keeps its own tiny always-on-top window. On our test PC that window alone switched G-Sync off, with or without Stay On Target. If you use Tobii and see tearing, quit the Tobii app and check again.

Hiding the overlay (**Ctrl+Alt+H**) removes its window completely, so variable refresh comes back straight away.

## Ship Detection with Star Citizen telemetry

Ship Detection is **optional and off until you turn it on.** It uses Star Citizen's official Game Telemetry, on your own PC, to tell Stay On Target which ship and seat you're in. Your layout for that ship loads by itself, and the overlay hides on foot, in menus and in gunner or crew seats.

**What it shares:** the ship's name, maker and type, and your seat. In OBS, also the up and down of the keys your keycap widgets show, so they light up while you fly (**Show Keys While You Fly** in the same settings turns that off). Only between the game and Stay On Target on the same PC (`127.0.0.1`). Nothing goes on the internet, and nothing is ever pressed in the game.

**Set it up (once):**

1. **In Star Citizen:** **Options → Comms, FOIP, VR & Head Tracking → Game Telemetry: Yes** (and, if your game shows *Local Services Access*, **Local Only**).
2. **Start the reader.**
   - **In-Game version:** nothing to start, it's built in.
   - **OBS version:** download [StayOnTarget-Link.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-Link.zip), unzip it, and run `StayOnTarget-Link.exe`. It has no window, only a tray icon. To have it start with Windows, right-click the tray icon and tick **Start With Windows**.
3. **Turn it on in Stay On Target:** in the editor, **Settings → Star Citizen → Ship Detection → Pick Layouts: With Telemetry**. During first setup, the **Let Telemetry Pick My Ship** tile does the same and shows a checklist that ticks itself as each part connects.

   <p align="center"><img src="docs/settings-ship-detection.png" width="300" alt="Settings with Ship Detection open at the top, under Star Citizen: Pick Layouts, Manually or With Telemetry, and what is shared"></p>

4. **Passphrase (usually automatic).** Link reads the telemetry passphrase the game saves. If the tray says it needs one, copy **Game Telemetry Passphrase** from the same game options page, then right-click the tray icon → **Paste Passphrase** (In-Game: **Paste Telemetry Passphrase**). It's kept in Windows Credential Manager, for your user only.

**Modes:** **Auto** switches layouts and hides the overlay when you're not piloting. **Custom** lets you pick what happens in each situation. **Controls** in the same settings give one key or button each to **Show Anyway** (Insert by default), **Load Offered Layout** and **Pause Ship Detection**. Edit Mode never switches or hides under you: it shows a note and offers the ship instead.

Telemetry has no head-tracking or camera data, so with head tracking on, the cockpit moves and ship layouts stay put. That's why **Instrument Panel** is the default look.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. The Star Citizen SDK parts are used under RSI's developer terms, included in each zip.

## Bindings from Star Citizen

Fly Star Citizen? Stay On Target can take your flight controls from the game, so you don't have to show it each one. It is **optional and off until you press the button.**

1. **OBS version:** download and run [Stay On Target Link](#download) (`StayOnTarget-Link.zip`, separate from the overlay). **In-Game version:** nothing to start, it's built in.
2. On the welcome, press **Use My Star Citizen Bindings**, the first button. Already set up? The editor offers the same button in a bar at the top until you use it or press **Not Now**. After that, **Profiles → + New From Template** has it. Your other profiles stay as they are.
3. **Check Your Bindings** opens filled in. Move each control once and **Rebind** any row that's wrong.

- **What it reads:** pitch, yaw, roll, strafe left/right, strafe up/down and throttle: which device, which axis, and whether you inverted it. They come from the game's own `actionmaps.xml` on your PC. The file is never changed and nothing leaves your PC.
- **Changes in the game follow.** Rebind a flight control in Star Citizen and the widget follows. A widget you bound yourself is never changed.
- **Still asked by hand:** a job on a hat, a button or a second slider, and which stick is which when you fly two of the same model (one question).
- **Turn it off:** **Settings → Star Citizen Bindings → Follow Changes in the Game**.

## Feedback and help

- **Something broke, confused you, or could be better?** In the app, open **Help → Send Feedback**. It opens a form on the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues/new?template=beta-feedback.yml) with your version filled in. In OBS, it gives you the link to paste into your browser.
- **Quick questions and screenshots:** [Discord](https://discord.gg/TSrKTfAav).
- **Security problem?** Please report it privately, as [SECURITY.md](SECURITY.md) describes.

Please include your version and build (top of **Help**), whether you use OBS or In-Game, and what you fly with. To share a layout, attach the `.json` from **Profiles → Download .json**. Never attach `profile.js`.

---

# Full guide

Everything below covers the editor in detail. It applies to both versions; where something works only in OBS, it says so.

## Set up in OBS, step by step
1. [Download](#download) and extract the zip. The folder holds `StayOnTarget.html`, the `Background Images for Edit Mode` sample screenshots, this README with its images and the license. Keep them together.
2. In OBS, add a **Browser** source, check **Local file** and pick `StayOnTarget.html`.
   - **Width / Height:** use your OBS canvas size (Settings → Video → Base Canvas, usually **1920 × 1080**). The overlay then maps 1:1 to your screen, and you position widgets by dragging them in step 4 rather than by moving the source.
   - **FPS:** check **Use custom frame rate** and set **60**.
3. Right-click the source and choose **Interact**. The first time, Stay On Target opens in edit mode with **Welcome to Stay On Target**, which asks what kind of game you are showing and then **Select the flight inputs that you use** (Later, press **E** or click **Open Editor** to return. You land on your profile's home panel, not on the welcome. **Help** in the top bar lists the shortcuts and has **New From Template**, which opens the same choices as a new profile, and **Take the Tour**.)
4. Pick every input you fly with: **Joystick** (one or two; two make a HOSAS), **Throttle**, **Pedals**, **Keyboard**, **Mouse**, **Controller**. The line under the tiles says what that adds, for example "HOSAS + Pedals: adds Strafe, Throttle, Roll, Pedals and Pitch / Yaw". Then press **Set Up These Inputs**. Pedals are one input among the six; nothing assumes you have them or what they do. The widgets appear along the bottom middle of the screen, where most streamers keep their inputs, named for what they fly (**Pitch / Yaw**, **Strafe**, **Roll**), and **Bind Inputs** opens:
   1. **Make the move** each step asks for, with whatever control you fly it with. A step names the game action and the move, for example **Strafe toward the target on the right of the box**, then **Strafe toward the target at the top of the box**, and the widget shows the target to move toward. Stay On Target detects the axis and which way it runs, so nothing ends up inverted. Start with your hands off the controls. The browser only lists a controller once it has moved, so wiggle it if nothing happens.
   2. **Is This the Right Control?** Nothing is bound on a guess. After each move the dialog shows what it found (the device, with #1 or #2 when you have identical sticks, the axis as Windows names it, and a live meter of what the widget will read) and waits for **Use This**. **Try Again** listens for that move again, **Previous Step** redoes the one before, **Start Over** redoes the whole widget. If another widget already uses that control, it says which, and offers **Try Again** first. If the control jumps back and forth on its own, it says so.
   3. **Pedals** first ask what they do in your game (Yaw, Roll, Strafe Left / Right, Forward / Back or something else), so the move is asked in your words and the widget is labeled for it.
   4. A stick widget's two moves can be on two devices (pitch on the stick, yaw on the pedals): choose **It's on Another Device** and it becomes two widgets, one per device.
   5. **Skip for Now** leaves a widget for later; **I Don't Use This** takes a job you don't fly with a control off the layout (Ctrl+Z brings it back). **Bind Inputs** on the home panel (or in **Profiles**) finishes the rest.
   6. **Check Your Bindings** ends Step 1: every widget, what it listens to, and its live value. Move each control once and **Rebind** any row that looks wrong; a control two widgets share is marked. On a first setup, **Next** opens Step 2, **How Should Your Overlay Look?**: **Let Telemetry Pick My Ship**, **Choose My Ship** or **Arrange My Own** (see [Set up in OBS](#set-up-in-obs), step 5).

   Prefer to build it yourself? **Add Devices One by One** opens the same wizard for a single Stick, Pedals, Button/Key, Throttle, Single Axis or Label, and asks you to **Name It**. **+ Add** in the top bar (or **A**) adds more at any time.
5. Drag the widgets where you want them (see *Positioning* below). **Capture Cockpit** in the top bar puts a picture of your game behind the editor, so you can place widgets around this ship's radar and MFDs instead of on top of them; it never shows on stream (see *Capture your cockpit* below). The arrow beside it has the sample cockpits and your own screenshots. Click a widget to change it: the side panel has three tabs, **Layout** (position, size and what it shows), **Style** (colors, effects, borders, and tilt and light) and **Input** (its device and binding). **Theme** in the top bar opens a small window you can drag anywhere, to recolor every widget or only the selected ones. The first time, a seven-step tour points at each of these; **Help → Take the Tour** replays it.
6. Switch **Edit Mode** off in the top bar (or press **E**). The reference screenshot disappears with the editor. The first time, a tip reminds you of step 7.
7. **Profile → Download profile.js**, and save it in the same folder as `StayOnTarget.html`. This keeps the setup safe if OBS clears its cache. OBS's own browser can't download files, so when you edit inside OBS (**Interact**) the Download buttons show the file's text instead: select **Copy**, paste it into Notepad, and save it with **Save as type** set to **All files** under the name the dialog gives.

**Why a new copy opens your old layout.** OBS keeps one browser storage for every local page, so every copy of Stay On Target you add to OBS, in any folder, opens the same profiles. That's how an upgrade keeps your setup. The first time a new version's editor opens over a saved layout, it says so once: **Keep My Layout**, or **Start Fresh** for a new profile. Nothing is deleted; the old profiles stay in **Profiles**.

Opened in a normal browser instead of OBS, the welcome says so and reminds you to add the file to OBS when the layout is ready.

## Opening it in a normal browser
Outside OBS the page shows a dark preview background with a note that it's transparent in OBS. In OBS it stays fully transparent. If another streaming app shows the dark background, add `?transparent` to the end of the file URL. Add `?edit` to open straight into the editor.

## 4K and other resolutions
Layouts are designed on a 1920×1080 canvas and **fit to the screen size** automatically, so a layout made at 1080p looks the same at 1440p or 4K, and the whole layout always fits in a shorter browser window or on an ultrawide. The editor's text scales up too. If a widget ever ends up outside the window, the editor home panel offers **Bring Into View**. Both can be changed in **Settings**: *Fit overlay to screen size* under **Size**, *Editor text size* under **Display**.

**Moving a layout between screens.** Each profile remembers the screen shape it was arranged on. Open it on a different shape (a 4K browser tab with toolbars, a 1080p OBS source, an ultrawide) and each group of widgets keeps its place: things along the bottom middle stay at the bottom middle, and a widget near an edge or corner keeps its distance from it. Nothing is overwritten until you edit, so going back to the original screen puts everything back where it was. Profiles from v1.1 and earlier record their screen the next time you change something or download profile.js.

## Positioning
- **Keep-Clear Zones.** In the menu beside **Capture Cockpit**, choose **Draw Keep-Clear Zones** and drag a box over each MFD, the radar and any HUD you want to stay readable. To change a box later, choose **Edit Keep-Clear Zones**: drag a corner or edge handle to reshape it, drag its middle to move it, or press × to remove it. From then on a widget that covers a box gets a white dashed outline while the box turns solid amber, and the home panel counts them. Zones are sized as a share of the screen, so they follow a different resolution; check them again after changing aspect ratio or field of view. They are saved with the profile, travel in its exported file, and each profile has its own (a new profile starts with none), so you can keep one per ship. They only show in the editor, never on stream; **Show Keep-Clear Zones** in the same menu hides them there too.
- **Make It Yours.** The home panel lists what Stay On Target can do (bind inputs, capture your cockpit, keep your MFDs clear, choose a theme, review a flight, back it up) and ticks each off as you try it. Click a line and the control for it lights up, so you learn where it lives. The list leaves once everything is done.
- **Reference screenshot.** The editor shows a Star Citizen screenshot behind your widgets so you can place them around the HUD. It only shows in the editor, never on stream. Change it any time from the top bar: **Capture Cockpit** (below), or the arrow beside it for a sample, **Load My Own Screenshot** or **No Background**. The home panel shows which one is behind the editor. A sample in another shape than your screen shows letterboxed, so the 21:9 sample really looks 21:9.
- **Center lines** (blue) mark the middle of the screen. While dragging, **smart guides** (pink) snap a widget's **input area** (the stick's grid, the bar or the dial, without its name and values) to the screen center and to other widgets' input areas, so grids line up with grids whatever the labels do; the whole box snaps to the screen edges and safe margin. **Align** and auto **Distribute** go by the input area too, and grid snap puts the input area's corner on the grid. When nothing is close, it snaps to the **grid**. Hold **Ctrl** or **Shift** while dragging to move freely, with no snapping (Alt works too); a hint at the bottom of the screen says so while you drag. **Arrow keys** nudge the selection 1 px, **Shift + Arrow** 10 px.
- **Select several:** drag a box on empty space, or Shift+click widgets. Ctrl+A selects all. Drag any selected widget to move them together.
- **Group:** with several selected, press Ctrl+G (or the Group button in the panel) and they stay together after that: dragging or nudging any member moves the whole group, and a click on one selects the group. A second click on a member picks just that one. Ctrl+Shift+G or Ungroup lets them move on their own again. In **Layers** a group is one row with its members indented under it.
- **Layers.** The panel on the left lists every widget by its Label, with whatever is in front at the top. Click a row to select that widget (Shift+click for a run of rows, Ctrl+click to add one), and hover a row to see its widget outlined. Drag a row up or down to put a widget in front of or behind another; Ctrl+] and Ctrl+[ send the selection all the way to the front or back. Double-click a row, or press F2, to rename it: that changes the widget's Label. The dot on a row is green when the widget is bound, amber when it is not bound yet and red when its device is not connected.
- **Right-click** a widget or a Layers row for quick options: Rebind, Rename, Duplicate, Group or Ungroup, Select Just This Widget, Bring to Front, Send to Back and Remove. Each one is also a button or a key, so nothing lives only in this menu. Shift+F10 opens it from the keyboard.
- **The frame is the input.** The outline you see on hover and on a selected widget, and the resize handles, wrap the input area (the grid, bar or dial), so what you line up is what you see framed.
- **Align and place:** with a selection, use the panel's align buttons (left, center, right, top, middle, bottom). *Center on Screen*, *Center Horizontally*, *Center at Bottom* and *Move to Bottom* move the selection as one block.
- **Spacing:** with 2+ selected, type a **Gap** in px (for example 16) and press **Space Horizontally** or **Space Vertically** to set them that far apart. Leave the gap on *Auto* to spread 3+ widgets evenly across their current width or height.
- **Nudge** with the arrow keys (Shift = 10px). **P** or **Hide Panel** hides the side panel and Layers so you can see the whole screen. **?** lists every shortcut.
- Grid size, safe margin, and turning guides or the grid off are in **Settings**.

## Capture your cockpit
**Capture Cockpit** in the top bar (or **C** in the editor) puts a picture of your game behind the editor, so you line widgets up against exactly what you see. It is the one capture button. The first time, it asks how to get the picture and remembers your answer:

- **Pick the Game Window** (in Chrome or Edge, not in OBS). Your browser asks which window to share: pick Star Citizen. Stay On Target takes one picture and stops sharing. If it comes back black, set the game to **Borderless Windowed**, or pick **Entire Screen**: then it counts down 5 seconds while you switch to the game.
- **From OBS.** Stay On Target asks OBS for a picture of the source that shows your game, over OBS's WebSocket server. Choosing it connects straight away; it asks for the password only if your OBS has one, and only once.
- **Paste a Screenshot.** No setup, and it works everywhere. In the game press **Win+Shift+S** and choose **Full Screen** (or press **Print Screen**), come back, click the box and press **Ctrl+V**. Pasting anywhere in the editor works too.

**Inside OBS** the page can't see other windows (OBS's browser has no window picker), so the dialog offers **From OBS** and **Paste a Screenshot**. If OBS's WebSocket server is off, it starts on Paste and shows how to turn the server on.

To switch later, use **Change How You Capture** in the menu beside Capture Cockpit.

### From OBS
It captures your game's source, not the scene, so Stay On Target's own widgets are never in the picture. It works in OBS Interact and in a normal browser, as long as OBS is running on the same PC. The game has to be on screen for OBS to have a picture of it, so the capture **counts down 5 seconds**: click it, switch to the game, and Stay On Target (still running in OBS behind the game) takes the picture. Press **C** again during the countdown to capture right away, for example when the game is on another monitor.

First time, set up OBS's WebSocket server (built into OBS 28 and later). It lets Stay On Target ask OBS for one picture of your game source; it is the only thing it asks OBS for.

<p align="center"><img src="docs/setup/obs-websocket-settings.png" width="560" alt="WebSocket Server Settings: Enable WebSocket server ticked, Server Port 4455, Enable Authentication ticked, Server Password, Show Connect Info and Apply highlighted"></p>

(A diagram of the fields, not a screenshot of OBS.) If OBS isn't answering yet, the Capture dialog shows the same steps, with **Port** and **Password** to fill in:

<p align="center"><img src="docs/setup/capture-from-obs.png" width="400" alt="Capture Your Cockpit with From OBS chosen and OBS not answering: the five steps to turn on OBS's WebSocket server, then Port 4455, and Cancel and Try Again"></p>

Step by step:
1. In OBS's top menu, open **Tools → WebSocket Server Settings** and tick **Enable WebSocket server** (built into OBS 28 and later).
2. **Server Port** in that window is the port: 4455 unless you changed it.
3. Press **Show Connect Info** in the same window: **Server Password** is there. Copy it. (With **Enable Authentication** unticked, OBS has no password and Stay On Target won't ask for one.) Press **Apply**.
4. In Stay On Target, press **Capture Cockpit** and choose **From OBS**. If OBS has a password, the dialog asks for it and shows these same steps: paste it and press **Connect**.
5. Pick the source that shows your game. The list has every source that could (Game, Window and Display Capture, capture cards and so on), grouped by scene in the order of OBS's Scenes dock, with the scene on air first and already chosen. Use a separate scene for VR or 2D? Pick the capture under that scene.
6. Press **Capture in 5 s** and switch to the game.

After that it's one click (or **C**).

**It matches the stream.** The screenshot is taken at OBS's output resolution (**Settings → Video → Output**) and drawn where the game sits in the scene on air, with its position, scale, crop, bounds and rotation. If your scene shrinks or crops the game, the editor shows it the same way, with black where the game isn't.

**Live.** Once you've connected, **Live View** in the menu beside Capture Cockpit (or **L**) shows the game behind the editor, refreshed about twice a second, so you can line widgets up with a HUD that moves. Window Capture keeps updating with the game behind OBS, as long as it isn't minimized. To keep OBS smooth, Live frames are smaller (1280 px wide; the background stretches, so they line up the same), Live pauses while OBS is recording or streaming, and it stops when you leave the editor. Turning Live off takes one last full-resolution capture to keep. To check Live costs your PC nothing noticeable, open OBS **View → Stats** while it's on and watch *Frames missed due to rendering lag*.

If the chosen source has no picture (a Game Capture that hasn't hooked the game, or one in a scene you aren't using), Stay On Target tries your other Game, Window and Display Captures, on-air ones first, and keeps the first one that works.

**Remember the Password on This PC** is on by default, so you type it once. The password lets anything that has it control OBS, and other local pages on this PC can read what Stay On Target remembers, so turn it off on a shared PC; then it lasts until Stay On Target reloads. It's never in a profile file.

**Without the WebSocket server:** in OBS, right-click the source that shows your game and choose **Screenshot (Source)**. OBS saves it in your recording folder; load it with **Load My Own Screenshot**.

## Sample backgrounds
Sample screenshots live in the `Background Images for Edit Mode` folder next to `StayOnTarget.html`. The download (`StayOnTarget.zip`) includes 16:9 and 21:9 ultrawide samples. The full download (`StayOnTarget-Full.zip`) adds a `Ships` folder with a 1920 x 1080 cockpit screenshot of each ship in Ship Layouts, to drop into Capture Cockpit when you are not in the game. The editor uses whichever sample best matches your screen shape, as long as the files keep these exact names:

| File | Screen shape |
|---|---|
| `16by9.jpg` | 1920×1080, 2560×1440, 3840×2160 |
| `21by9.jpg` | 3440×1440 ultrawide |
| `32by9.jpg` | 5120×1440 super-ultrawide |

Drop a new one into the folder and it appears in the editor on the next load. Keep the folder with the HTML when you share the app.

## Widget layout
Select a widget (or several). The side panel runs like Figma's: what you selected, its name, what it listens to (the device, key or mouse it is bound to, with **Bind** or **Rebind** beside it) and the align icons stay pinned at the top, **Duplicate** and **Remove** stay pinned at the bottom, and the sections in between go from where the widget sits, to its box, to how it looks:

The sections sit under three tabs. **Layout**: **Position and Size**, **Arrange** (several widgets selected), **Layout** and **Show**. **Style**: **Color Theme** (with the widget's own colors), **Effects**, **Border Options**, **Tilt and Light**, and **Projector** while it is on. **Input**: **Device**. Click a section's title to open or fold it, and it stays that way.

With several widgets selected, every change applies to all of them. The first time setup finishes with two or more widgets, a tip points this out (once per browser).

**Position and Size**
- **X** and **Y** in pixels: the widget's top-left corner, or the group's.
- **Width** and **Height** in pixels: type a value, or drag a handle on the selected widget. Each corner has a handle, and each edge can be grabbed anywhere along its length. The opposite side stays put and the dragged edge snaps to the grid. A corner pulled in past what the content needs shrinks the widget itself, in 5% steps of **Size** down to 50%. **Shift** keeps the proportions, **Ctrl** resizes from the center, and **Alt** turns snapping off. Resizing never changes the padding: the box grows and the content stays centered in it. A box can't go smaller than its content, so use **Size** to shrink the content itself. **Fit to Content** clears it.
- **Match Width**, **Match Height** and **Match Both** (several widgets selected) make every selected widget as wide and/or as tall as the largest one.
- **Content** (sticks, throttles, single axes, pedals): **Fit** (default) keeps the stick, bar or rudder at its size, centered in the box. **Fill** grows it to fill the box as you resize: a stick stays square and grows to the shorter side, a bar or rudder grows along its length.
- **Size** (50 to 250%) scales the whole widget, content included: drag the slider or type a percentage. Size 100% is tuned to sit over the Star Citizen cockpit at 1080p: a 96 px stick gate, 96 px bars and rudders 12 px thick, and a 48 px dial (all on a 4 px grid). With **Auto** scale the overlay grows with the source, so it looks the same at 1440p or 4K. Widgets saved with an older version keep the size they had.

**Layout**
- **Padding** and **Corner radius**. The stick's inner box uses the same corner radius as the widget, so the corners match.
- **3D depth** (0 to 100%) gives the panel a beveled, raised edge, sinks the stick gate into the panel, and turns the stick's ball into a lit sphere with a shadow. It's drawn once with CSS shadows and gradients, so it adds no per-frame cost in OBS.

  ![3D depth at 0, 50 and 100%](docs/depth.png)
- **Display:** throttles and single axes can be **Vertical** (default), **Horizontal** or **Circular**. A horizontal bar starts at the same size as the pedals' rudder bar. On pedals, **Rudder display** stands the rudder upright between the brakes, lays it flat (default), or makes it Circular.
  - **Circular** turns the bar into a round dial with the % value in its middle. A single axis or the rudder fills from the top: clockwise (to the right) for positive, counterclockwise (to the left) for negative. A throttle fills clockwise from the dial's left end. The dial leaves a gap at the bottom, so -100% and +100% look different. **Dial size** (40 to 240 px) sets its diameter, and on pedals the brake bars stand as tall as the dial.
- **Shape** (Button/Key): **Box** (default, hugs the name like before), **Pill**, **Circle**, **Rounded Square** and **Keycap**, which looks like a key on a keyboard and sinks when pressed. Circle, Rounded Square and Keycap are at least one key wide (44 px at Size 100%); a longer name such as *Space* makes a wider key, and **Width scale** stretches it further (a spacebar at 250%, say).
- **Width scale** and **Height scale** (Button/Key, 25 to 400%) stretch the box on one axis without changing the text size. A very narrow button cuts off its label.
- **Inner sizes:** stick area for sticks (always a square 4×4 gate before any perspective), bar thickness and length for throttles and single axes, and rudder and brake bar sizes for pedals. These are in pixels before **Size**, which still scales the whole widget. A bar's or rudder's thickness (the Height of a horizontal bar, the Width of an upright one) goes down to 4 px; lengths go down to 20 px. The brakes beside a thin rudder get thin too, since they follow its thickness.
- **Reset Layout** puts them back to the defaults.

**Show** switches the **Name**, **Values** (%) and **Axis labels** on or off. Under **Axis labels**, **Call them** picks the words: a stick can say **X and Y**, **Yaw and Pitch** (YAW / PIT) or **Strafe** (L/R with U/D or F/B), pedals **Yaw**, **Roll**, **Strafe Left / Right**, **Forward / Back** or **Something Else** (Rudder). Binding pedals asks which one; a pedals widget from before that question keeps Yaw. The presets set them, so a widget teaches the same words as the game's keybinding screen. **Text** sets one font and size for everything on the widget; **Set each text separately** gives the name, the values and the axis labels their own. On pedals with axis labels off, the rudder value is anchored to the widget's center: 0% sits dead center, right rudder grows the number to the right and left rudder grows it to the left, with the brake values under their bars.

On a stick, **Place values** under **Values** says where the two numbers sit. **Below** (the default) puts them side by side under the gate. **Along the axes** puts each value along the axis it measures: the up and down value (PIT) stands beside the gate, the left and right value (YAW) sits under it, **Up / down value** puts that column on the **Right** or the **Left**, and **Left / right value** puts the other one **Below** or **Above** the gate. So a left stick can carry its value on its left and a right stick on its right, a mirror image of each other. A bar (Throttle, Roll and other single axes) has **Place value**: **Below**, **Above**, **Left** or **Right** of the bar. The gate stays where it is when you switch, and the widget keeps its size as the numbers move.

Every slider's value is clickable: click it, type a number and press Enter (Escape keeps the old one).

**Arrange in Grid** (under **Arrange** > **Rows and Columns**, several widgets selected) lines them up in rows and columns from the group's top-left corner. **Columns: Auto** keeps the rows your widgets already roughly sit in, so a loose layout tidies up the way it looks; 1 to 6 sets the columns, filled in reading order. Each column is as wide as its widest widget and every widget is centered in its cell, using the **Gap** value (Auto uses the grid size). Match the sizes first for perfectly even cells. It runs once on click, so it costs nothing while you stream.

Widgets keep a fixed size while you fly. The % values reserve room for their widest reading, so moving a stick never resizes anything.

## Keyboard keys (WASD overlays)
A **Button/Key** can show a keyboard key instead of a device button. Choose **+ Add** and then **Button/Key** (or **Button/Key** on the round **+**), then press the key. It binds straight away, named after the letter it types on your keyboard, and shows as a **Keycap**. Space and Enter bind too; Escape closes the dialog and Tab moves between its buttons.

For movement keys, press **Add W, A, S and D Keys** in the same step. It adds the four keycaps laid out like a keyboard (W above S, A and D beside it) at the bottom middle, selected together so you can style them at once. Keys are stored by their place on the keyboard, so a binding survives a change of keyboard layout. **Rebind**, under the widget's name in the side panel, moves one to another key or to a device button.

![Circular displays, WASD keycaps (W held) and the Circle, Pill and Rounded Square shapes](docs/keys-and-dials.png)

**The catch in OBS:** a Browser source only receives key presses while it has keyboard focus, which in OBS means while its **Interact** window is open and focused. With the game in front, Windows sends the keys to the game, not to OBS, so the keycaps won't light during play from the browser source alone. Two ways around it: run [Stay On Target Link](#download) with [Ship Detection](#ship-detection-with-star-citizen-telemetry) on, which passes on the keys your keycap widgets show (**Show Keys While You Fly**, on by default), or use Stay On Target In-Game, which checks them itself. Both read only the keys your widgets show, and neither is verified on every PC yet. Device buttons and axes normally keep working with the game in front; if they freeze too, see [Inputs freeze while the game is in front](#inputs-freeze-while-the-game-is-in-front).

## Profiles and templates
Keep a layout for each ship or controller setup and swap between them. The **Profile** button in the top bar shows the name of the profile on screen; click it for one panel with your profiles, sharing and the `profile.js` backup. With nothing selected, the side panel is the profile's home: its name, a one-line status (widgets, bindings, theme), **Bind Inputs**, the **Make It Yours** list, **Devices** and **Add and Arrange**. The widgets themselves are listed in **Layers**.

- **Switch** by clicking a profile in the list. Each profile has its own widgets, positions, colors and theme. Editor preferences (grid, snapping, guides, overlay scale, editor text size) belong to your computer and stay the same whichever profile is on screen.
- **+ New From Template** opens the template picker (below). **+ Blank Profile** starts an empty one in your current colors. **Duplicate** copies the profile on screen, for a ship that's almost the same. Type in **Name** to rename it. **Delete** asks first; your only profile can't be deleted.
- **Download .json** saves the profile on screen as a file to share or keep. **Import a Profile** adds a file as a new profile next to yours; it never replaces one (an empty profile makes room for it). **Download profile.js** (under **Back Up Every Profile**) backs up every profile at once.
- **Undo** (Ctrl+Z) takes back a switch, rename, duplicate, delete, import or template like any other edit.

**Templates** are finished starting points, and there are two kinds in one picker: **Pick a Template** on an empty profile's home panel, and **+ New From Template** (in **Profiles**, and **New From Template** on the home panel) opens it later. Picking one always makes a new profile, so the profiles you have stay as they are.

**Select the flight inputs that you use** builds the widgets from what you pick, in your current colors, lined up along the bottom middle with room for every name:

| You pick | Known as | Widgets |
|---|---|---|
| Keyboard + Mouse | WASD + Mouse | Q W E / A S D, Ctrl and Space keycaps, a mouse **Pitch / Yaw** widget and LMB / RMB keys |
| 2 Joysticks | HOSAS | Strafe (left / right and up / down), Throttle (forward / back), Roll, Pitch / Yaw |
| Joystick + Throttle | HOTAS | Throttle, Strafe (left / right and up / down), Roll, Pitch / Yaw |
| Joystick + Mouse | HOSAM (Hands on Stick and Mouse) | Strafe (stick), Throttle, Roll, a mouse **Pitch / Yaw** widget, LMB / RMB |
| Controller | | Strafe, Throttle, Roll, Pitch / Yaw for its two thumbsticks |
| Pedals, with anything or alone | | a Pedals widget, asked what it does |

Any other mix works too (a joystick and a keyboard, a throttle and pedals): the keyboard brings its flight keys already bound, and each remaining job gets one widget. The named setup tiles (WASD + Mouse, HOSAS, HOTAS, HOSAM, Directional Inputs) and the **I also use pedals** checkbox this replaced are gone; for a hat or D-pad cross, add buttons with **+ Add**.

**One control, one widget.** If you show your pedals for Throttle (or Roll) when they already have a Pedals widget, or the other way round, the check says so and offers **My Pedals Do This**: the Pedals widget takes the job and the separate bar leaves the layout.

**The kind of game comes first.** The welcome asks what kind of game you are showing before anything else, so you are only asked for controls that game has. **Space Sim** (Star Citizen, Elite Dangerous) is ready: six degrees of freedom. Flight Sim, Racing and FPS are listed as Coming Soon.

**The flight model (Space Sim).** A ship moves six ways, and each is its own job on its own axis: **pitch**, **yaw**, **roll**, **strafe left / right**, **strafe up / down**, and **throttle** (forward / back). The Strafe stick shows strafe left / right and up / down. Throttle is separate and can be on anything: pedals, a throttle lever, a twist, a slider. On a keyboard the defaults are W and S for throttle, A and D for strafe left / right, Space and Ctrl for strafe up / down, Q and E for roll. Stay On Target never assumes which control does which job: Bind Inputs asks for each job, and you show the control.

**Moves are asked toward a target.** Bind Inputs says, for example, "Pitch toward the target at the top of the box" and shows the target. Make the move you make in the game to send the ship that way. Whichever way your hand goes becomes "up" on the overlay, so inverted pitch (or any reversed axis) sorts itself out with no setting.

**Pedals** are asked first what they do in your game; if they are your throttle or your roll, the separate Throttle or Roll widget is removed so you are never asked for the same control twice. The names say the flight job, not the device: Bind Inputs asks you to show the control you use for each, on any device.

**WASD + Mouse** opens **Check Your Bindings** straight away: each key is listed with what it does in Star Citizen by default (W Throttle Forward, S Throttle Back, A Strafe Left, D Strafe Right, Space Strafe Up, Ctrl Strafe Down, Q and E Roll), lights when you press it, and has **Rebind** for any key you changed in the game.

Every flight template covers all six ways a ship moves: pitch, yaw, roll, strafe left / right, strafe up / down, and throttle forward / back. Widgets are named for what they fly. **Roll** is a dial (a circular Single Axis): bind it to the axis you roll with, usually a stick's twist. **Throttle** is a bar for forward / back, bound to whatever you fly it with. Rename or rebind any of them to match your own bindings. Keyboard keys and the mouse work straight away. Sticks, throttles, pedals and hat directions can't be guessed (every pilot's devices differ), so they start **not bound yet** and **Bind Inputs** opens: it asks you to move each device or press each button in turn, with the same steps as **+ Add**. A single axis a template made names its control and the way to move it ("Push the control you use for Up / Down all the way up"), so it is never bound upside down. **Skip for Now** leaves one for later, and the **Bind Inputs** button on the home panel and in **Profiles** picks up the rest.

**Ship Layouts** start you from a finished screen for your ship instead of a row: **Choose My Ship** in Step 2 of first setup, or **Ship Layouts** on the toolbar (or **S**) at any time, opens the list of Star Citizen cockpits grouped by maker, and each places its widgets around that ship's own screens in its maker's colors. Pick a ship, then its look (**Instrument Panel**, **Projection** or **Minimalist**), then, if your profile already has widgets, where it goes: this profile, a new profile, or in place of that ship's group. The ship's widgets arrive as one group named for the ship; its row in **Layers** says how many are left to bind in amber. **Display Style**, at the top of the left panel, switches the layout between **Instrument Panel**, **Projection** and **Minimalist**, and keeps your bindings, names and colors. Instrument Panel and Projection swap in place (or press **X**): only the light, glass and tilt change, so your positions and sizes stay too. Minimalist moves the sticks beside the crosshair; if you moved a widget yourself, it asks first. **Layers** is the drawer on the left: its handle or **Shift+L** opens and closes it.

The mouse **Pitch / Yaw** widget is a stick that shows which way and how fast the mouse moves, easing back to center when it stops. Like keys, the mouse reaches a Browser source only while its OBS **Interact** window has focus (see the catch under Keyboard keys), so in OBS it shows only while you're in the Interact window. (Stay On Target In-Game doesn't show mouse movement yet either; mouse buttons work there.) **Use a Device Instead** in its **Input** section turns it into a normal stick.

## Color themes
Match your widgets to your ship's MFDs. Click **Theme** in the top bar (or press **T**) for the Theme window. It floats over the editor: drag it by its title bar wherever it's out of the way, and it stays there the next time you open it. **All Widgets** colors every widget (new widgets then use it too); **Selected** colors only the widgets you've selected. **Edit Colors** opens the Style tab for fine-tuning, where each widget's own **Color Theme** section also lives.

<p align="center"><img src="docs/theme-window.png" width="300" alt="The Theme window: All Widgets and Selected, Featured swatches Default and Avenger, and a grid of Ship Manufacturer chips from Aegis to RSI, with Edit Colors"></p>

- **Default** (neutral white on a fully opaque charcoal background, what new widgets start with) and **Avenger** (AVS, Avenger Squadron: white, blue and black) are the two swatches under **Featured**.
- **Ship Manufacturer** is a grid of chips, one per maker, each in that maker's colors with its short name: Aegis Dynamics, Anvil Aerospace, AopoA, ARGO Astronautics, Banu Souli, Consolidated Outland, Crusader Industries, Drake Interplanetary, Esperia, GATAC Manufacture, Greycat Industrial, Grey's Market, Kruger Intergalactic, Mirai, MISC, Origin Jumpworks and Roberts Space Industries.

Every theme is measured from that manufacturer's in-game power management screen (full-size frames and in-game screenshots, no color correction): the stick dot, bars and pressed buttons use the screen's key color, the widget outline uses its outline color, the text matches its labels and the background matches the screen. You can still fine-tune Highlight, Text, Border and Background by hand underneath.

![The color picker](docs/color-picker.png)

Click a color to open the picker: drag in the square for saturation and brightness (or use the arrow keys, Shift for bigger steps), drag the rainbow bar for hue, type a hex code, click a preset, or use **Pick** to take a color straight from your cockpit picture: click **Pick**, then click the spot (a round magnifier shows the color under the pointer, averaged over a small patch so one bright pixel does not decide it). It reads your own capture, so it works in OBS and matches your ReShade look. With no capture of your own, Pick uses the browser's screen picker where there is one, and otherwise asks you to capture your cockpit first. Escape or a click outside closes it.

**Effects** adds a **Drop Shadow** and an **Outer Glow**, for the text (name, values and axis labels) and for the container (the widget's box). All four start off. Turn one on to set its Color, Opacity and Blur, plus X and Y offset for a shadow. A glow uses your Highlight color until you pick another, so it follows the theme. Container effects show only while Background opacity is above 0%. **Use These Effects for All Widgets** copies them to every widget; **Reset Effects** turns them off again.

**Border Options** is the one place for a widget's border: a style tile for each maker's own frame (**Maker Styles**, drawn as live previews in the widget's colors) or a plain border, its **Position** (Left, Center or Right) for frames that sit on one side, and its color, second color, opacity and weight. The plain border is what every widget had before, so an older layout keeps its look.

## Editor look
The editor (side panel, toolbar, dialogs) is drawn with **Verseglass**, a small design system for Star Citizen adjacent overlays: dark navy frosted glass, one cyan accent, text that meets WCAG AA on the glass, and every size on a 4 px grid. Its fonts, Barlow and JetBrains Mono, are inside the file, so nothing is downloaded. Only the editor is dressed this way: the widgets on stream keep their own Color Theme, fonts and sizes, so nothing in OBS changes.

- **Reduce transparency** (Settings, under Display) swaps the glass for solid panels: easier to read over a busy game view, and less work for OBS. Windows' own "Transparency effects" setting does the same where the browser passes it on.
- When every widget wears the same **Ship manufacturer** theme, the editor's accent takes that maker's color too.
- The editor's rem is 16 px at Editor text size 100%, so a 1440p or 4K screen still gets the same proportions.

## Tilt and Light (perspective and projection)
Select a widget (or several) and use **Tilt and Light** in the side panel to make it sit naturally in your cockpit, either on an angled screen or projected like a hologram. Widgets start Flat; the looks are optional.
- **Display Mode:** **Flat** or **Projector** comes first. Flat shows the **Screens** presets (Straight On, Left, Right, Dash, Low Left, Low Right, Overhead) and **Holograms** (Facing You, Visor HUD, Canopy Glass, Left Wall, Right Wall); Projector shows the Projector presets described in the next section. Hover a tile for its full name and a short description; the section header shows the style and the active preset.
- Under the presets, for both styles and always visible: **Angle** (Tilt, Turn, Rotate, Skew X, Skew Y and Perspective, lower is stronger) and **Light and Background**: Glow (a halo in your highlight color, so it follows the theme), Background fade (lets the scene show through; the line under it says what the background actually shows at, from Background opacity in **Color Theme** and the fade) and Scanlines (off unless you turn them on).
- **Reset Look** undoes all of it: back to Flat and Straight On. Background opacity stays as you set it.
- Snapping and alignment use the widget's flat footprint, so the tilted corners can sit slightly outside the guides.

Perspective is a single CSS 3D transform per widget, which the GPU composites, and the projection effects are painted once. They cost nothing per frame, and flat widgets skip them entirely.

## Projector look
Projector makes a widget look like a hologram emitted from a small projector base on your dashboard, the way the Gladius cockpit's center radar is: a disc of light floating above a dark pedestal, held up by thin rays reaching every corner, in your ship manufacturer's colors. It's off by default.

![Three sticks with the Dash Radar preset, in Aegis, Drake and Avenger colors, over the Gladius cockpit](docs/projector.jpg)

- **Turn it on:** select a widget and choose **Projector** as the **Display Mode** under **Tilt and Light**, then pick a preset (**Dash Radar**, **Dash**, **Left**, **Right**, **Overhead**) if you like; the **Projector** section with its own controls appears below. Switching it on gives a Stick its **Radar** face and leaves your background and scanlines as they were; switching back to Flat puts the face back. Motion, Float, Flicker and Color Fringe all start off, so you add the effects one at a time.
- **Face** (Sticks, in the **Layout** section): **Square** is the usual gate with a grid, **Radar** a round disc with rings and rim ticks. Radar works with or without Projector, with the heatmap too.
- **Grid** (Sticks, at the end of **Layout**): **Lines** sets the square gate's grid, from **None** through **2×2** (quadrants), **3×3**, **4×4** (the default), **6×6** and **8×8**; a Radar face gets **Rings** instead (None to 4). **Bold Center Lines** draws the two main lines as bright as the border, and **Outer Border** off leaves the grid open at its edges. For just the center cross, pick None, turn Bold Center Lines on and Outer Border off.
- **Stick Area** (Sticks, in **Color Theme**): a fill just behind the stick, with its own color and opacity, separate from the widget's Background. Set Background opacity to 0 and Stick area opacity up, and a Radar reads as a true circle with contrast behind it.
- **Motion:** **Still** paints everything once and costs nothing per frame. **Subtle** adds a slow float and a rare, gentle dropout. **Full** adds a color split and tear during dropouts, photons riding the rays, dust in the beam and a breathing base. If your system asks for reduced motion, Projector stays Still. If Full makes frames noticeably slower, it drops to Subtle for that session and tells you.
- **Basics:** Motion, **Intensity** and **Scene**.
- **Base and Beams:** **Projector position** (Below, Above, Left, Right), **Base size**, **Move left or right** and **Move up or down** (where the base sits), **Rays reach** (**Every Corner**, the default: one ray to each corner of the widget and any more spread around its outline, drawn over the widget like light through the hologram; or **Near Edge**: a fan along the edge facing the base), **Rays** (0 hides them) and **Cone**.
- **Effects:** **Fade toward base** (how much the drawn face dims toward the base; 0 keeps it even, readouts and titles always stay full strength), then **Float**, **Flicker** and **Color Fringe**, which need Subtle or Full motion.
- **Scene: Dark / Bright.** Over planet glare, clouds or a bright sky, low-alpha light disappears. **Bright** brightens the base, rays and cone, turns the scanlines into lines of your highlight color and firms up the border so readouts stay legible.
- **Project from One Base** (with several widgets selected) aims every selected widget at one base under the group. Dragging the group keeps them together; moving one widget on its own breaks the group, and you can press it again.
- **Reset Projector** turns it off for the selected widgets; **Reset Look** removes it along with the rest of the look. While Projector is on, **3D depth** has no effect.

Every color in the effect comes from the widget's theme, so switching the theme recolors the base, rays and glow. Themes with a near-white highlight borrow their border color (Esperia's pink) or use a cool white (RSI, Default).

**OBS tips.** The page can't add light to the game footage behind it (OBS composites the overlay on top), so the hologram fakes it with low alphas and white-pushed cores. For true additive light, right-click the browser source in OBS and set **Blending Mode** to **Screen** or **Additive**. The Subtle and Full tiers depend on **Enable Browser Source Hardware Acceleration** (see below).

## Performance in OBS
If the overlay lags behind your game, or OBS's stats show rendering lag or skipped frames:
- **Settings → Performance → Draw rate** is how many times a second the overlay redraws while you move your controls. **60 FPS** is the smoothest. **30 FPS** halves the work OBS does for Stay On Target: motion looks a little less smooth, but a press still shows right away. Pick it if the overlay stutters, lags or falls out of sync with your game. It applies to every profile.
- **Projector Subtle and Full** animate even when nothing moves, so OBS keeps redrawing the source (60 times a second, or 30 at a 30 FPS draw rate). **Still** or **Flat** costs nothing while your hands are off the controls.
- Make the Browser source the same size as your OBS canvas (Base Resolution), not larger: a 4K source is four times the work of a 1080p one. Stay On Target scales its layout to the source size.
- Widgets only redraw when an input actually changes. Small wobbles a stick, throttle or pedal makes at rest (under half a percent) are ignored, so a resting device costs nothing to draw.
- Keep **Enable Browser Source Hardware Acceleration** on (OBS Settings, Advanced). That's the default. The Projector look's Subtle and Full motion tiers rely on it: without it their float and glow are drawn on the CPU every frame.
- Set the Browser Source FPS to 60. Going higher only adds load. If OBS is still struggling, tick **Use custom frame rate** in the source's properties and set it to 30: OBS then asks the page for only 30 frames a second, whatever is on screen.
- If the overlay is always a little behind the game but smooth, it's latency rather than load: add a **Render Delay** filter to your game capture (start around 30 to 50 ms) to line the two up.

## Keys (in edit mode or OBS Interact)
The single-key shortcuts work when no button or field has focus: click an empty part of the screen first.

| Key | Action |
|---|---|
| E, double-click, or the Edit Mode switch | Open / close the editor |
| A | + Add (add a device, button or label) |
| H | Show / hide the session heatmap |
| R | Reset the session heatmap |
| Delete or Backspace | Remove the selected widgets |
| Arrows / Shift+arrows | Nudge 1px / 10px |
| Ctrl+A / Ctrl+D | Select all / duplicate |
| Ctrl+Z / Ctrl+Y | Undo / redo (also Ctrl+Shift+Z; the Undo and Redo buttons in the toolbar do the same) |
| Ctrl+G / Ctrl+Shift+G | Group the selection / ungroup |
| Ctrl+] / Ctrl+[ | Bring the selection to the front / send it to the back |
| F2 | Rename the selected widget in Layers |
| Right-click or Shift+F10 | Quick options for the selection |
| P | Hide / show the side panel and Layers |
| T | Open / close the Theme window |
| S | Ship Layouts |
| V | Show / hide the values on every widget |
| X | Swap a ship layout between Instrument Panel and Projection |
| Shift+L | Open / close the Layers drawer |
| C | Capture Cockpit (see *Capture your cockpit*); during a countdown, press again to capture now |
| L | Live: show the game behind the editor, refreshed about twice a second |
| ? | Help: the shortcut list and short how-tos |
| Ctrl or Shift (while dragging) | Move freely, no snapping (Alt too) |

## Review: the session heatmap
Stay On Target records where every stick, throttle and pedal spends its time. **Review** in the top bar shows it (or press **H**), for example which way you strafe most this session, and lists, for each axis widget, how much of the session it spent at full deflection and how much at rest. When an axis spends most of its time off center on one side, Review says so ("Leans left"), which is how a strafe you only ever use one way shows up. Pinning a stick to its stops is the most common new-pilot habit; if an axis lives at full deflection, fly the same fight again with half the input and compare the replays. **Reset** (or **R**) starts the numbers fresh.

## Two identical sticks (for example, 2× VIRPIL Alpha Prime)
They report the same hardware name, so Stay On Target tells them apart by the controller slot each one was set up in, which Windows normally keeps stable. If left and right ever come up reversed, click either stick widget and press **Swap with Identical Device**.
For a permanent fix, give one stick a different USB Product ID in VPC Configurator, then re-add that stick.

## Starting over
**Reset All** (in **Settings → Start Over**, and on the home panel of an empty profile) asks for confirmation, then removes every widget and returns all settings, colors, the reference screenshot and the OBS connection to their defaults. It can't be undone, so use **Profile → Download profile.js** first if you might want the layout back.

## A device isn't showing up
Open the editor and click **Check Devices** on the home panel. It lists every controller your browser is passing to Stay On Target, live, and which widgets are still waiting for theirs.
- **Wake it up.** Browsers hide controllers until you use them after the page opens. Pedals have no buttons, so push a pedal or a toe pedal all the way once. The home panel's **Devices** section lists every device the browser has seen.
- **Four controllers at most.** Browsers and OBS show no more than 4 game controllers at a time. If all 4 slots are taken, a fifth device (often the pedals) gets left out. Unplug or disable what you don't need on stream: a spare throttle, a wheel, an Xbox pad, or virtual controllers from Steam, vJoy or similar tools. Win+R, `joy.cpl` lists everything Windows sees.
- **Different browsers.** A layout made in OBS also works in Chrome, Edge or Firefox; devices are matched by their USB ids.
- **Remap a widget.** Select it and click **Rebind** under its name at the top of the side panel (**Bind** if it has no input yet). You move the stick or pedals (or press the button) again, and the widget switches to whatever you used, keeping its name, place, size and colors.
- Still missing? Close other apps that read controllers, unplug the device and plug it back in, then refresh.

## Inputs freeze while the game is in front
If the widgets move while OBS is the active window but stop as soon as you click into Star Citizen, work down this list. Stay On Target itself doesn't pause when it loses focus; it can only show what OBS's browser passes it.
- **Only keycaps freeze?** That's expected without Stay On Target Link: see [Keyboard keys](#keyboard-keys-wasd-overlays). Device buttons and axes are separate.
- **Is the source on air?** To save work, Stay On Target pauses while OBS reports the source hidden or not in the live Program scene (for example, only in the Studio Mode preview). Edit mode keeps it running. Put the scene on Program and check again.
- **OBS 31 and newer: turn off Windows.Gaming.Input.** The browser inside OBS 31 reads Xbox-style controllers through Windows.Gaming.Input, which only reports to the window in front. Close OBS, right-click its shortcut, choose **Properties**, and add this to the end of **Target**, after the closing quote and a space:

  ```
  --disable-features=EnableWindowsGamingInputDataFetcher
  ```

  Start OBS from that shortcut every time (pin it to the taskbar from there). OBS users report this restores background input for gamepad overlays.
- **Run OBS at the same level as the game.** Windows doesn't pass input from an app running as administrator to one that isn't. If Star Citizen or the RSI Launcher runs as administrator, run OBS as administrator too (shortcut **Properties → Compatibility → Run this program as an administrator**), or run neither that way.
- **Still frozen?** Note your OBS version (Help → About) and which widgets freeze (sticks, pedals, buttons, or all of them), and open an issue.

## Sharing a layout
In **Profiles**, click **Download .json** under **This Profile** and send that file (plus `StayOnTarget.html` if they don't have it yet). It holds the profile on screen. They open the editor and choose **Import a Profile**, which adds it as a new profile next to theirs. With the same hardware it works right away. With different hardware they select each widget and press **Rebind** to use their own.

Don't send your `profile.js`, and never use one someone else sent you. It's a personal backup that sits next to your own `StayOnTarget.html`, and it runs as a script when the overlay loads (see `SECURITY.md`). A `.json` is only data.

## Privacy

- **Stay On Target for OBS** is one HTML file. It uses no libraries, analytics or online services, and it makes no network requests. Its only connections are on your own PC, and only when you turn them on: OBS's WebSocket server for **Capture Cockpit → From OBS**, and Stay On Target Link for **Ship Detection** (with your keycap keys) and **Use My Star Citizen Bindings**.
- **Stay On Target In-Game** and **Stay On Target Link** never connect to the internet. They read your controllers through Windows like any game does. Nothing is injected into Star Citizen, no driver or hook is installed, and the game's memory and files are not read (apart from two settings files in your game profile, read and never changed: the telemetry passphrase for Ship Detection, and your flight controls if you press Use My Star Citizen Bindings). Only the keys your widgets show and the ones you set under **Controls** are checked, and nothing is saved or sent off your PC.
- Your profiles stay on your PC: in OBS's browser storage, in `%LOCALAPPDATA%\StayOnTarget\InGame` for the In-Game app, and in any `profile.js` or `.json` you save.

## License and credits
- **License:** MIT (see `LICENSE`). Anyone can use, share and modify Stay On Target for free, as long as the license notice stays with it.
- **Third-party code:** none in `StayOnTarget.html`, which uses only built-in browser features (Gamepad API, Canvas, CSS). It carries two fonts, Barlow and JetBrains Mono, under the SIL Open Font License (`fonts/OFL-*.txt` in each overlay zip). The two Windows apps are written in Rust and use open-source libraries, listed with their licenses in `THIRD-PARTY-NOTICES.txt` in each zip. The Star Citizen SDK parts are used under RSI's developer terms (`LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt`).
- **Design:** the editor is drawn with Verseglass, a small design system made for this project, in plain CSS.
- **Color themes:** fan-made approximations of in-game MFD colors. They're not official assets.
- **Sample screenshots:** captured from Star Citizen. Game imagery belongs to Cloud Imperium.

This is an unofficial Star Citizen fan project, not affiliated with the Cloud Imperium group of companies. Star Citizen®, Roberts Space Industries® and Cloud Imperium® are trademarks of Cloud Imperium Rights LLC. Ship manufacturer names are used only to describe color themes.
