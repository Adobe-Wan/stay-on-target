[← Guide](../../README.md#guide)

# Arrange widgets

Open the editor with **E** (In-Game: **Ctrl+Alt+E**) and drag. What you see is what viewers get, without the guides, the panels and the cockpit picture.

## Move and align

- **Drag** a widget. It snaps to the screen center, other widgets and the grid. Hold **Ctrl** to move freely, **Shift** to keep to a straight line, or **Alt** to drag a copy and leave the original.
- **Arrow keys** nudge 1 px, **Shift+Arrow** 10 px.
- **Select several:** drag a box on empty space, or Shift+click. The panel then has align icons, and **Gap** with **Space Horizontally** and **Space Vertically**. **Arrange in Grid** is under **More**.
- **Resize:** drag a corner or an edge, or use **Size** in the panel. Shift keeps the proportions. For exact pixels, or **Match Both** to make several widgets one size, open **More → Box and Spacing**.
- **Place** centers one widget, or moves it to the bottom of the screen. Its align icons are under **More → Box and Spacing**.
- **Right-click** for quick options.

**Layers**, on the left, lists every widget with the front one on top. A group lists what is in it; the small arrow folds it. Drag a row to change the order, or double-click it to rename. Its dot is green when bound, amber when not bound yet, and red when its device isn't connected.

Click any slider's number to type a value. Grid size, snapping and the center lines are in **Settings → Editing**.

## Groups

Select several widgets and press **Ctrl+G**. They now move together, and align and snap as one object. Click any of them to select the group: one box, with the group's name, goes around all of it. **To resize the group,** drag a corner of the box: the widgets and the space between them scale, and the padding stays the same. **To change one widget in a group,** double-click it. **Esc** steps back out.

A selected group opens on the **Group** tab, which changes the group itself. **Layout** and **Style** change the widgets in it. In a group you make, everything on the Group tab starts off:

<p align="center"><img src="../group-tab.png" width="300" alt="The Group tab: Group opacity, Auto Layout turned on, with Direction, Gap and Alignment, and Group Background turned on"></p>

- **Auto Layout** keeps the group in a row or a column with one **Gap**. When you resize or remove a widget, the others make room. To change the order, drag a widget past its neighbor.
- **Group Background** puts one background behind all of it, with its own border and effects. The widgets keep their own on top. To hide those, open **Style → Color Theme** and set **Background opacity** to 0%.
- **Group opacity** fades the whole group.

A group can hold other groups. In a ship layout, Roll and Throttle are a group inside the ship's.

<!-- obs-only -->
## Capture your cockpit

In the OBS version, **Capture Cockpit** (or **C**) puts a picture of your game behind the editor. It shows only in Edit Mode. If you edit while you're live, viewers see the editor and this picture. In-Game doesn't need it: you edit over the live game.

The first time, choose how:

- **Paste a Screenshot** works everywhere, with no setup. In the game press **Win+Shift+S**, choose **Full Screen**, come back, click the box and press **Ctrl+V**.
- **From OBS** takes the picture for you, after a [one-time setup](#from-obs).
- **Pick the Game Window** works in Chrome or Edge, not inside OBS. If the picture is black, set the game to Borderless.

The **▾** beside the button has sample cockpits, **Load My Own Screenshot**, **No Background** and **Change How You Capture**.

### From OBS

This lets Stay On Target ask OBS for a picture, through a part of OBS called its WebSocket server. Set it up once:

1. In OBS's top menu, open **Tools → WebSocket Server Settings** and tick **Enable WebSocket server** (1).
2. Press **Show Connect Info** (2) and press **Copy** beside **Server Password**. Close that small window and press **Apply** (3). Don't show the password on stream: anyone with it can control OBS.
3. In Stay On Target, press **Capture Cockpit** and choose **From OBS**. Paste the password, check the **Port** (4455 unless you changed it) and press **Connect**.
4. Pick the source that shows your game, start the capture and switch to the game. It takes the picture after 5 seconds.

<p align="center"><img src="../setup/obs-websocket-settings.png" width="560" alt="WebSocket Server Settings in OBS: Enable WebSocket server ticked, marked 1; Show Connect Info, marked 2; Apply, marked 3"></p>

The dialog in Stay On Target lists the same steps:

<p align="center"><img src="../setup/capture-from-obs.png" width="400" alt="Capture Your Cockpit with From OBS chosen and OBS not answering: the five steps, Port 4455, Cancel and Try Again"></p>

After that it takes one click. The picture matches your stream, with the game where your scene puts it.

- **Live View** (in the **▾** menu, or **L**) shows the game moving behind the editor. It pauses while OBS records or streams.
- **Remember the Password on This PC** is on by default. Anyone with the password can control OBS, and other local pages can read it, so turn it off on a shared PC. It is never in a profile file.

## Keep-Clear Zones

In the **▾** menu, choose **Draw Keep-Clear Zones** and drag a box over each screen you want to keep readable. A widget that covers one gets a dashed outline. Zones show only in the editor, and each profile has its own.

A ship layout brings that cockpit's zones along, hidden. **Show Keep-Clear Zones** in the same menu shows them. They follow your Field of View. Check them again after you change aspect ratio.

## Field of View

Ship layouts are made for a Star Citizen Field of View (FOV) of 100. With another one, the cockpit looks larger or smaller, so the layout has to move. In **Settings › Field of View**:

- **Follow Star Citizen** reads the number from the game and follows changes. It is on if you set up with **Use My Star Citizen Bindings**. It needs Stay On Target Link or In-Game.
- **Field of View** sets it by hand: the same number as in Star Citizen's options. Setting it turns **Follow Star Citizen** off. The box is empty until it is set, and layouts stay at 100.
- **Game Screen** is the shape of the screen you play on. It starts as the shape of the screen Stay On Target is on. Change it if you edit or stream on another shape, for example with an upright OBS source.
- **Cockpit Height** moves the layout up or down. Use it when the dash still sits higher or lower than the layout expects, for example with head tracking.

Ship layouts, their keep-clear zones and the Status Overlays bars move. Above 100 the bars also get smaller, to stay off the game's own readouts. Widgets keep their size, and ones you moved yourself stay where they are.

## Sample backgrounds

The OBS downloads have a `Background Images for Edit Mode` folder with 16:9 and 21:9 cockpits. The Full download adds the ships. To use your own, save it there as `16by9.jpg`, `21by9.jpg` or `32by9.jpg`.

<!-- /obs-only -->
## Review a flight

**Review** in the toolbar (or **H**) shows where each stick, throttle and pedal spent its time since the page opened. Bright corners are sticks held at their stops. It also says when an axis leans to one side. **Reset** (or **R**) starts again.
