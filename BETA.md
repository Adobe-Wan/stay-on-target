# Stay On Target 2.0 Beta: tester guide

Thanks for trying this before anyone else. Stay On Target shows your sticks, throttle and pedals on your stream, then shows you what your hands and feet did when you watch it back. This beta is the 2.0 editor: templates, a floating Theme window, Capture Cockpit, and Keep-Clear Zones that warn you when a widget covers an MFD or the radar.

It takes about 15 minutes. You need Windows, OBS Studio and whatever you fly with (keyboard and mouse is fine).

## Install (5 minutes)
1. Download from the [v2.0.0-beta.2 release page](https://github.com/Adobe-Wan/stay-on-target/releases/tag/v2.0.0-beta.2): `StayOnTarget.zip` (Lite) or `StayOnTarget-Full.zip` (adds a cockpit screenshot of every ship). Right-click it and choose **Extract All…**. Put the folder somewhere it can stay, such as `Documents\Stay On Target`.
2. In OBS, add a **Browser** source. Tick **Local file** and pick `StayOnTarget.html` in that folder.
3. Set **Width** and **Height** to your canvas size (usually 1920 × 1080). Tick **Use custom frame rate** and set **60**. Leave **Shutdown source when not visible** unticked.
4. Right-click the source and choose **Interact**. The welcome opens.
5. Pick every input you fly with and press **Set Up These Inputs**, or press **Start With a Ship Layout** and pick your ship. Then **Bind Inputs**: move the control each step asks for, check what it found, and press **Use This** or **Try Again**. At the end, **Check Your Bindings** offers **Done** (place the widgets yourself) or **Start From a Ship Layout** (your bound widgets move into your ship's layout).

The README's **Set up in OBS** has pictures of each step, and **Capture your cockpit** shows where OBS keeps its WebSocket port and password.

Already used an older version? Remove the Browser source and add it again: OBS keeps the old page otherwise.

## Six things to try
1. **Set up from scratch.** Did the welcome and the binding steps make sense without reading anything?
2. **Capture Cockpit.** Press it and pick a way: **From OBS** (needs OBS's WebSocket server, see the README), **Pick the Game Window** (in Chrome or Edge) or **Paste a Screenshot**. Your cockpit should end up behind the editor, and Stay On Target may offer the layout for the ship it recognizes.
3. **Ship Layouts.** Press **Ship Layouts** (S), pick your ship and a Look. Do the widgets sit clear of your MFDs and radar?
4. **Keep-Clear Zones.** Open the arrow beside Capture Cockpit, choose **Draw Keep-Clear Zones**, and box in your MFDs and radar. Drag a widget onto one: it should get a dashed outline.
5. **Theme.** Press **Theme** (or T) and recolor everything, then only one widget.
6. **Fly for ten minutes, then open Review.** Does the heatmap match how you think you fly?

## Tell us what happened
- **Quick thoughts, screenshots, "this confused me":** post in the Discord channel: https://discord.gg/TSrKTfAav
- **Something broken that needs fixing:** **Help → Send Feedback** opens a short form with your version already filled in (it needs a GitHub account that can see this repository; while it is private, ask AdobeWan to add you, or post in Discord instead). Inside OBS it gives you the link to paste into your browser.

Please include your version and build (top of Help, for example `2.0.0-beta.2 · build b1a3ea`), what you fly with, and the ship if it's about a ship layout. The form asks for each.

## Known issues (no need to report these)
- **An orange ! on a widget** (editor only) means it isn't bound yet, or its device hasn't been seen since the page opened. Browsers hide a controller until you use it: press a button or move it once.
- **Keep-Clear Zones follow the window, not the cockpit.** After changing aspect ratio or field of view, check the boxes again.
- **Widgets stop moving while the game is in front.** That's an OBS setting. The README section "Inputs freeze while the game is in front" has the fix.
- **At most four controllers.** OBS's browser shows the overlay up to four game controllers.
- **Switching profiles clears Review** for that session.

## Keep your layout
Before you update to a later beta, open **Profile → Download profile.js** and save it next to `StayOnTarget.html`. Never send anyone your `profile.js`. To share a layout, use **Download .json** instead.
