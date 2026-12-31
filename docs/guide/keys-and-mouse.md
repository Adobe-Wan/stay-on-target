[← Guide](../../README.md#guide)

# Keys and mouse

## Show a key

1. Press **+ Add** and choose **Button/Key**.
2. Press the key. It becomes a keycap, bound and named.

**Add W, A, S and D Keys** in the same step adds all four, laid out like a keyboard.

The keyboard and mouse setup shows your flight keys on the Strafe, Throttle and Roll widgets. **Show Keys As** in the Theme window (**T**) switches them to keycaps and back.

![Dials, W A S D keycaps with W held, and the Circle, Pill and Rounded Square shapes](../keys-and-dials.png)

## Keys while you fly, in OBS

While you play, Windows sends your keys to the game, not to OBS. So on its own, OBS lights your keycaps only while its **Interact** window is in front. To light them while you fly:

1. [Turn on Ship Detection](ship-detection.md#turn-it-on), with the helper app Stay On Target Link.
2. Fly. Your keys light up: **Show Keys While You Fly** is on by default.

Did you add the overlay to OBS by hand? The source must have **Local file** ticked.

Or use [Stay On Target In-Game](in-game.md), where it works by itself.

Both check only the keys your widgets show, and only while Star Citizen is in front, so typing on your desktop lights nothing. Neither is confirmed on every PC yet. Sticks and pedals don't need any of this.

In OBS's Interact window, a Shift, Ctrl or Alt key always binds as the left one.

## Mouse movement

Your **Pitch / Yaw** widget shows whatever you fly with. Move the stick and it shows the stick. Fly with the mouse while the stick rests, and it switches to the mouse. Move the stick again and it switches back. You don't need a second widget, or a different layout for each.

If you fly with the mouse only, press **+ Add** and choose **Mouse**. The keyboard and mouse setup adds it for you. If you get a stick later, press **Add a Stick** on the same widget.

To keep a widget on one of them, set **Show** in its **Input** tab: your stick, or **Mouse**. If you use your Star Citizen bindings and took the mouse off pitch and yaw in the game, it stays on the stick by itself. Pitch and yaw on two separate controls, such as a stick and pedals, are two widgets. They follow the mouse together, and **Show** sets both.

Lifting the mouse to reach further is fine. A lifted mouse sends no movement, to the game or to the overlay. What the dot does in between is up to **Mouse Mode**, in the widget's **Input** tab:

- **Auto** follows the game's own mode. It starts in VJoy each time you take the pilot seat, and switches when you press your key for the game's **Cycle Mouse Mode**. The game has no key for that until you set one, and then it stays in VJoy. A press only counts inside the game, so clicking back onto the game from another window never switches the dot. To learn your key, it needs [Use My Star Citizen Bindings](bindings.md).
- **VJoy**, the game's default: the dot stays where you push it until you move it back.
- **Relative**: the dot shows how fast the mouse moves, and returns to center when it stops. Mouse widgets made before this choice existed use it.

Two settings help the dot match the game's own cursor:

- **Mouse Travel** is how much mouse movement takes the dot from center to edge. Push the mouse to the edge in the game, and change this until both get there together. It starts at 900, which matched the game's arrow on the PC it was measured on. Your mouse and the game's sensitivity settings can need another number.
- **Recenter Key** puts the dot back in the middle, and keeps it there while held.

The game doesn't share where its cursor is, so the dot is worked out from your mouse. It can still drift, for example after a menu. These keep it close:

- While you hold **Interact** (F) or free look (Z), the dot waits. If you use your Star Citizen bindings, it knows your own keys for them. A combination such as Alt+F, or a stick button, is not followed yet.
- With [Ship Detection](ship-detection.md) on, the mouse moves the dot only while you fly. It stays in the middle on foot, in gunner seats and while the ship is landed. The game's cursor still moves while you're landed, so at takeoff the dot goes to where that cursor is. Your stick always shows, landed or not.
- It starts from the middle when you leave the editor.

The dot shows what your hand does, so the game's **Mouse Deadzone** isn't applied, the same as with a stick's deadzone. The game's **Pilots Range** only changes how large its indicator is on screen, so it needs no matching here.

**While you fly:**

- **In-Game** follows the mouse by itself.
- **In OBS**, run [Stay On Target Link](ship-detection.md) with Ship Detection on, and turn on **Show Mouse While You Fly** in **Settings › Ship Detection**. Your Browser source must have **Local file** ticked. Without Link, a mouse-only widget moves only in OBS's Interact window, and one with a stick stays on the stick.

Both read how far the mouse moves only while Star Citizen is in front, and whether those few keys are down. So the dot stays still on your desktop. Neither is confirmed on real hardware yet.

## Editor shortcuts

These work when no button or field has focus. Click an empty part of the screen first.

| Key | What it does |
|---|---|
| E | Open or close the editor (In-Game: **Ctrl+Alt+E** opens it) |
| A | + Add |
| S | Ship Layouts |
| T | Theme window |
| X | Swap Instrument Panel and Projection |
| V | Show or hide the values on every widget |
| C | Capture Cockpit (OBS) |
| L | Live View (OBS, once capture is set up) |
| H / R | Show / reset the session heatmap |
| P | Hide or show the side panel and Layers |
| Shift+L | Open or close Layers |
| ? | Help |
| Arrows / Shift+Arrows | Nudge 1 px / 10 px |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Ctrl+A / Ctrl+D | Select all / duplicate |
| Ctrl+G / Ctrl+Shift+G | Group / ungroup |
| Ctrl+] / Ctrl+[ | Bring to front / send to back |
| F2 | Rename the selected widget |
| Delete | Remove the selection |
| Shift+F10 or right-click | Quick options |
| Shift while dragging | Keep to a straight line |
| Alt while dragging | Drag a copy |
| Ctrl while dragging | Move without snapping |
| Esc | One step back, down to nothing selected. **E** leaves the editor |
