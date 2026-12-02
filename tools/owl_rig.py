"""Bake the owl host into rig layers -> public/owl/{body,head,beak_lower}.png + rig.json.

Input: assets/characters/owl-cutout.png (rembg cutout of owl-host.webp, 1182x1330).
All layers keep the full-canvas coordinates so the React rig can stack them 1:1.

  head.png        head + ear tufts, feathered off above the hood; lower beak replaced by a dark mouth
  beak_lower.png  the lower half of the beak, which drops/rotates when the owl talks
  body.png        the full cutout (under everything)

usage: .venv/Scripts/python.exe tools/owl_rig.py
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets/characters/owl-cutout.png"
OUT = ROOT / "public/owl"

RIG = {
    "size": [1182, 1330],
    "neck": [545, 345],                        # head pivot
    "eyes": [                                  # eyelid ellipses inside the glasses
        {"cx": 476, "cy": 215, "rx": 37, "ry": 34},
        {"cx": 610, "cy": 191, "rx": 39, "ry": 34},
    ],
    "lid": "#efe2d3", "lidShade": "#c9a98a", "lash": "#2a1a12",
    # lower beak polygon and its hinge (top-left of the lower beak)
    "beakLower": [[505, 257], [571, 252], [566, 268], [542, 289], [520, 276]],
    "beakHinge": [512, 258],
    "mouth": "#3b1712",
}

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    im = Image.open(SRC).convert("RGBA")
    W, H = im.size
    im.save(OUT / "body.png", optimize=True)

    # head mask: big ellipse + tuft area, feathered at the bottom where it meets the hood
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([318, -40, 778, 330], fill=255)
    d.rectangle([330, 0, 770, 170], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(14))
    head = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    head.paste(im, (0, 0), Image.composite(im.split()[3], Image.new("L", (W, H), 0), m))

    # lower beak layer
    poly = [tuple(p) for p in RIG["beakLower"]]
    bm = Image.new("L", (W, H), 0)
    ImageDraw.Draw(bm).polygon(poly, fill=255)
    bm = bm.filter(ImageFilter.GaussianBlur(0.8))
    beak = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    beak.paste(im, (0, 0), bm)
    beak.save(OUT / "beak_lower.png", optimize=True)

    # under the lower beak, paint the mouth so it shows when the beak opens
    mouth = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    md = ImageDraw.Draw(mouth)
    shrink = [(x + (542 - x) * 0.08, y + (268 - y) * 0.08) for x, y in poly]
    md.polygon(shrink, fill=RIG["mouth"])
    head.alpha_composite(mouth)
    head.save(OUT / "head.png", optimize=True)

    (OUT / "rig.json").write_text(json.dumps(RIG, indent=1))
    print("owl rig ->", OUT, [p.name for p in OUT.iterdir()])

if __name__ == "__main__":
    main()
