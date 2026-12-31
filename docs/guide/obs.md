[← Guide](../../README.md#guide)

# Set up in OBS

For showing your inputs to viewers. Unzip, choose automatic or by hand, drag one file onto OBS, and follow four short screens.

**You need:** Windows 10 or 11, OBS Studio 28 or later, and what you fly with: joysticks, a throttle, pedals, a gamepad, or keyboard and mouse. Keys and mouse need [one more step to show while you fly](keys-and-mouse.md#keys-while-you-fly-in-obs).

## Pick a download

| File | Get it if |
|---|---|
| [StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip) (Lite, about 5 MB) | You want the overlay. Start here |
| [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-Full.zip) (about 20 MB) | You also want cockpit pictures of the ships, to arrange layouts without the game running. Get it instead of Lite |

Right-click the zip and choose **Extract All…**. Put the folder somewhere permanent, such as `Documents\Stay On Target`, and keep its files together. OBS reads the overlay from there every time.

## Automatic or by hand?

| | Automatic (first choice) | By hand |
|---|---|---|
| **Choose it if** | You want to set it up once and forget it | You want to design and manage your overlay yourself |
| **Your layout** | Changes by itself to fit the ship you sit in | Stays as you made it, until you change it |
| **It needs** | A small helper app, Stay On Target Link, and one game setting | No other app |

**For automatic, do this first:**

1. In Star Citizen, open **Options → Comms, FOIP, VR & Head Tracking** and set **Game Telemetry** to **Yes**. If you see *Local Services Access* there, choose **Local Only**.
2. In the Stay On Target folder, double-click `StayOnTarget-Link.exe`. Windows may show it as *StayOnTarget-Link*. If Windows warns you, choose **More info → Run anyway**.
3. When it asks, press **Start With Windows**, so you never have to open it again. It has no window, only an icon by the clock.

You can change your mind later, either way.

## Add it to OBS

1. Open OBS and click the scene you play in, under **Scenes**.
2. Drag `StayOnTarget.html` from the folder onto OBS, and drop it on the big picture in the middle. Windows may show the file as *StayOnTarget*, with your browser's icon.

   <p align="center"><img src="../setup/drag-onto-obs.svg" width="720" alt="StayOnTarget.html dragged from the unzipped folder onto the picture in the middle of OBS"></p>

3. The setup screen now shows in the picture, but you can't click it there. Under **Sources**, click **StayOnTarget.html** (1), then press **Interact** (2).

   <p align="center"><img src="../setup/obs-interact.jpg" width="720" alt="OBS with StayOnTarget.html selected under Sources, marked 1, and the Interact button below the picture, marked 2"></p>

4. A new window opens with the same screen. This is where you click. It opens small, so drag a corner to make it bigger.

**No Interact button?** Right-click **StayOnTarget.html** under **Sources** and choose **Interact**. Your OBS may be arranged differently from the picture, which shows OBS 32.

**Nothing happens when you drop the file?** Extract the zip first. Windows also blocks dragging when OBS runs as administrator. Then add it by hand.

### Add it by hand

1. Under **Sources**, press **+** and choose **Browser**. Then press **Add a new Browser**, or **OK** in an older OBS.
2. Tick **Local file** (1).
3. Press **Browse** (2) and pick `StayOnTarget.html`.
4. Set **Width** and **Height** (3) to 1920 and 1080. If your canvas, the size OBS works at, is different, use that: it is in OBS under **Settings → Video → Base (Canvas) Resolution**.
5. Leave the rest as it is and press **OK**. Go on with step 3 above.

<p align="center"><img src="../setup/obs-browser-source.png" width="600" alt="The Browser source's properties in OBS: Local file ticked, marked 1; Browse, marked 2; Width 1920 and Height 1080, marked 3"></p>

## The four screens

These open in the **Interact** window.

### 1. Start

<p align="center"><img src="../setup/setup-1-welcome.jpg" width="720" alt="The Start screen, Set Up Your Overlay: Automatic, with Use My Star Citizen Bindings, and By Hand, with Set Up by Hand, side by side, with Import a Profile, Explore on My Own and Add Devices One by One below"></p>

- **Automatic:** press **Use My Star Citizen Bindings**. Your controls come from the game, with Link running. [What it reads](bindings.md#bindings-from-star-citizen).
- **By hand:** press **Set Up by Hand**. Choose **Space Sim**, pick everything you fly with, and press **Set Up These Inputs**.

The links at the bottom are for later: **Import a Profile** loads a layout you saved, **Explore on My Own** opens the empty editor, and **Add Devices One by One** builds a layout one widget at a time.

### 2. Check Your Controls

**If you set up by hand,** you first show each control:

1. Take your hands off the controls.
2. Read the move it asks for, such as *Strafe toward the target on the right of the box*.
3. Make that move as you would in the game, then let go. It shows what it found and goes on by itself. Wrong one? Press **Try Again**.

<p align="center"><img src="../setup/setup-2-check-control.jpg" width="600" alt="Found: Strafe right, with the device, the axis, a live meter, and Try Again and Use This"></p>

**Then every control is in one list.** Move each one once, until it says **Working** in green. Press **Rebind** beside any that are wrong, then **Next**.

<p align="center"><img src="../setup/setup-3-check-bindings.jpg" width="720" alt="Check Your Controls: Strafe, Throttle, Roll and Pitch / Yaw, each with its device, live value, Working and a Rebind button"></p>

More on each step: [Bindings](bindings.md).

### 3. Pick Your Ship

Your widgets move into place around your ship's screens. Choose who picks the ship:

<p align="center"><img src="../setup/setup-5-ships.jpg" width="720" alt="Which Ship Do You Fly? Let Telemetry Pick My Ship, already picked, beside Pick a Ship Myself, with Arrange My Own, Back and Next"></p>

- **Automatic: Let Telemetry Pick My Ship.** It is already picked, so press **Next**. The layout changes by itself when you change ships, and you also get your hull and shield, Speed Wall, Quantum Travel and Boost Glow. Telemetry is live flight data that Star Citizen shares with programs on your PC. It needs Link running and [the game setting](#automatic-or-by-hand).

  Is Star Citizen closed? Then **Connect Stay On Target Link** lists what is still missing. Press **Next** there too: the layout sets itself up when you take a pilot seat.
- **By hand: Pick a Ship Myself.** Choose a maker and a ship, then press **Place Layout**.
- **Arrange My Own** puts the widgets at the bottom middle of the screen, for you to place.

### 4. You're Set

<p align="center"><img src="../setup/setup-4-youre-set.jpg" width="600" alt="You're Set: your Field of View, a switch for each overlay, Experimental Features, what to do next in OBS, and Take the Tour, Edit My Layout and Done"></p>

1. Type the **Field of View** you use in Star Citizen, so the widgets line up with your cockpit. It is a number in the game's options. Don't know it? Leave it empty. **Game Screen** is the shape of the screen you play on. It is already picked, so change it only if you play on another screen.
2. The switches choose what shows over your game. You can leave them as they are.
3. Press **Done** and close the Interact window.

Your overlay is now in the scene, and viewers see it when you stream or record. Move your stick and watch the picture in OBS. **Automatic?** The overlay can hide until you sit in a pilot seat in the game. Don't see it? [Troubleshooting](troubleshooting.md#my-overlay-doesnt-show-in-obs).

## Change something later

**Do this before you go live:** while the editor is open, viewers see it too.

1. In OBS, click **StayOnTarget.html** under **Sources** and press **Interact**.
2. Press **E**. The editor opens.
3. Drag widgets anywhere, or click one to change it in the side panel.
4. Press **E** again to close the editor.

<p align="center"><img src="../setup/setup-7-editor.jpg" width="720" alt="The editor with the Aegis Gladius layout: Display Style and Layers on the left, the cockpit behind the widgets, and the Make It Yours list on the right"></p>

Everything saves by itself. When you like it, [back it up](profiles.md#back-up).

## Update to a new version

1. **Back up.** In the editor, open **Profiles** and press **Download profile.js**. Inside OBS it shows text to copy instead: [how to save it](profiles.md#back-up).
2. **Get the new files.** In your Stay On Target folder, double-click **Check for Updates**. It lists what's new, and changes nothing until you type **Y** and press Enter.
3. **Tell OBS.** Click **StayOnTarget.html** under **Sources** and press **Refresh**, below the picture. Do this for each Stay On Target source you have. No **Refresh** button? Double-click the source, scroll down and press **Refresh cache of current page**.
4. **Choose what to keep.** Open **Interact**. **What's New** shows what was added, with a switch for each new overlay. Press **Keep My Layout**.

The other two buttons there start over. **Reset My Layout** puts a ship layout's widgets back in their standard places: your bindings stay, and a copy of your old layout stays in **Profiles**. For a layout that isn't from Ship Layouts, the button is **Start Over**. **Reset Everything** asks first, then removes every profile, binding and setting. It can't be undone.

**Good to know:** `profile.js` and pictures you added stay in the folder. Check for Updates makes sure the download is genuine by comparing its checksum, a kind of fingerprint, with the one GitHub lists. Link closes and opens again by itself. To go back, copy the files from `docs\Previous Version` over your folder.

**No Check for Updates in your folder,** or Windows blocks it? It came with 3.3.0. Update by hand this once:

1. Right-click Link's icon by the clock (click **^** if it's hidden) and choose **Quit**.
2. Replace the files in your folder with the ones from the [newest zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest). Updating from before 3.0? Delete the old `Stay On Target Link` folder too.
3. Open `StayOnTarget-Link.exe` again if you use it, and go on with step 3 above.

**Help** shows the version and build. If the build didn't change, OBS still has the old file: restart OBS.

Coming from JOI (Joystick Overlay Inputs)? Put `StayOnTarget.html` next to your old `profile.js` and point the source at it. Your layouts carry over.

## Other programs and screens

- **In a normal browser** the page is a preview, with a dark background so you can see your widgets. What you set up there stays in that browser. To take it to OBS, press **Download profile.js** in **Profiles**, save it beside `StayOnTarget.html`, and drag `StayOnTarget.html` onto OBS. Add `?edit` to the address to open the editor, or `?transparent` if another streaming app shows the dark background.
- **4K and ultrawide:** a layout made at 1080p keeps its proportions on other screens. If a widget ends up off screen, the home panel offers **Bring Into View**.
