[← Guide](../../README.md#guide)

# Set up in OBS

For showing your inputs to viewers: unzip, drag one file onto OBS, and follow four short screens.

You need Windows 10 or 11, OBS Studio 28 or later, and a joystick, throttle, pedals, button box or gamepad that Windows sees as a game controller. Keyboard and mouse work too, with [a catch while you fly](keys-and-mouse.md#keys-while-you-fly-in-obs).

## Pick a download

| File | Get it if |
|---|---|
| [StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip) (Lite, about 5 MB) | You want the overlay. Start here |
| [StayOnTarget-Full.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-Full.zip) (about 20 MB) | You also want cockpit pictures of the ships, to arrange layouts without the game running. Get it instead of Lite |

Right-click the zip, choose **Extract All…**, and put the folder somewhere it can stay, such as `Documents\Stay On Target`. Keep the files in it together.

## Add it to OBS

1. Open OBS, and pick the scene you play in.
2. Drag `StayOnTarget.html` from the folder onto the OBS window, and drop it on the picture in the middle.
3. Under **Sources**, right-click the new *StayOnTarget.html* and choose **Interact**. The setup screens open.

<p align="center"><img src="../setup/drag-onto-obs.svg" width="720" alt="StayOnTarget.html dragged from the unzipped folder onto the picture in the middle of OBS, then Interact chosen on the new StayOnTarget.html under Sources"></p>

There are no settings to fill in: OBS makes a Browser source the size of your canvas. Windows may show the file as *StayOnTarget*, with your browser's icon.

Nothing happens when you drop it? Extract the zip first. Windows also blocks dragging into a program that runs as administrator: then add it by hand.

The pictures of OBS here are drawings, not screenshots. OBS looks a little different in each version.

### Add it by hand

Under **Sources**, press **+**, choose **Browser** and press **OK**. Then set three things, and press **OK**:

| Field | Set it to |
|---|---|
| **Local file** | Ticked, then **Browse** to `StayOnTarget.html` |
| **Width / Height** | Your canvas size (**Settings → Video → Base (Canvas) Resolution**), usually 1920 × 1080 |

Leave **Shutdown source when not visible** and **Refresh browser when scene becomes active** unticked. A custom frame rate is optional: without it the overlay follows OBS's own.

<p align="center"><img src="../setup/obs-browser-source.png" width="480" alt="Browser source properties: Local file ticked, StayOnTarget.html picked, Width 1920, Height 1080, Use custom frame rate ticked, FPS 60, Shutdown source when not visible unticked"></p>

## The four screens

These open in the **Interact** window. Close it whenever you like: the overlay stays.

### 1. Start

<p align="center"><img src="../setup/setup-1-welcome.jpg" width="720" alt="The Start screen, Set Up Your Overlay: Use My Star Citizen Bindings and Set Up by Hand side by side, with Import a Profile, Explore on My Own and Add Devices One by One below"></p>

- **Use My Star Citizen Bindings** is the quickest. First open `StayOnTarget-Link.exe`, in the same folder as the overlay. It offers to start with Windows, so you only do this once. [What it reads](bindings.md#bindings-from-star-citizen).
- **Set Up by Hand** asks what kind of game you show (**Space Sim** is ready, the others are coming) and what you fly with. Pick everything you use and press **Set Up These Inputs**.
- **Add Devices One by One** builds a layout one widget at a time. **Explore on My Own** opens the empty editor.

### 2. Check Your Controls

If you set up by hand, you first show each control. Start with your hands off the controls. Each step names a move, for example *Strafe toward the target on the right of the box*. Make the move you make in the game. Stay On Target shows what it found and goes on by itself. Press **Try Again** if it found the wrong one.

<p align="center"><img src="../setup/setup-2-check-control.jpg" width="600" alt="Found: Strafe right, with the device, the axis, a live meter, and Try Again and Use This"></p>

Then every control is in one list. Move each one once: its line turns green. **Rebind** any that are wrong, and press **Next**.

<p align="center"><img src="../setup/setup-3-check-bindings.jpg" width="720" alt="Check Your Controls: Strafe, Throttle, Roll and Pitch / Yaw, each with its device, live value, Working and a Rebind button"></p>

More on each step: [Bindings](bindings.md).

### 3. Pick Your Ship

Your widgets move around your ship's screens and keep their controls. Choose who picks the ship:

<p align="center"><img src="../setup/setup-5-ships.jpg" width="720" alt="Which Ship Do You Fly? Let Telemetry Pick My Ship, already picked, beside Pick a Ship Myself, with Arrange My Own, Back and Next"></p>

- **Let Telemetry Pick My Ship**, already picked, loads a layout for each ship you sit in. It needs [Stay On Target Link](ship-detection.md), which is in your folder: `StayOnTarget-Link.exe`. **What It Reads** lists everything it reads.
- **Pick a Ship Myself** shows the makers and their ships. Choose one and press **Place Layout**. It stays on until you pick another.
- **Arrange My Own** leaves the widgets at the bottom middle of the screen for you to place.

### 4. You're Set

<p align="center"><img src="../setup/setup-4-youre-set.jpg" width="600" alt="You're Set: which controls are live, a picture of the layout, what to do next in OBS, and Take the Tour, Edit My Layout and Done"></p>

Press **Done** and close the Interact window. Your overlay is live. **Edit My Layout** stays in the editor, and **Take the Tour** shows you around it.

## Change something later

Right-click the source, choose **Interact** and press **E**. Drag widgets anywhere, or click one to change it in the side panel. The cockpit picture behind the editor and the orange **!** marks show only in Edit Mode. If you edit while you're live, viewers see the editor and all of it, and Edit Mode says so under its toolbar. So edit before you go live.

<p align="center"><img src="../setup/setup-7-editor.jpg" width="720" alt="The editor with the Aegis Gladius layout: Display Style and Layers on the left, the cockpit behind the widgets, and the Make It Yours list on the right"></p>

When you like it, [back it up](profiles.md#back-up).

## Update to a new version

1. Open **Profiles** and press **Download profile.js**. That is your backup.
2. In your Stay On Target folder, double-click **Check for Updates**. It says which version you have and which is newest, lists what's new, and changes nothing until you type **Y**. Then it downloads the same version of Stay On Target you have, checks it against the checksum GitHub lists, and replaces the files. Link closes and opens again by itself if it was running.
3. In the Browser source's properties, press **Refresh cache of current page**.
4. Open **Interact**. The first time, **What's New** shows what your version didn't have, with switches for the new overlays. **Keep My Layout** leaves everything as it is. **Reset My Layout** puts a ship layout's widgets back in their standard places: your bindings stay, and a copy of the layout you had stays in **Profiles**. **Reset Everything** asks first, then removes every profile, binding and setting and opens setup. It can't be undone.

`profile.js` and pictures you added stay. The files it replaced are in `docs\Previous Version`: to go back, copy them over your folder.

**No Check for Updates in your folder**, or Windows blocks it? It came after 3.2. Update by hand: quit Link from its tray icon, replace the files in your folder with the ones from the [newest zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest), and open Link again. Then go on with step 3. Updating from before 3.0? Delete the old `Stay On Target Link` folder too: Link now sits beside `StayOnTarget.html`.

**Help** shows the version and build. If the build didn't change, OBS still has the old file: restart OBS.

Coming from JOI (Joystick Overlay Inputs)? Put `StayOnTarget.html` next to your old `profile.js` and point the source at it. Your layouts carry over.

## Other programs and screens

- **In a normal browser** the page is a preview, with a dark background so you can see your widgets. What you set up there stays in that browser. To take it to OBS, press **Download profile.js** in **Profiles**, save it beside `StayOnTarget.html`, and drag `StayOnTarget.html` onto OBS. Add `?edit` to the address to open the editor, or `?transparent` if another streaming app shows the dark background.
- **4K and ultrawide:** a layout made at 1080p keeps its proportions on other screens. If a widget ends up off screen, the home panel offers **Bring Into View**.
