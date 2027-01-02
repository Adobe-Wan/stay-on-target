[← Guide](../../README.md#guide)

# Head tracking: Stay on the Dash (Experimental)

When you look around with head tracking, your widgets normally move with your view. **Stay on the Dash** keeps them in place on your cockpit's dash, like stickers. It works in [In-Game](in-game.md) and in [OBS](#in-obs), and it is off until you turn it on.

> **Warning: it costs FPS.** Moving the overlay with your view takes some of the game's frames, most while you turn your head. On the one PC measured so far, with the game at about 200 FPS, In-Game took about 4 FPS with the head still and 18 while turning. Yours will differ, and it isn't measured in OBS. If the game feels slower, turn **Stay on the Dash** off.

## Does it work with my tracker?

| Tracker | Works? | Go to |
|---|---|---|
| **Beam Eye Tracker** | Yes. One pilot has flown it | [Beam](#beam-eye-tracker) |
| **Tobii Eye Tracker 5** | Yes, with the free app OpenTrack. Flown on one PC | [Tobii](#tobii-eye-tracker) |
| **TrackIR** | No | [Why, and what you can do](#trackir) |
| A webcam, or another tracker OpenTrack lists | Should work. Not tried | [OpenTrack](#hand-the-game-to-opentrack) |

[OpenTrack](https://github.com/opentrack/opentrack/releases) is a free program that takes your head's movement from a tracker and hands it to games.

## Set it up

**Before you start:** head tracking already turns your view in Star Citizen, and the game runs in **Borderless**.

1. Open the editor: **Ctrl+Alt+E** in In-Game. In OBS, [three more things](#in-obs) come first.
2. Open **Settings → Experimental Features** and turn on **Stay on the Dash**.
3. Under it, in **Set Up Your Tracker**, pick **Beam**, **Tobii** or **OpenTrack**.
4. Follow the steps there. Each one the app can check gets a tick by itself.
5. Close the editor and look around. The widgets stay on the dash.

<p align="center"><img src="../setup/setup-head-tracking.png" width="320" alt="Stay on the Dash turned on in Settings, with a line that says nothing comes from a tracker yet, and Set Up Your Tracker with Beam picked and its numbered steps"></p>

**The line under the switch tells you what is going on.** Green means it follows your head. Yellow means something is missing, and it says what to do.

**To stop at any time,** turn **Stay on the Dash** off. Your widgets go back to where they were. In In-Game, **Ctrl+Alt+H** hides them at once.

The rest of this page has the same steps in more detail, and help for when they don't work.

## Beam Eye Tracker

**You need** Beam 2.6.4 or newer. If it doesn't turn your view in the game yet, follow [Beam's Star Citizen guide](https://beam.eyeware.tech/games/star-citizen/) first.

1. In Beam, open **General → Game Connection**. Keep **Head Tracking Device Emulation**, and set **Driver** to **Compatibility**.
2. Start Beam's Tracker, then Star Citizen, and sit in your ship. Turn your head: the view turns.
3. Turn on **Stay on the Dash**, as [above](#set-it-up). The line under it starts with **Following your head**.
4. Set your **Field of View** in Settings to the number you use in the game, or turn on **Follow Star Citizen** there.

**To center your view,** use Beam's **Recenter Tracking (while held)**. **To switch head tracking on and off,** leave it on in Star Citizen and give Beam's **Pause to Center** a key, under **General → Hotkeys**. It turns your view and the widgets forward together. Not flown yet.

**Beam sends nothing?** Check that **Driver** is on **Compatibility**, not Optimized, and start Star Citizen again. Still nothing? [Send us](https://github.com/Adobe-Wan/stay-on-target/issues) your Beam version and a picture of its **Game Connection** page. Until then, [use OpenTrack](#hand-the-game-to-opentrack).

## Tobii Eye Tracker

**You need** Tobii Experience, Tobii Game Hub 4.0 or newer, and [OpenTrack](https://github.com/opentrack/opentrack/releases). Star Citizen can also read a Tobii by itself, but Stay on the Dash can't follow that.

1. Open Tobii Game Hub, and keep it open while you fly.
2. In OpenTrack, set **Input** to **UDP over network**. Its port is **4242**. Don't pick **Tobii Eye Tracker**: it crashed OpenTrack on our test PC.
3. Set **Output** to **freetrack 2.0 Enhanced**, and leave **Filter** empty.
4. In **Options**, untick **Center at startup**.
5. Go on with [OpenTrack](#hand-the-game-to-opentrack), step 2.

[Tobii's own OpenTrack guide](https://help.tobii.com/hc/en-us/articles/28217654574865-How-to-do-Opentrack-setup-for-Tobii-Game-Hub) has pictures of steps 1 to 4.

**To go back:** close OpenTrack, and in Star Citizen set **Head Tracking - General - Source** to **Tobii**. The Eye Tracker 6 isn't tried.

## Hand the game to OpenTrack

For Tobii, a webcam, and Beam when its own connection doesn't work. It takes about 15 minutes, once.

1. In OpenTrack, set **Input** to your tracker and **Output** to **freetrack 2.0 Enhanced**.
2. Open **Options → Output**. In the rows **X**, **Y**, **Z** and **Roll**, set **Source** to **Disabled**, and press **OK**. Your view then turns, but doesn't lean or tilt. The widgets can't follow leaning.
3. Press **Start**. The pink octopus follows your head.
4. In Star Citizen, open **Options → Comms, FOIP, VR & Head Tracking** and set:
   - **Head Tracking - General - Source** to **TrackIR**. That is what the game calls OpenTrack too.
   - **Head Tracking - General - Toggle - Enabled** to **Yes**.
   - **Head Tracking - General - Toggle - Disable While Seated** to **No**.
5. Sit in your ship and turn your head: the view turns. If it doesn't, close Star Citizen and start it again, with OpenTrack already started.
6. Turn on **Stay on the Dash**, as [above](#set-it-up).

**With Beam, do this first:** in Beam, open **General → Game Connection** and select **Through OpenTrack Application**. Otherwise both send to the game, and the view may jump. In **Immersive Camera**, choose the profile **Default Profile for OpenTrack**. Then set OpenTrack's **Input** to **Eyeware Beam**. These steps are from [Beam's OpenTrack guide](https://beam.eyeware.tech/opentrack/) and not tried with a real Beam.

**To go back:** turn **Stay on the Dash** off and close OpenTrack. In Beam, select **Head Tracking Device Emulation** again, with your old profile. If you use OpenTrack for other games, set the four rows in **Options → Output** back to their own names.

### One key to center, one key for on and off

Leave head tracking on in Star Citizen, and use OpenTrack's keys instead of the game's. They move your view and your widgets together. In OpenTrack's **Options → Shortcuts**:

- **Center:** sit as you fly, look straight ahead and press it. With Beam, give its **Recenter Tracking (while held)** the same key.
- **Zero:** your on and off switch. It turns the view forward until you press it again. Don't use **Toggle**, which freezes the view where it is.

Pick keys Star Citizen doesn't use.

## When the widgets don't stay put

Turn your head slowly, then quickly. A little off while you turn fast is normal.

| What you see | Try |
|---|---|
| They move before the dash | Raise **Timing**, under the switch, in steps of 10 |
| They trail behind the dash | Lower **Timing** |
| They slide off when you lean or tilt | OpenTrack: step 2 above. Beam: in **Immersive Camera → Show Advanced Controls**, turn down **X**, **Y**, **Z** and **Roll** |
| They turn, but the view doesn't, or the other way round | Turn head tracking on in the game, then turn **Stay on the Dash** off and on |
| They turn the wrong way | Turn **Stay on the Dash** off, and [tell us](https://github.com/Adobe-Wan/stay-on-target/issues), with a picture of OpenTrack's **Options → Output** |
| The view turns twice as far, or jumps | Two programs send to the game. With Beam, select **Through OpenTrack Application** |
| The octopus moves, but the game's view doesn't | Check step 4 above, then start Star Citizen again |
| The line says OpenTrack sends nothing | Press **Start** in it, and check that **Output** is **freetrack 2.0 Enhanced** |
| The line says Star Citizen follows your Tobii directly | Set **Head Tracking - General - Source** to **TrackIR** |
| **Eyeware Beam** isn't in OpenTrack's **Input** list | Update OpenTrack, then see [Beam's help page](https://beam.eyeware.tech/support/) |
| OpenTrack closed while you fly | The widgets go back to their usual place within a second. Start it again when you can |

**Set Timing for Me** finds the number for you, in In-Game only. Sit in your ship, parked, and press it. The editor closes, and a note says when to turn your head left and right, for about 10 seconds. If it says **Timing Not Changed**, set **Timing** by hand, starting at 65. It isn't tried with a real Beam since it was improved in 3.3.1.

## TrackIR

**Stay on the Dash doesn't work with TrackIR today.** TrackIR's software hands your head's movement straight to the game, where Stay On Target can't read it, and [OpenTrack doesn't support TrackIR cameras](https://github.com/opentrack/opentrack/discussions/1422). Leave **Stay on the Dash** off. Everything else works as before.

If you fly TrackIR and want this, [tell us](https://github.com/Adobe-Wan/stay-on-target/issues), so we know how many pilots need it.

**Do you have a webcam?** OpenTrack can follow your face with it instead. Nobody has tried this with Stay On Target yet.

1. Close TrackIR's software.
2. In OpenTrack, set **Input** to **NeuralNet Tracker**, and pick your webcam in the settings beside it.
3. Set **Output** to **freetrack 2.0 Enhanced**.
4. Go on with [OpenTrack](#hand-the-game-to-opentrack), step 2.

**To go back:** close OpenTrack and start TrackIR's software again.

## In OBS

The [OBS version](obs.md) can keep the widgets on the dash for your viewers, with a normal **Game Capture**. Nobody has tried it with a real tracker yet.

1. Get your tracker working in the game, with the steps above.
2. Turn on [Ship Detection](ship-detection.md#turn-it-on) and keep the newest `StayOnTarget-Link.exe` running. It reads your head's movement for the overlay.
3. In OBS, open **Interact**, press **E**, and [set it up](#set-it-up).
4. Set **Timing** by eye: close the editor, record a few seconds while you turn your head, and watch the recording. Then use the [table above](#when-the-widgets-dont-stay-put). The number differs from the one in In-Game, because OBS adds a delay of its own.

**Do you use In-Game too?** Show only one of them on stream.

## Show In-Game on stream

A **Game Capture** in OBS records only the game, so it leaves the In-Game overlay out. The easier way is the [OBS version](#in-obs). To show In-Game itself, record the whole monitor. This isn't tried in OBS yet.

1. In OBS, under **Sources**, press **+**, choose **Display Capture**, and pick the monitor Star Citizen is on.
2. Click the eye beside your **Game Capture** to hide it.
3. Hide **StayOnTarget.html** the same way, if you have it. Otherwise viewers see your inputs twice.
4. Look at the picture in OBS while you turn your head: the widgets are there once, and stay on the dash.

**Viewers then see everything on that monitor:** notifications, other windows, the desktop, and the editor when you open it. Turn on **Do Not Disturb** in Windows first.

## Good to know

- **What it reads.** Only while the switch is on: which way your head points, from Beam Eye Tracker or OpenTrack on this PC; which tracker program is open (Beam, Tobii Game Hub, OpenTrack or TrackIR); whether you press your Star Citizen key or button for head tracking on and off; and four head tracking settings in the game's options file: whether head tracking is on, its Source, and whether the seat's roll and position offset are on. **Set Timing for Me** also looks at small pictures of the screen the overlay is on, for up to 20 seconds, only while Star Citizen is in front. It compares each one with the one before, and saves and sends nothing. More in [Privacy](privacy.md).
- **What turns with the cockpit:** your widgets, Hull and Shield, and Quantum Travel. Speed Wall Indicators stay at the edges of the screen. In Edit Mode nothing turns.
- **What the widgets don't follow:** free look, zoom and leaning, because your head doesn't turn. They tilt only if the game tilts your view too.
- **The game's own key for on and off** works once your [bindings come from the game](bindings.md#bindings-from-star-citizen). Until then it is Numpad /. If the widgets and the view end up opposite, turn **Stay on the Dash** off and on.
- **The game's own recenter key** doesn't work with OpenTrack. Center in OpenTrack.
- **Each ship sits a little differently.** The widgets may be a little off in some ships while you look far to the side.
