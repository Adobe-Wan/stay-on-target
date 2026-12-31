"""Writes WALL_SHIPS in StayOnTarget.html from data/ship-limits/ship-limits.v1.json, Speedwall Lab's file.
For a developer, after copying a new version of that file (python3 tools/ship-limits.py). Not part of any download."""
import json, re
from pathlib import Path

ROOT = Path(__file__).parent.parent
PAGE, DATA = ROOT / "StayOnTarget.html", ROOT / "data/ship-limits/ship-limits.v1.json"
WAYS = {"fwd": "forward", "back": "back", "left": "left", "right": "right", "up": "up", "down": "down"}


def number(v):   # the page may carry only what is CC BY: nothing labeled wiki
    return v["value"] if v and v["label"] in ("measured", "model") else None


def pushes(side):
    return ", ".join(f"{name}: {number(side.get(k))}" for k, name in WAYS.items() if number(side.get(k)))


data = json.loads(DATA.read_text(encoding="utf-8"))
rows = [f'  "{s["id"]}": {{ name: "{s["name"]}", top: {number(s["scm_speed_mps"])}, push: {{ {pushes(s["full_g"]["scm"])} }}, boost: {{ {pushes(s["full_g"]["boost"])} }} }}' for s in data["ships"]]
page = PAGE.read_bytes().decode("utf-8")
new, n = re.subn(r"const WALL_SHIPS = \{.*?\n\};", lambda _: f'const WALL_SHIPS = {{   // version {data["version"]}, {data["published"]}\n' + ",\n".join(rows) + "\n};", page, flags=re.S)
assert n == 1, "WALL_SHIPS not found"
PAGE.write_bytes(new.encode("utf-8"))
print(f"{len(rows)} ships")
