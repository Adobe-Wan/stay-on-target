"""Follows the setup guide on a real Windows desktop, in the real OBS Studio, with the zip pilots download.

    python tests/tools/check-guide-on-windows.py <folder with the unzipped OBS download> <obs folder> <pictures folder> [automatic|hand]

It drags StayOnTarget.html from a File Explorer window onto OBS, presses Interact, and goes through setup with real mouse
clicks, the automatic way (with Link) or by hand. One picture per step lands in the pictures folder: look at them. Each step prints
ok or FAIL. .github/workflows/guide-check-windows.yml runs it on GitHub's own Windows PC, which has no sticks, no
Star Citizen and no graphics card. It moves the mouse and writes a stand-in controls file, so don't run it on a PC someone flies on.
Needs: pip install pywinauto pillow websocket-client
"""
import ctypes, json, os, subprocess, sys, time, urllib.request
from pathlib import Path
import websocket
from PIL import ImageGrab
from pywinauto import Desktop, mouse

pilot, obs, pics, way = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), Path(sys.argv[3]).resolve(), sys.argv[4]
pics.mkdir(parents=True, exist_ok=True)
ctypes.windll.user32.SetProcessDPIAware()
desk = Desktop(backend="uia")
bad = 0; count = 0
sys.stdout.reconfigure(encoding="utf-8")


def shot(name):
    global count
    count += 1
    ImageGrab.grab().save(pics / f"{way}-{count:02d}-{name}.png")


def step(name, test, seconds=20):
    """Waits until test() gives something, says so, takes a picture."""
    global bad
    end, got, why = time.time() + seconds, None, ""
    while time.time() < end:
        try:
            got = test()
            if got: break
        except Exception as e: why = f" ({type(e).__name__}: {str(e)[:160]})"
        time.sleep(0.5)
    print(("ok   " if got else "FAIL ") + name + ("" if got else why), flush=True)
    if not got: bad += 1
    time.sleep(0.8); shot("".join(c if c.isalnum() else "-" for c in name)[:50])
    return got


def middle(control):
    r = control.rectangle(); return ((r.left + r.right) // 2, (r.top + r.bottom) // 2)


def named(window, name, kinds=("Button",)):
    return next((c for k in kinds for c in window.descendants(control_type=k) if c.window_text().strip() == name and c.is_visible()), None)


class Page:
    """The page in OBS, read through its debugging port. Only reads: every click is a real one."""
    def __init__(self): self.id = 0; self.ws = None
    def js(self, code):
        if not self.ws:
            tabs = json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5))
            tab = next(t for t in tabs if "StayOnTarget" in t["url"])
            self.ws = websocket.create_connection(tab["webSocketDebuggerUrl"], timeout=10, suppress_origin=True)
        self.id += 1
        self.ws.send(json.dumps({"id": self.id, "method": "Runtime.evaluate", "params": {"expression": code, "returnByValue": True}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == self.id: return m["result"]["result"].get("value")
    def button(self, text):
        """The middle of the visible button with these words, in the page's own pixels."""
        return self.js("""(() => { const b = [...document.querySelectorAll('button, .choice, [role=button], [role=radio]')].find(b => (b.innerText || '').trim().replace(/\\s+/g, ' ').startsWith(%s) && !b.disabled && b.checkVisibility());
          if (!b) return null; b.scrollIntoView({block: 'nearest'}); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, innerWidth, innerHeight]; })()""" % json.dumps(text))
    def says(self, text):   # its headings only: the row of steps names every screen on every screen
        return self.js("[...document.querySelectorAll('h2, h3')].some(h => h.checkVisibility() && h.innerText.toLowerCase().includes(%s))" % json.dumps(text.lower()))


page = Page()


def press(text, then=None, seconds=20):
    """Clicks a button of the page, with the mouse, in the Interact window."""
    at = step(f"{text} is there", lambda: page.button(text), seconds)
    if not at: return None
    child = max(interact.children() or [interact], key=lambda c: c.rectangle().width() * c.rectangle().height()).rectangle()   # the page, inside the window's edges
    scale = min(child.width() / at[2], child.height() / at[3])
    x = child.left + (child.width() - at[2] * scale) / 2 + at[0] * scale
    y = child.top + (child.height() - at[3] * scale) / 2 + at[1] * scale
    mouse.click(coords=(int(x), int(y))); time.sleep(1)
    if not then: return True
    done = step(f"{text} pressed: {then}", lambda: page.says(then), seconds)
    if not done: print("   the page says:", (page.js("document.body.innerText") or "")[:1200].replace("\n", " | "))
    return done


# A portable OBS with one scene, so nothing of a real one is touched and its first-run questions stay away.
c = obs / "config/obs-studio"; (c / "basic/profiles/Streaming").mkdir(parents=True, exist_ok=True); (c / "basic/scenes").mkdir(parents=True, exist_ok=True)
(obs / "portable_mode.txt").write_text("")
ini = "[General]\nBrowserHWAccel=false\nFirstRun=true\nEnableAutoUpdates=false\nConfirmOnExit=false\n"
(c / "global.ini").write_text(ini)
(c / "user.ini").write_text(ini + "[Basic]\nProfile=Streaming\nProfileDir=Streaming\nSceneCollection=Streaming\nSceneCollectionFile=Streaming\n")
(c / "basic/profiles/Streaming/basic.ini").write_text("[General]\nName=Streaming\n[Video]\nBaseCX=1920\nBaseCY=1080\nOutputCX=1920\nOutputCY=1080\n")
(c / "basic/scenes/Streaming.json").write_text(json.dumps(dict(name="Streaming", current_scene="Star Citizen", current_program_scene="Star Citizen", scene_order=[{"name": "Star Citizen"}],
    sources=[dict(id="scene", versioned_id="scene", name="Star Citizen", uuid="00000000-0000-4000-8000-000000000001", enabled=True, settings={"items": [], "id_counter": 0})])))

if way == "automatic":   # the controls file Star Citizen would have: nothing changed, so the game's own defaults
    d = Path(r"C:\Program Files\Roberts Space Industries\StarCitizen\LIVE\USER\Client\0\Profiles\default"); d.mkdir(parents=True, exist_ok=True)
    (d / "actionmaps.xml").write_text('<ActionMaps><ActionProfiles version="1" optionsVersion="2" rebindVersion="2" profileName="default"><options type="keyboard" instance="1" Product="Keyboard  {6F1D2B61-D5A0-11CF-BFC7-444553540000}"/><actionmap name="spaceship_movement"></actionmap></ActionProfiles></ActionMaps>')
    os.startfile(pilot / "StayOnTarget-Link.exe")
    ask = step("Link asks to start with Windows", lambda: next((w for w in desk.windows() if named(w, "Start With Windows")), None))
    if ask: mouse.click(coords=middle(named(ask, "Start With Windows")))

app = subprocess.Popen([str(obs / "bin/64bit/obs64.exe"), "--portable", "--multi", "--disable-updater", "--disable-shutdown-check", "--remote-debugging-port=9222", "--remote-allow-origins=*"], cwd=obs / "bin/64bit")
window = step("OBS opens", lambda: next((w for w in desk.windows(process=app.pid) if w.window_text().startswith("OBS ")), None), 60)
if not window:
    for w in desk.windows(): print("   window:", w.window_text())
    for f in (c / "logs").glob("*"): print(f.read_text(errors="replace")[-6000:])
    sys.exit(1)
W, H = ctypes.windll.user32.GetSystemMetrics(0), ctypes.windll.user32.GetSystemMetrics(1); print("screen", W, H)
place = lambda w, x, y, a, b: ctypes.windll.user32.MoveWindow(w.handle, int(x), int(y), int(a), int(b), True)
place(window, W * .36, 0, W * .64, H * .94); time.sleep(2)

subprocess.Popen(["explorer.exe", str(pilot)])
folder = step("the folder opens", lambda: next((w for w in desk.windows() if w.class_name() == "CabinetWClass"), None), 30)
place(folder, 0, 0, W * .36, H * .7); time.sleep(2)
file = step("the overlay's file is in it", lambda: next((i for i in folder.descendants(control_type="ListItem") if i.window_text() in ("StayOnTarget.html", "StayOnTarget")), None))
print("   the folder shows:", [i.window_text() for i in folder.descendants(control_type="ListItem")])
r = file.rectangle(); a = (r.left + 40, (r.top + r.bottom) // 2); w = window.rectangle(); b = ((w.left + w.right) // 2, w.top + int(w.height() * .3))
mouse.press(coords=a); time.sleep(.3)
for n in range(1, 31):
    mouse.move(coords=(a[0] + (b[0] - a[0]) * n // 30, a[1] + (b[1] - a[1]) * n // 30)); time.sleep(.03)
shot("dragging"); time.sleep(.4); mouse.release(coords=b); time.sleep(2)
step("the drop makes a source, and its page opens", lambda: page.js("location.href"), 30)
folder.close()

source = step("Sources lists it", lambda: next((x for x in window.descendants() if x.window_text().strip() in ("StayOnTarget.html", "StayOnTarget") and x.is_visible()), None))
if source: print("   its name:", source.window_text(), source.element_info.control_type); mouse.click(coords=middle(source)); time.sleep(1)
button = step("Interact is below the picture", lambda: named(window, "Interact"))
print("   buttons:", sorted({x.window_text() for x in window.descendants(control_type="Button") if x.window_text()}))
mouse.click(coords=middle(button))
interact = step("the Interact window opens", lambda: next((x for x in Desktop(backend="win32").windows() if x.window_text().startswith("Interacting with")), None))
if not interact: sys.exit(1)
print("   it opens at", interact.rectangle().width(), "x", interact.rectangle().height())
place(interact, 0, 0, W * .95, H * .92); time.sleep(1)

if way == "automatic":
    press("Use My Star Citizen Bindings", "Check Your Controls", 30)
else:
    press("Set Up by Hand", "What kind of game"); press("Space Sim", "Select the flight inputs")
    press("Keyboard"); press("Mouse"); press("Set Up These Inputs")
    step("its controls are listed", lambda: page.says("Check Your Controls"))
press("Next", "Which Ship Do You Fly")
if way == "automatic":   # Star Citizen isn't running here, so the page lists what is missing, and Next goes on
    press("Next", "Connect Stay On Target Link"); press("Next", "You're Set")
else:
    press("Pick a Ship Myself"); press("Aegis"); press("Gladius"); press("Place Layout", "You're Set")
press("Done"); time.sleep(1); interact.close(); time.sleep(3); shot("the-overlay-in-OBS")
step("setup is over, with widgets on the page", lambda: page.js("!document.querySelector('.dialog')?.checkVisibility() && !!localStorage.length"))
print("   telemetry picks the ship:", page.js("localStorage.getItem('joi.shipDetect')"))
app.kill()
print("FAILED:" if bad else "All steps worked:", bad, "of", count); sys.exit(1 if bad else 0)
