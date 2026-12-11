#!/usr/bin/env python3
"""Turn album art into site-ready covers.

The Introduction card shows the cover at most 128 CSS px, so 512 px square is
already 4x that (retina-safe) while staying small. Output is square, sRGB and
WebP q92, which is visually transparent at display size.

Requires Python 3 with Pillow (``python -m pip install pillow``).

    python tools/prepare-covers.py "D:/Desktop/Albums" Music/Albums

Writes one ``<name>.webp`` per image into the output folder (default ``Music/Albums`` in this project).
"""

from __future__ import annotations

import io
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageCms, ImageOps

SIZE = 512
QUALITY = 92
DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "Music" / "Albums"
SRGB = ImageCms.createProfile("sRGB")


def to_srgb(image: Image.Image) -> Image.Image:
    """Convert using the embedded profile; untagged images are assumed sRGB."""
    profile = image.info.get("icc_profile")
    if not profile:
        return image.convert("RGB")
    try:
        source = ImageCms.ImageCmsProfile(io.BytesIO(profile))
        description = ImageCms.getProfileDescription(source).strip()
        if description == "sRGB":
            return image.convert("RGB")
        return ImageCms.profileToProfile(image, source, SRGB, outputMode="RGB", renderingIntent=1)
    except Exception:
        return image.convert("RGB")


def square_crop(image: Image.Image) -> Image.Image:
    side = min(image.size)
    left = (image.width - side) // 2
    top = (image.height - side) // 2
    return image.crop((left, top, left + side, top + side))


def psnr(a: Image.Image, b: Image.Image) -> float:
    difference = ImageChops.difference(a.convert("RGB"), b.convert("RGB"))
    histogram = difference.convert("L").histogram()
    mse = sum(i * i * count for i, count in enumerate(histogram)) / (a.width * a.height)
    return 99.0 if mse == 0 else 10 * math.log10(255 * 255 / mse)


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: python tools/prepare-covers.py <source-folder> [output-folder]")
        print('example: python tools/prepare-covers.py "D:/Desktop/Albums" Music/Albums')
        return 1

    source = Path(sys.argv[1])
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_OUTPUT
    if not source.is_dir():
        print(f"source folder not found: {source}")
        return 1
    output.mkdir(parents=True, exist_ok=True)

    images = sorted(p for p in source.iterdir() if p.is_file())
    done = 0
    for path in images:
        try:
            with Image.open(path) as opened:
                opened.load()
                original = ImageOps.exif_transpose(opened)
                width, height = original.size
                square = square_crop(to_srgb(original))
                if width != height:
                    print(f"{path.name}: cropped {width}x{height} to {square.width}x{square.height}")

                target = square.resize((SIZE, SIZE), Image.LANCZOS, reducing_gap=3.0)
                destination = output / f"{path.stem}.webp"
                target.save(destination, "WEBP", quality=QUALITY, method=6)

                with Image.open(destination) as saved:
                    loss = psnr(target, saved.convert("RGB"))
                print(
                    f"{destination.name:32s} {SIZE}x{SIZE} "
                    f"{destination.stat().st_size / 1024:6.1f} KB  PSNR {loss:5.2f} dB"
                )
                done += 1
        except Exception as error:
            print(f"{path.name}: skipped ({error})")

    print(f"\n{done} cover(s) written to {output.resolve()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
