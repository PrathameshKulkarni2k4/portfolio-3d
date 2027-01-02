#!/usr/bin/env python3
"""Draw the PWA icons in public/icons/ — M11, fullscreen and install.

Not part of the build and not run in CI: the PNGs are committed, and this
script is here only so they can be regenerated. It needs Pillow
(`pip install pillow`), nothing else.

    python3 scripts/make-icons.py

Colours are copied from the top of src/style.css so the icons match the page:
--bg #05060a, --ink #f1f5f9, --accent #ffb347.

Three files, all square PNGs on the dark background with the amber lamp glyph:

    icon-192.png            the 192 px launcher icon
    icon-512.png            the 512 px one (also the splash/install icon)
    icon-maskable-512.png   the same glyph, pulled in to 62% so an Android
                            launcher can crop it to a circle or a squircle
                            without clipping the lamp (the maskable safe zone
                            is the centre 80% circle)
"""

import os

from PIL import Image, ImageDraw

BG = (5, 6, 10)
INK = (241, 245, 249)
ACCENT = (255, 179, 71)

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "icons")


def lamp_glyph(size):
    """The lamp on a transparent square: a shade, a glow, a post and a base.

    Everything is placed as a fraction of `size`, so the same drawing works at
    192 and at 512 px.
    """
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size

    def box(x0, y0, x1, y1):
        return [x0 * s, y0 * s, x1 * s, y1 * s]

    # the glow under the shade, soft amber
    d.ellipse(box(0.30, 0.44, 0.70, 0.66), fill=(255, 179, 71, 46))
    d.ellipse(box(0.37, 0.47, 0.63, 0.60), fill=(255, 179, 71, 90))

    # the shade: an inverted trapezoid, wider at the bottom
    d.polygon(
        [(0.28 * s, 0.44 * s), (0.72 * s, 0.44 * s), (0.63 * s, 0.24 * s), (0.37 * s, 0.24 * s)],
        fill=ACCENT,
    )
    # the bulb's rim
    d.rounded_rectangle(box(0.26, 0.42, 0.74, 0.48), radius=0.03 * s, fill=(255, 224, 170, 255))

    # the post
    d.rounded_rectangle(box(0.465, 0.48, 0.535, 0.80), radius=0.03 * s, fill=INK)
    # the base
    d.rounded_rectangle(box(0.34, 0.78, 0.66, 0.84), radius=0.03 * s, fill=INK)
    return img


def render(size, glyph_scale=1.0):
    """The glyph on the dark page background, optionally scaled about centre."""
    img = Image.new("RGB", (size, size), BG)
    glyph = lamp_glyph(size)
    if glyph_scale != 1.0:
        inner = max(1, int(round(size * glyph_scale)))
        small = glyph.resize((inner, inner), Image.LANCZOS)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        off = (size - inner) // 2
        canvas.paste(small, (off, off), small)
        glyph = canvas
    img.paste(glyph, (0, 0), glyph)
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = [
        ("icon-192.png", 192, 1.0),
        ("icon-512.png", 512, 1.0),
        ("icon-maskable-512.png", 512, 0.62),
    ]
    for name, size, scale in jobs:
        path = os.path.join(OUT, name)
        render(size, scale).save(path, "PNG", optimize=True)
        print(f"{name}  {size}x{size}  {os.path.getsize(path)} bytes")


if __name__ == "__main__":
    main()
