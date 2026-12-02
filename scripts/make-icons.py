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

START = (99, 102, 241)   # indigo-500
END = (139, 92, 246)     # violet-500
WHITE = (255, 255, 255)
SS = 4                   # supersampling factor

# Check mark control points in unit coordinates.
CHECK = [(0.27, 0.54), (0.43, 0.70), (0.74, 0.34)]


def gradient(size: int) -> Image.Image:
    """Diagonal two-stop gradient."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    span = 2 * (size - 1) or 1
    for y in range(size):
        for x in range(size):
            t = (x + y) / span
            px[x, y] = tuple(int(round(START[i] + (END[i] - START[i]) * t)) for i in range(3))
    return img


def check_mask(size: int, scale: float = 1.0, stroke: float = 0.12) -> Image.Image:
    """Alpha mask of a rounded check mark centred in the square."""
    s = size * SS
    mask = Image.new("L", (s, s), 0)
    draw = ImageDraw.Draw(mask)
    width = max(1, int(stroke * s))
    pts = [((0.5 + (x - 0.5) * scale) * s, (0.5 + (y - 0.5) * scale) * s) for x, y in CHECK]
    draw.line(pts, fill=255, width=width, joint="curve")
    r = width / 2
    for x, y in pts:
        draw.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def rounded_mask(size: int, radius: float = 0.22) -> Image.Image:
    s = size * SS
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * radius), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def circle_mask(size: int) -> Image.Image:
    s = size * SS
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, s - 1, s - 1], fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def compose(size: int, shape: Image.Image | None, scale: float = 1.0, stroke: float = 0.12) -> Image.Image:
    icon = gradient(size).convert("RGBA")
    if shape is not None:
        icon.putalpha(shape)
    icon.paste(Image.new("RGBA", (size, size), WHITE + (255,)), mask=check_mask(size, scale, stroke))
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
        canvas = Image.new("RGBA", (fg, fg), (0, 0, 0, 0))
        canvas.paste(Image.new("RGBA", (fg, fg), WHITE + (255,)), mask=check_mask(fg, scale=0.56, stroke=0.085))
        save(canvas, mipmap / "ic_launcher_foreground.png")

        # Notification icons must be white on transparent.
        n = int(round(24 * factor))
        note = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        note.paste(Image.new("RGBA", (n, n), WHITE + (255,)), mask=check_mask(n, scale=1.0, stroke=0.16))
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
        '    <gradient\n'
        '        android:angle="315"\n'
        '        android:startColor="#6366F1"\n'
        '        android:endColor="#8B5CF6" />\n'
        '</shape>\n',
        encoding="utf-8",
    )
    print(bg.relative_to(ROOT))


if __name__ == "__main__":
    os.makedirs(PUBLIC, exist_ok=True)
    main()
