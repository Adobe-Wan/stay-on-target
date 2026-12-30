"""Writes RECHARGE_STOCK in StayOnTarget.html: how long each ship's stock shield waits after a hit, from the Star Citizen Wiki.
For a developer, after a game patch (python3 tools/shield-times.py). Not part of any download; the overlay itself never goes online."""
import json, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

API = "https://api.star-citizen.wiki/api/v2/vehicles"
PAGE = Path(__file__).parent.parent / "StayOnTarget.html"


def get(url):
    for left in (1, 0):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "generic-client"}), timeout=60) as r:
                return json.load(r)
        except OSError as e:
            if not left or getattr(e, "code", 0) == 404:
                return None


def shields(ports):   # every shield generator in the ship, however deep
    for p in ports or []:
        e = p.get("equipped_item") or {}
        if e.get("type") == "Shield" and e.get("shield") and "PLACEHOLDER" not in e["name"]:
            yield e["shield"]["regen_delay"]["damage"]
        yield from shields(p.get("ports"))
        yield from shields(e.get("ports"))


def ship(v):   # the wiki answers some ships only by one of the two
    d = get(f"{API}/{v['uuid']}") or get(f"{API}/{v['slug']}")
    return d and (d["data"]["class_name"], min(shields(d["data"].get("ports")), default=0))


def known(times, name):   # as rechargeStock: a variant counts as the ship its name starts with
    while name:
        if name in times:
            return times[name]
        name = name.rpartition("_")[0]


first = get(f"{API}?limit=100&page=1")
with ThreadPoolExecutor(6) as pool:
    pages = [first, *pool.map(lambda n: get(f"{API}?limit=100&page={n}"), range(2, first["meta"]["last_page"] + 1))]
    found = dict(filter(None, pool.map(ship, [v for p in pages for v in p["data"]])))
listed = sum(len(p["data"]) for p in pages)
if len(found) < listed - 3:
    raise SystemExit(f"Only {len(found)} of {listed} vehicles answered. Nothing was changed.")
times = {}
for name in sorted(found, key=lambda n: (len(n), n)):
    if found[name] and known(times, name) != found[name]:
        times[name] = found[name]
line = "; ".join(f"{t:g} " + " ".join(sorted(n for n in times if times[n] == t and re.fullmatch(r"\w+", n))) for t in sorted(set(times.values())))
page = PAGE.read_bytes().decode()
new, n = re.subn(r'(?<=const RECHARGE_STOCK = ")[^"]*', line, page)
assert n == 1
PAGE.write_bytes(new.encode())
print(len(found), "of", listed, "vehicles,", len(times), "times")
