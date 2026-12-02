"""Download the CC0 Poly Haven assets the scenes use -> public/ph/ (gitignored; rerun on a new PC).

usage: py tools/fetch_assets.py
Poly Haven assets are CC0 (public domain): https://polyhaven.com/license
"""
import json, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "ph"
UA = {"User-Agent": "aarvan-animation-asset-fetch"}

HDRIS = {  # id: resolution
    "kloofendal_48d_partly_cloudy_puresky": "4k",  # scene 1: day sky over the sea
    "qwantani_dusk_2_puresky": "4k",               # scene 2: dusk
    "hangar_interior": "2k",                       # scene 3: water-tank test hangar
    "belfast_sunset_puresky": "2k",                # scene 6: view from the cabin window
    "kloofendal_overcast_puresky": "4k",           # molasses-flood: grey winter sky over Boston
}
TEXTURES = {  # id: maps
    "metal_plate": ["Diffuse", "Rough", "nor_gl", "Metal"],
    "red_brick_03": ["Diffuse", "Rough", "nor_gl"],    # molasses-flood: North End brick buildings
    "cobblestone_01": ["Diffuse", "Rough", "nor_gl"],  # molasses-flood: street
}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120)

def dl(url, dest):
    if dest.exists():
        print("  have", dest.name); return
    dest.parent.mkdir(parents=True, exist_ok=True)
    with get(url) as r, open(dest, "wb") as f:
        f.write(r.read())
    print(f"  got  {dest.name} ({dest.stat().st_size / 1e6:.1f} MB)")

def files(asset):
    with get(f"https://api.polyhaven.com/files/{asset}") as r:
        return json.load(r)

if __name__ == "__main__":
    for hid, res in HDRIS.items():
        url = files(hid)["hdri"][res]["hdr"]["url"]
        dl(url, OUT / f"{hid}_{res}.hdr")
    for tid, maps in TEXTURES.items():
        f = files(tid)
        for m in maps:
            if m not in f:
                print("  no map", m, "for", tid); continue
            node = f[m]["2k"]
            fmt = "jpg" if "jpg" in node else "png"
            dl(node[fmt]["url"], OUT / f"{tid}_{m}_2k.{fmt}")
