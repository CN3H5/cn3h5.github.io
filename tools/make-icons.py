#!/usr/bin/env python3
"""Regenerate the site icons from ICON.jpg.

Requires Python 3 with Pillow (``python -m pip install pillow``).
Run from the project root or anywhere else:  ``python tools/make-icons.py``

Outputs, all square and opaque (ICON.jpg has no transparency):
  favicon.ico                  16/32/48, for tabs, bookmarks and Windows
  assets/icon-32.png           crisp 32 px icon for <link rel="icon">
  assets/icon-192.png          Android home screen
  assets/icon-512.png          Android splash / install prompt
  assets/apple-touch-icon.png  180 px, iOS home screen (no alpha, as iOS wants)
"""

from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "ICON.jpg"
ASSETS = ROOT / "assets"

PNG_SIZES = {
    "icon-32.png": 32,
    "icon-192.png": 192,
    "icon-512.png": 512,
    "apple-touch-icon.png": 180,
}

# Chrome fetches the manifest icon (192) during its install check on the first
# visit, so that one is palette-reduced: 256 colours are indistinguishable on
# flat artwork and halve the bytes. Worth 26 KB instead of 39 KB.
PALETTE_ICONS = {"icon-192.png", "icon-512.png"}


def square_crop(image):
    """ICON.jpg is 834x832: trim the extra pixels instead of stretching."""
    side = min(image.size)
    left = (image.width - side) // 2
    top = (image.height - side) // 2
    return image.crop((left, top, left + side, top + side))


def render(square, size):
    icon = square.resize((size, size), Image.LANCZOS)
    if size <= 64:
        # A detailed drawing turns to grey mush at tab size; a light unsharp
        # mask keeps the outline and the balloons readable.
        icon = icon.filter(ImageFilter.UnsharpMask(radius=0.6, percent=70, threshold=2))
        icon = ImageEnhance.Color(icon).enhance(1.06)
    return icon


def main():
    source = Image.open(SOURCE)
    source.load()
    square = square_crop(source)
    ASSETS.mkdir(exist_ok=True)

    for name, size in PNG_SIZES.items():
        icon = render(square, size)
        if name in PALETTE_ICONS:
            icon = icon.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE)
        icon.save(ASSETS / name, "PNG", optimize=True)
        print(f"{name:24s} {size:3d}px  {(ASSETS / name).stat().st_size:>7,} bytes")

    square.save(ROOT / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    print("favicon.ico              16/32/48")


if __name__ == "__main__":
    main()
