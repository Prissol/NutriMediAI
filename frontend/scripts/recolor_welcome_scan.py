"""Recolor neon-green HUD accents to NutriMed lavender brand."""
from __future__ import annotations

import colorsys
from pathlib import Path

from PIL import Image, ImageFilter

SRC = Path(
    r"C:\Users\Mrs Mohsin\.cursor\projects\d-NutriMediAI-main-NutriMediAI-main"
    r"\assets\image-afc4c6ff-a367-4fc0-acc0-832dc14b6985.png"
)
OUT = Path(__file__).resolve().parents[1] / "public" / "welcome-scan.png"

TARGET_H = 0.78  # brand lavender


def shift_pixel(r: int, g: int, b: int, a: int, aggressive: bool) -> tuple[int, int, int, int]:
    if a < 8:
        return r, g, b, a
    hue, sat, val = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)

    # Neon / matrix green family
    green_dom = g >= r + 18 and g >= b + 12
    green_hue = 0.18 <= hue <= 0.48
    if aggressive:
        hit = (green_dom and sat >= 0.2 and val >= 0.12) or (
            green_hue and sat >= 0.28 and val >= 0.18 and g > max(r, b) - 8
        )
    else:
        # Outside phone: only bright neon spill, keep natural asparagus
        hit = green_dom and sat >= 0.45 and val >= 0.45 and g >= 160

    if not hit:
        return r, g, b, a

    new_s = min(1.0, sat * 0.88 + 0.12)
    new_v = min(1.0, val * 0.92 + 0.04)
    if val > 0.82:
        new_v = val * 0.84
    nr, ng, nb = colorsys.hsv_to_rgb(TARGET_H, new_s, new_v)
    return int(nr * 255), int(ng * 255), int(nb * 255), a


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    src = Image.open(SRC).convert("RGBA")
    w, h = src.size
    px = src.load()

    # Phone screen approx (normalized for this 445x450 asset)
    sx0, sy0, sx1, sy1 = int(w * 0.28), int(h * 0.08), int(w * 0.72), int(h * 0.78)
    # Soft feather around screen so edges don't hard-cut
    pad = 18

    out = Image.new("RGBA", (w, h))
    opx = out.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            inside = sx0 <= x <= sx1 and sy0 <= y <= sy1
            near = (sx0 - pad) <= x <= (sx1 + pad) and (sy0 - pad) <= y <= (sy1 + pad)
            if inside:
                opx[x, y] = shift_pixel(r, g, b, a, aggressive=True)
            elif near:
                # blend aggressive + gentle
                a1 = shift_pixel(r, g, b, a, aggressive=True)
                a0 = shift_pixel(r, g, b, a, aggressive=False)
                # distance to screen rect
                dx = 0 if sx0 <= x <= sx1 else min(abs(x - sx0), abs(x - sx1))
                dy = 0 if sy0 <= y <= sy1 else min(abs(y - sy0), abs(y - sy1))
                dist = max(dx, dy)
                t = 1.0 - dist / pad
                opx[x, y] = tuple(int(a0[i] * (1 - t) + a1[i] * t) for i in range(4))  # type: ignore[misc]
            else:
                opx[x, y] = shift_pixel(r, g, b, a, aggressive=False)

    # Mild clarity so HUD stays crisp after hue shift
    out = out.filter(ImageFilter.SMOOTH_MORE)
    # Re-apply from unfiltered for text sharpness: composite 70% filtered / keep edges — skip, save direct
    Image.open(SRC).convert("RGBA")  # no-op keep src ref
    # Save the non-smoothed version for sharper UI text
    # Rebuild without smooth
    final = Image.new("RGBA", (w, h))
    fpx = final.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            inside = sx0 <= x <= sx1 and sy0 <= y <= sy1
            near = (sx0 - pad) <= x <= (sx1 + pad) and (sy0 - pad) <= y <= (sy1 + pad)
            if inside:
                fpx[x, y] = shift_pixel(r, g, b, a, aggressive=True)
            elif near:
                a1 = shift_pixel(r, g, b, a, aggressive=True)
                a0 = shift_pixel(r, g, b, a, aggressive=False)
                dx = 0 if sx0 <= x <= sx1 else min(abs(x - sx0), abs(x - sx1))
                dy = 0 if sy0 <= y <= sy1 else min(abs(y - sy0), abs(y - sy1))
                dist = max(dx, dy)
                t = 1.0 - dist / pad
                fpx[x, y] = tuple(int(a0[i] * (1 - t) + a1[i] * t) for i in range(4))  # type: ignore[misc]
            else:
                fpx[x, y] = shift_pixel(r, g, b, a, aggressive=False)

    final.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size} bytes, {final.size}) screen=({sx0},{sy0})-({sx1},{sy1})")


if __name__ == "__main__":
    main()
