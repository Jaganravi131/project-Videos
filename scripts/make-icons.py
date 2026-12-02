#!/usr/bin/env python3
"""Generate every app icon (PWA + Android) from one drawing routine.

Usage:  python scripts/make-icons.py

Requires Pillow.  The output is deterministic, so re-running it only changes
files when the drawing below changes.
"""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

BG = (0, 0, 0)            # true black, like the app's dark theme
YELLOW = (255, 214, 10)    # #FFD60A accent
WHITE = (255, 255, 255)
SS = 4                     # supersampling factor

# Glyph in unit coordinates (same drawing as the in-app <Logo/> on a 64 grid).
CHECK = [(17 / 64, 31 / 64), (27.5 / 64, 41.5 / 64), (47 / 64, 20 / 64)]
CHECK_STROKE = 8 / 64
SQUARES = [(17 / 64, 255), (28.5 / 64, 255), (40 / 64, 80)]  # x, alpha
SQUARE_Y, SQUARE_SIZE, SQUARE_R = 48 / 64, 7 / 64, 2 / 64


def _pt(x: float, y: float, s: int, scale: float) -> tuple[float, float]:
    return ((0.5 + (x - 0.5) * scale) * s, (0.5 + (y - 0.5) * scale) * s)


def check_mask(size: int, scale: float = 1.0, stroke: float = CHECK_STROKE) -> Image.Image:
    """Alpha mask of the rounded check mark."""
    s = size * SS
    mask = Image.new("L", (s, s), 0)
    draw = ImageDraw.Draw(mask)
    width = max(1, int(stroke * scale * s))
    pts = [_pt(x, y, s, scale) for x, y in CHECK]
    draw.line(pts, fill=255, width=width, joint="curve")
    r = width / 2
    for x, y in pts:
        draw.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def glyph(size: int, scale: float = 1.0, squares: bool = True) -> Image.Image:
    """Yellow check plus three streak squares on a transparent layer."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    layer.paste(Image.new("RGBA", (size, size), YELLOW + (255,)), mask=check_mask(size, scale))
    if squares:
        s = size * SS
        for x, alpha in SQUARES:
            m = Image.new("L", (s, s), 0)
            x0, y0 = _pt(x, SQUARE_Y, s, scale)
            x1, y1 = _pt(x + SQUARE_SIZE, SQUARE_Y + SQUARE_SIZE, s, scale)
            ImageDraw.Draw(m).rounded_rectangle([x0, y0, x1, y1], radius=SQUARE_R * scale * s, fill=alpha)
            m = m.resize((size, size), Image.LANCZOS)
            layer.paste(Image.new("RGBA", (size, size), YELLOW + (255,)), mask=m)
    return layer


def rounded_mask(size: int, radius: float = 0.25) -> Image.Image:
    s = size * SS
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * radius), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def circle_mask(size: int) -> Image.Image:
    s = size * SS
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, s - 1, s - 1], fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def compose(size: int, shape: Image.Image | None, scale: float = 1.0) -> Image.Image:
    icon = Image.new("RGBA", (size, size), BG + (255,))
    icon.alpha_composite(glyph(size, scale))
    if shape is not None:
        icon.putalpha(shape)
    return icon


def save(img: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, format="PNG", optimize=True)
    print(f"{path.relative_to(ROOT)}  {img.size[0]}x{img.size[1]}")


def main() -> None:
    # PWA / web icons
    save(compose(192, rounded_mask(192)), PUBLIC / "icon-192.png")
    save(compose(512, rounded_mask(512)), PUBLIC / "icon-512.png")
    save(compose(512, None, scale=0.62), PUBLIC / "icon-maskable-512.png")
    save(compose(180, None, scale=0.86), PUBLIC / "apple-touch-icon.png")

    # Legacy launcher icons (API 24-25) and adaptive foreground (API 26+)
    densities = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, factor in densities.items():
        mipmap = RES / f"mipmap-{name}"
        size = int(round(48 * factor))
        save(compose(size, rounded_mask(size)), mipmap / "ic_launcher.png")
        save(compose(size, circle_mask(size), scale=0.88), mipmap / "ic_launcher_round.png")

        fg = int(round(108 * factor))
        save(glyph(fg, scale=0.62), mipmap / "ic_launcher_foreground.png")

        # Notification icons must be white on transparent.
        n = int(round(24 * factor))
        note = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        note.paste(Image.new("RGBA", (n, n), WHITE + (255,)), mask=check_mask(n, scale=1.25, stroke=0.13))
        save(note, RES / f"drawable-{name}" / "ic_notification.png")

    for name in ("ic_launcher", "ic_launcher_round"):
        xml = RES / "mipmap-anydpi-v26" / f"{name}.xml"
        xml.parent.mkdir(parents=True, exist_ok=True)
        xml.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <background android:drawable="@drawable/ic_launcher_background" />\n'
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n'
            '</adaptive-icon>\n',
            encoding="utf-8",
        )
        print(xml.relative_to(ROOT))

    bg = RES / "drawable" / "ic_launcher_background.xml"
    bg.parent.mkdir(parents=True, exist_ok=True)
    bg.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n'
        '    <solid android:color="#000000" />\n'
        '</shape>\n',
        encoding="utf-8",
    )
    print(bg.relative_to(ROOT))


if __name__ == "__main__":
    os.makedirs(PUBLIC, exist_ok=True)
    main()
