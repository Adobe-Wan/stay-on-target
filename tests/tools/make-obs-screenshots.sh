#!/usr/bin/env bash
# Retakes the guide's pictures of OBS itself: docs/setup/obs-interact.jpg, obs-browser-source.png and obs-websocket-settings.png.
#
#   tests/tools/make-obs-screenshots.sh        # about 40 seconds; then look at all three
#
# It runs the real OBS Studio on Linux, on a virtual screen, with StayOnTarget.html from this checkout over a cockpit picture,
# and marks the steps. OBS on Windows has the same windows; only the title bar differs, and that is cut off.
# Ubuntu needs: add-apt-repository ppa:obsproject/obs-studio, then apt-get install obs-studio xdotool openbox xvfb imagemagick
# fonts-open-sans python3-pil. (Ubuntu's own obs-studio package has no Browser source.)
# The clicks and the marks are at fixed places, taken with OBS 32.2: a newer OBS may need new numbers here.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd); T=$(mktemp -d); C=$T/home/.config/obs-studio
export HOME=$T/home DISPLAY=:77 XDG_RUNTIME_DIR=$T/run LIBGL_ALWAYS_SOFTWARE=1 QT_QPA_PLATFORM=xcb QT_SCALE_FACTOR=1.5
mkdir -p "$C/basic/profiles/Streaming" "$C/basic/scenes" "$XDG_RUNTIME_DIR"; chmod 700 "$XDG_RUNTIME_DIR"
PIDS=(); trap 'kill "${PIDS[@]}" 2>/dev/null || true; sleep 1; rm -rf "$T"' EXIT
printf '[General]\nBrowserHWAccel=false\nFirstRun=true\nEnableAutoUpdates=false\n[Locations]\nConfiguration=%s\nSceneCollections=%s\nProfiles=%s\nPluginManagerSettings=%s\n' "$HOME/.config" "$HOME/.config" "$HOME/.config" "$HOME/.config" > "$C/global.ini"
printf '[General]\nBrowserHWAccel=false\nFirstRun=true\nConfirmOnExit=false\n[Basic]\nProfile=Streaming\nProfileDir=Streaming\nSceneCollection=Streaming\nSceneCollectionFile=Streaming\n[Appearance]\nTheme=com.obsproject.Yami.Default\n' > "$C/user.ini"
printf '[General]\nName=Streaming\n[Video]\nBaseCX=1920\nBaseCY=1080\nOutputCX=1920\nOutputCY=1080\n' > "$C/basic/profiles/Streaming/basic.ini"

scene() {   # scene <the page's path, as Properties shows it>
  python3 - "$ROOT" "$1" "$C/basic/scenes/Streaming.json" <<'E'
import json, sys
root, page, out = sys.argv[1:]
src = lambda n, id, name, settings: dict(id=id, versioned_id=id, name=name, uuid="00000000-0000-4000-8000-%012d" % n, settings=settings, enabled=True)
item = lambda s, i: dict(name=s["name"], source_uuid=s["uuid"], visible=True, pos=dict(x=0.0, y=0.0), scale=dict(x=1.0, y=1.0), align=5, bounds_type=2, bounds=dict(x=1920.0, y=1080.0), id=i)
game = src(1, "image_source", "Game Capture", {"file": root + "/Background Images for Edit Mode/Ships/Aegis Gladius.jpg"})
over = src(2, "browser_source", "StayOnTarget.html", {"is_local_file": True, "local_file": page, "width": 1920, "height": 1080})
sc = src(3, "scene", "Star Citizen", {"items": [item(game, 1), item(over, 2)], "id_counter": 2})
json.dump(dict(name="Streaming", current_scene="Star Citizen", current_program_scene="Star Citizen", scene_order=[{"name": "Star Citizen"}], sources=[game, over, sc]), open(out, "w"))
E
}
start() {
  dbus-run-session obs --multi --disable-shutdown-check --disable-updater --no-sandbox --disable-gpu --in-process-gpu --use-gl=disabled > "$T/obs.log" 2>&1 & PIDS+=($!)
  for _ in $(seq 30); do W=$(xdotool search --onlyvisible --name '^OBS [0-9]' 2>/dev/null | head -1 || true); [ -n "$W" ] && break; sleep 0.5; done
  [ -n "$W" ] || { tail "$T/obs.log"; exit 1; }
  sleep 4; xdotool windowsize "$W" 1680 1150; sleep 0.3; xdotool windowmove "$W" 20 40; sleep 1.5
}
click() { xdotool mousemove "$1" "$2" click 1; sleep "${3:-0.8}"; }
shot() { xdotool mousemove 1990 1370; sleep 0.6; import -window root "$T/$1.png"; }

Xvfb :77 -screen 0 2100x1400x24 +extension GLX > /dev/null 2>&1 & PIDS+=($!); sleep 1
openbox > /dev/null 2>&1 & PIDS+=($!)

scene "$ROOT/StayOnTarget.html"; start
click 157 677; shot main                                        # the source selected: its toolbar has Interact
click 564 60; xdotool key Up Return; sleep 1.2                  # Tools, and its last line, WebSocket Server Settings
W=$(xdotool getactivewindow); xdotool windowsize "$W" 1012 906; xdotool windowmove "$W" 354 160; sleep 0.8
click 628 244; shot websocket                                   # Enable WebSocket server
pkill -x obs; sleep 2

scene "C:/Users/you/Documents/Stay On Target/StayOnTarget.html"; start   # a Windows path, as pilots will see it
xdotool key Escape; sleep 0.8                                   # "missing files": that path isn't on this computer
xdotool mousemove 157 677 click --repeat 2 --delay 120 1; sleep 2
W=$(xdotool getactivewindow); xdotool windowsize "$W" 1100 1000; xdotool windowmove "$W" 700 30; sleep 0.8
xdotool mousemove 1250 555 mousedown 1 mousemove 1250 300 mousemove 1250 60 mouseup 1; sleep 0.8   # the preview smaller, the fields in view
shot properties
pkill -x obs || true

python3 - "$T" "$ROOT/docs/setup" <<'E'
import sys
from PIL import Image, ImageDraw, ImageFont
tmp, out = sys.argv[1:]
MARK, INK = "#FFB63F", "#050C12"   # Verseglass: --vg-status-warn, and dark text on it
font = ImageFont.truetype("/usr/share/fonts/truetype/open-sans/OpenSans-Bold.ttf", 28)
def picture(name, crop, marks, file, width=None):
    im = Image.open(f"{tmp}/{name}.png").convert("RGB"); d = ImageDraw.Draw(im)
    for n, (x0, y0, x1, y1), (cx, cy) in marks:
        d.rounded_rectangle((x0, y0, x1, y1), 8, outline=MARK, width=5)
        d.ellipse((cx - 22, cy - 22, cx + 22, cy + 22), fill=MARK); d.text((cx, cy), str(n), font=font, fill=INK, anchor="mm")
    im = im.crop(crop)
    if width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(f"{out}/{file}", quality=88); print(file, im.size)
picture("main", (20, 42, 1700, 812), [(1, (21, 651, 439, 704), (467, 678)), (2, (1066, 747, 1217, 806), (1141, 719))], "obs-interact.jpg", 1440)
picture("websocket", (354, 163, 1366, 1068), [(1, (612, 226, 883, 261), (911, 244)), (2, (612, 599, 1339, 656), (584, 627)), (3, (1213, 997, 1352, 1052), (1282, 969))], "obs-websocket-settings.png")
picture("properties", (706, 506, 1796, 1029), [(1, (897, 515, 1018, 552), (1046, 533)), (2, (1626, 557, 1755, 617), (1690, 529)), (3, (897, 624, 1755, 741), (1660, 682))], "obs-browser-source.png")
E
