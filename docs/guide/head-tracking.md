[← Guide](../../README.md#guide)

# Head tracking: Stay on the Dash (Experimental)

If you look around with head tracking, your widgets normally move with your view. **Stay on the Dash** keeps them in their place on the cockpit's dash instead. It works in [Stay On Target In-Game](in-game.md) and in the [OBS version](#in-obs), and it is off until you turn it on.

## Let the app walk you through it

Turn on **Stay on the Dash** under **Settings → Experimental Features**. Two things under the switch help you from there:

- **A line that says what is going on.** Green: it follows your head. Yellow: something is wrong, and what to do about it, such as **OpenTrack is open, but sends nothing yet. Press Start in it.**
- **Set Up Your Tracker.** Pick **Beam**, **Tobii** or **OpenTrack** and follow the steps. Each step it can check gets a tick by itself. Some it can't check, such as the game's **Disable While Seated**, and it says so.

The rest of this page has the same steps with more detail, and what to try when they don't work.

## What works today

Stay on the Dash follows the angles your tracker hands to the game, in the place where [OpenTrack](https://github.com/opentrack/opentrack) leaves them. Beam's own connection leaves them there too. Other trackers have to reach Star Citizen through OpenTrack.

| Tracker | Works? | How |
|---|---|---|
| **Beam Eye Tracker** | Yes, flown by one pilot on one PC | [With Beam's own connection](#beam-eye-tracker), no OpenTrack needed |
| **Tobii Eye Tracker 5** | Yes, flown on one PC | [Through Tobii Game Hub and OpenTrack](#tobii-eye-tracker) |
| **TrackIR** | No. With a webcam as well, it should work; not tried | [Why, and what you can do](#trackir) |
| A webcam or another tracker OpenTrack lists | Should work. Not tried | As [Beam through OpenTrack](#hand-the-game-to-opentrack), from step 4, with your own **Input** |

Free look, zoom and leaning move your view without turning your head, so the widgets don't follow those. Tilting your head counts only if the game tilts your view too: with its seat roll option set to No, the widgets stay level.

## Beam Eye Tracker

One pilot has flown it, with Beam's own game connection and no OpenTrack: the widgets followed their head. That is one PC, so [tell us](https://github.com/Adobe-Wan/stay-on-target/issues) how it goes on yours.

**You need:** Beam Eye Tracker 2.6.4 or newer, [Stay On Target In-Game](in-game.md#install) 3.3 or newer, set up and running, and Star Citizen in **Borderless**, with head tracking already working in the game. If it isn't yet, follow [Beam's Star Citizen guide](https://beam.eyeware.tech/games/star-citizen/) first.

**To get out of it quickly, also live:** **Ctrl+Alt+H** hides the widgets, and turning **Stay on the Dash** off puts them back where they always were.

### With Beam's own connection

1. In Beam, open **General → Game Connection**. Keep **Head Tracking Device Emulation**, and set **Driver** to **Compatibility**. That is what our test pilot flew, and Beam says it uses the same interface as OpenTrack.
2. Start Beam's Tracker, then Star Citizen, and sit in your ship. Turn your head: the view turns.
3. Press **Ctrl+Alt+E**, open **Settings → Experimental Features** and turn on **Stay on the Dash**. The line under it starts with **Following your head**.
4. Set your **Field of View** in Settings, or let it follow Star Citizen's.
5. Close the editor and look around. The widgets stay on the dash.

**If the widgets wiggle while you turn your head,** as they did a little for our test pilot:

- **Timing.** If they move before the dash, raise **Timing** under the switch. If they trail behind, lower it. Go in steps of 10. **Set Timing for Me** does it for you. It didn't work with Beam in that first flight, on 3.3.0: it said the head was barely moving. 3.3.1 is made to follow views that swing far and fast, or that hold still and then snap. Nobody has tried that with a real Beam yet, so if it says **Timing Not Changed**, set **Timing** by hand.
- **Leaning and tilt.** The widgets follow turning only. In Beam's **Immersive Camera → Show Advanced Controls**, turn down how far **X**, **Y**, **Z** and **Roll** move the view. We haven't checked what Beam calls each control.

**On and off:** Stay On Target can't always see whether head tracking is on in the game. So leave it on in Star Citizen, and bind Beam's **Pause to Center** under **General → Hotkeys**: it points your view forward, and the widgets with it. To center, use Beam's **Recenter Tracking (while held)**. Not flown yet.

**If the line says nothing comes from a head tracker yet, or that Beam sends nothing:** set **Driver** to **Compatibility**, then start Star Citizen again. With **Optimized**, Beam uses an interface of its own, which Stay on the Dash probably can't read: nobody has tried it. Still nothing? Send us a picture of Beam's **General → Game Connection** page and your Beam version, and use OpenTrack for now, below.

### Hand the game to OpenTrack

For pilots who fly Beam through OpenTrack anyway, or when Beam's own connection doesn't work for Stay on the Dash. Not tried with a real Beam: the steps are from [Beam's own OpenTrack guide](https://beam.eyeware.tech/opentrack/). You also need [OpenTrack](https://github.com/opentrack/opentrack/releases), and it takes about 15 minutes. Start Beam with its Tracker on, then OpenTrack, then Star Citizen, then Stay On Target In-Game.

If you already fly this way, check steps 1, 4 and 5 and go on. Step 1 is a must: with Beam and OpenTrack both sending, the view and the widgets may jump.

1. In Beam, open **General → Game Connection** and select **Through OpenTrack Application**. Beam then stops sending to the game itself.
2. In Beam's **Immersive Camera**, click the purple profile name in the middle column, top right (**Default Profile** on a fresh install), and select **Default Profile for OpenTrack**. It leaves the smoothing and the range to OpenTrack, so your view may turn less far than you're used to. Widen it later in OpenTrack's **Mapping**.
3. Install OpenTrack and open it.
4. In OpenTrack, set **Input** to **Eyeware Beam** and **Output** to **freetrack 2.0 Enhanced**.
5. Open **Options → Output**. Under **Axis assignment**, in the rows **X**, **Y** and **Z**, set the **Source** dropdown to **Disabled**. Your view then turns but doesn't lean. The widgets can't follow leaning, so with it on they slide off their spot. Set **Roll** to **Disabled** too, and press **OK**: tilting your head isn't tested yet, and this way neither the view nor the widgets tilt.
6. Press **Start**. The pink octopus follows your head, and the numbers under **Game data** change. Beam's Tracker has to be on. OpenTrack takes where you look at that moment as straight ahead, so center again once you sit as you fly (step 8).
7. In Star Citizen, open **Options → Comms, FOIP, VR & Head Tracking**. Set **Head Tracking - General - Source** to **TrackIR**, **Head Tracking - General - Toggle - Enabled** to **Yes**, and **Head Tracking - General - Toggle - Disable While Seated** to **No**. OpenTrack reaches the game as TrackIR.

Sit in your ship and turn your head: the view turns. If it doesn't, fix that first, with [Beam's help page](https://beam.eyeware.tech/support/).

### One key to center, one key for on and off

Stay On Target sees a change in the game's options, but can only count presses of the game's key, and can miss one. So leave head tracking on in Star Citizen, and use OpenTrack's keys: they move the game's view and your widgets together.

8. In OpenTrack's **Options → Shortcuts**, bind **Center**. Beam says to give its own **General → Hotkeys → Recenter Tracking (while held)** the same key, so both center together. Sit as you fly, hold the key, look at the dot Beam shows, and let go.
9. In the same list, bind the row named exactly **Zero**. It turns your view and your widgets forward until you press it again. Use it as your on and off switch. Not **Toggle**, which freezes the view where it is, and not the rows that say **while held**.

Pick keys or buttons Star Citizen doesn't use. Beam's own Alt+C and Alt+X may clash with the game, as Beam's guide says.

### Turn on Stay on the Dash

10. Press **Ctrl+Alt+E**, open **Settings → Experimental Features** and turn on **Stay on the Dash**. The line under it starts with **Following your head**.
11. Set your **Field of View** in Settings, or let it follow Star Citizen's.
12. Sit in your ship, parked, and press **Set Timing for Me**. The editor closes, and a note at the top of the screen says when to turn your head left and right, for about 10 seconds. Then it says what **Timing** was set to, or what to change before you try again.

### How to know it worked

Turn your head slowly, then quickly. The widgets stay on the dash like stickers. They may be a little off while you turn fast. Where your eyes look counts too, if Beam mixes it into the view: the widgets follow it like a head turn.

- **They move before the dash:** raise **Timing**. **They trail behind:** lower it.
- **They slide off as you lean, or tilt the wrong way:** step 5 isn't set.

### If it doesn't work

| What you see | Try |
|---|---|
| The line says nothing comes from a head tracker yet, or that OpenTrack sends nothing | Press **Start** in OpenTrack, and check that **Output** is **freetrack 2.0 Enhanced** |
| **Eyeware Beam** isn't in OpenTrack's **Input** list | Update OpenTrack. Beam's help page also names the Microsoft Visual Studio Redistributables it needs, x86 first, then x64 |
| The octopus moves, the game's view doesn't | Step 7. Then close and start Star Citizen again, with OpenTrack already started |
| The view turns twice as far, or jumps | Beam is still sending too: step 1 |
| Widgets turn, the view doesn't, or the other way round | Head tracking is off in the game. Turn it on there, then turn **Stay on the Dash** off and on |
| The line says Star Citizen follows your Tobii directly | The game reads the Tobii itself, which Stay on the Dash can't follow. Set **Head Tracking - General - Source** to **TrackIR** |
| Widgets turn the wrong way | Tell us, with your OpenTrack **Options → Output** page. Until then, turn **Stay on the Dash** off |
| **Set Timing for Me** says **Timing Not Changed**, or that your head barely moved | Update to 3.3.1 or newer. The message says what was missing. If it still can't tell, leave **Timing** at 65 and adjust it by hand |
| OpenTrack closes or crashes while you fly | The widgets go back to their usual place within about a second, and stay there. Start OpenTrack again when you can |

### Go back

Turn **Stay on the Dash** off: your widgets sit where they did before, and nothing is read. To undo the rest, set **X**, **Y**, **Z** and **Roll** back to their own names in OpenTrack's **Options → Output**. In Beam, select **Head Tracking Device Emulation** under **General → Game Connection** and your old profile, and close OpenTrack.

## Tobii Eye Tracker

Flown with an Eye Tracker 5 on one PC. The Tracker 6 isn't tried.

**You need:** Tobii Experience and Tobii Game Hub 4.0 or newer, [OpenTrack](https://github.com/opentrack/opentrack/releases), Stay On Target In-Game 3.3 or newer, and Star Citizen in **Borderless**.

Star Citizen can read a Tobii by itself. Stay on the Dash can't follow that: the game mixes in where your eyes look, and nothing on your PC says the result. So go through OpenTrack.

1. Follow [Tobii's OpenTrack guide](https://help.tobii.com/hc/en-us/articles/28217654574865-How-to-do-Opentrack-setup-for-Tobii-Game-Hub). In short: in OpenTrack, set **Input** to **UDP over network**, **Output** to **freetrack 2.0 Enhanced**, leave **Filter** empty, and untick **Center at startup** in **Options**. The port is **4242** on both sides unless you changed it.
2. Don't pick **Tobii Eye Tracker** as OpenTrack's **Input**. Tobii's guide says it turns off Game Hub's features, and it crashed OpenTrack on our test PC.
3. Go on with [Beam's OpenTrack steps](#hand-the-game-to-opentrack) from step 5: leaning and tilt off, **Start**, the game's **Source** on **TrackIR**, the two keys, and Stay on the Dash.

**Go back:** turn **Stay on the Dash** off. To fly Tobii the game's own way again, close OpenTrack and set **Head Tracking - General - Source** back to **Tobii** in Star Citizen.

## TrackIR

**Stay on the Dash doesn't work with TrackIR today.** Stay on the Dash reads your head's angles where OpenTrack leaves them, and TrackIR's software doesn't put them there. It hands them straight to the game, and [OpenTrack's maintainer has said](https://github.com/opentrack/opentrack/discussions/1422) it won't support TrackIR cameras. TrackIR has its own interface for programs like ours. Stay On Target doesn't use it yet, and we don't know if it works while the game is using it too.

You can leave **Stay on the Dash** off: everything else in Stay On Target works as before.

### If you also have a webcam

OpenTrack can follow your face with a normal webcam, and Stay on the Dash follows OpenTrack. **Nobody has tried this with Stay On Target yet.** Your webcam does the tracking then, not your TrackIR.

1. Close TrackIR's software, so that only one program sends your head to the game.
2. In OpenTrack, set **Input** to **NeuralNet Tracker**. Open its settings beside it and pick your webcam.
3. Set **Output** to **freetrack 2.0 Enhanced**.
4. Go on with [Beam's OpenTrack steps](#hand-the-game-to-opentrack) from step 5: leaning and tilt off, **Start**, the game's **Source** on **TrackIR** (that is what the game calls OpenTrack too), the two keys, and Stay on the Dash.

**Go back:** turn **Stay on the Dash** off, close OpenTrack and start TrackIR's software again.

If you fly TrackIR and want this, [tell us](https://github.com/Adobe-Wan/stay-on-target/issues), so we know how many pilots need it.

## In OBS

The [OBS version](obs.md) has Stay on the Dash too, so your viewers see the widgets on the dash with a normal **Game Capture**. Nobody has tried it with a real tracker yet.

1. Get your tracker working in the game first, with the steps above.
2. Turn on [Ship Detection](ship-detection.md) and open `StayOnTarget-Link.exe`. Link reads your head's angles for the overlay, because a page in OBS can't. It has to be the newest one.
3. In the overlay's editor, turn on **Stay on the Dash** under **Settings → Experimental Features**, and follow **Set Up Your Tracker** until its steps are ticked.
4. Set **Timing** by eye. Close the editor, record a few seconds while you turn your head, and watch the recording. If the widgets move before the dash, raise **Timing**. If they trail behind, lower it. OBS adds its own delays, so the number isn't the one you use in In-Game, and **Set Timing for Me** is in In-Game only.

**Do you fly with In-Game too?** Show one of them on stream, not both: this one with a Game Capture, or In-Game with a Display Capture, below.

## Show In-Game on stream

The In-Game overlay is its own window over the game. A **Game Capture** source in OBS records the game alone, so your viewers wouldn't see the widgets. None of this is tried in OBS yet.

**Use a Display Capture.** It records the whole monitor, as your eyes see it: the game, with the widgets on the dash.

1. In OBS, under **Sources**, press **+**, choose **Display Capture**, and pick the monitor Star Citizen is on. OBS takes one Display Capture per monitor: if you already have one, choose **Add Existing**.
2. Hide your **Game Capture** in that scene: click its eye.
3. **Hide `StayOnTarget.html` too**, if you use the OBS version. Otherwise viewers see your inputs twice: once on the dash, and once fixed to the screen. Click its eye. You don't have to remove it.

What a Display Capture shows that a Game Capture doesn't:

- Everything else on that monitor: notifications, a chat window you drag over, the desktop when you Alt+Tab. Turn on Windows' **Do Not Disturb**, and keep other windows on another monitor.
- The editor, when you press **Ctrl+Alt+E**, and the notes Stay On Target shows at the top of the screen.
- What other apps draw on that monitor, such as the dot Beam shows while you recenter.
- **Ctrl+Alt+H** hides the widgets for your viewers too.

**Before you go live:** center once you sit as you fly, and look at OBS's preview: the widgets are there once, and they stay on the dash as you turn your head. If the preview isn't right, show your Game Capture and `StayOnTarget.html` again, hide the Display Capture, and turn **Stay on the Dash** off. That is your stream as it was.

**The easier way** is the [OBS version](#in-obs) with a Game Capture: nothing else on your monitor can end up on stream.

## Good to know

- **What it reads.** Only while the switch is on: which way your head points, from Beam Eye Tracker or OpenTrack on this PC; which tracker program is open (Beam, Tobii Game Hub, OpenTrack or TrackIR); whether you press your Star Citizen key or button for head tracking on and off; and four head tracking settings in the game's options file: whether head tracking is on, its Source, and whether the seat's roll and position offset are on. **Set Timing for Me** also looks at small pictures of the screen the overlay is on, for up to 20 seconds, only while Star Citizen is in front. It compares each one with the one before, and saves and sends nothing. More in [Privacy](privacy.md).
- **Hull and Shield** and **Quantum Travel** turn with the cockpit too. Speed Wall Indicators stay at the edges of the screen. In Edit Mode nothing turns.
- **The game reads your Tobii itself?** Then it doesn't use the angles this app reads, so the widgets stay put and the line says why.
- **The game's own on and off key.** If you do use it, the widgets count its presses, once your [bindings come from the game](bindings.md#bindings-from-star-citizen). Until then it is Numpad /, the game's own. If they end up opposite, turn **Stay on the Dash** off and on.
- **The game's own recenter key** is for everything "except TrackIR", as the game's key list says, and OpenTrack reaches the game as TrackIR. So center in OpenTrack.
- **Each ship sits a little differently.** The timing and the tilt were fitted in one cockpit on one PC. In another ship the widgets may sit a little off while you look far to the side.
