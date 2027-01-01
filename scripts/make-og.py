#!/usr/bin/env python3
"""Draw public/og.png — the 1200x630 share card for the 3D portfolio.

Not part of the build and not run in CI: the PNG is committed, and this script
is here only so the card can be regenerated when the wording changes. It needs
Pillow (`pip install pillow`) and the DejaVu fonts, nothing else.

    python3 scripts/make-og.py

Colours are copied from the top of src/style.css so the card matches the page:
--bg #05060a, --ink #f1f5f9, --muted #94a3b8, --accent #ffb347.
"""

import math
import os

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630

BG = (5, 6, 10)
INK = (241, 245, 249)
MUTED = (148, 163, 184)
ACCENT = (255, 179, 71)
SKY = (56, 189, 248)

FONT_DIRS = [
    "/usr/share/fonts/truetype/dejavu",
    "/usr/share/fonts/dejavu",
    "/Library/Fonts",
]


def font(name, size):
    for d in FONT_DIRS:
        p = os.path.join(d, name)
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    raise SystemExit(f"font not found: {name} (tried {FONT_DIRS})")


def glow(img, cx, cy, radius, colour, strength):
    """One soft radial glow, added with a screen-ish blend."""
    layer = Image.new("RGB", (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 48
    for i in range(steps, 0, -1):
        t = i / steps
        r = radius * t
        f = (1 - t) ** 2 * strength
        c = tuple(int(v * f) for v in colour)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c)
    out = Image.new("RGB", (W, H), (0, 0, 0))
    px, pl, lo = img.load(), layer.load(), out.load()
    for y in range(H):
        for x in range(W):
            a, b = px[x, y], pl[x, y]
            lo[x, y] = (min(255, a[0] + b[0]), min(255, a[1] + b[1]), min(255, a[2] + b[2]))
    return out


def main():
    img = Image.new("RGB", (W, H), BG)

    # the plaza glow: amber light from the middle, a cooler sky corner
    img = glow(img, 860, 300, 420, ACCENT, 0.30)
    img = glow(img, 140, 80, 340, SKY, 0.14)

    d = ImageDraw.Draw(img)

    # a faint horizon grid, like the ground plane of the ruins
    for i in range(1, 14):
        y = 400 + i * i * 1.35
        if y < H:
            d.line([(0, y), (W, y)], fill=(22, 26, 36), width=1)
    for i in range(-6, 20):
        x_top = 600 + (i - 6) * 40
        x_bot = 600 + (i - 6) * 250
        d.line([(x_top, 400), (x_bot, H)], fill=(19, 23, 32), width=1)

    mono = font("DejaVuSansMono.ttf", 26)
    mono_sm = font("DejaVuSansMono.ttf", 22)
    bold = font("DejaVuSans-Bold.ttf", 84)
    sub = font("DejaVuSans.ttf", 34)

    x = 88

    # eyebrow
    d.text((x, 96), "DOOMSDAY \u00b7 3D PORTFOLIO", font=mono, fill=ACCENT)

    # title
    d.text((x, 150), "Prathamesh", font=bold, fill=INK)
    d.text((x, 244), "Kulkarni", font=bold, fill=INK)

    # accent rule
    d.rectangle([x, 352, x + 96, 358], fill=ACCENT)

    # the one line
    d.text((x, 386), "A 3D game you walk through to read my work.", font=sub, fill=INK)
    d.text((x, 432), "Four stations, eight project notes, three.js + Rapier.", font=sub, fill=MUTED)

    # footer
    d.text((x, 552), "prathameshkulkarni2k4.github.io/portfolio-3d", font=mono_sm, fill=MUTED)
    tag = "GITHUB PAGES \u00b7 FREE"
    tw = d.textlength(tag, font=mono_sm)
    d.text((W - 88 - tw, 552), tag, font=mono_sm, fill=ACCENT)

    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "og.png")
    img.save(out, "PNG", optimize=True)
    print(f"wrote {os.path.normpath(out)}  {img.size[0]}x{img.size[1]}")


if __name__ == "__main__":
    main()
