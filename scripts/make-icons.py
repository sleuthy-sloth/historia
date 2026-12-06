"""Generate Historia's PWA icons (192/512 + 512 maskable) with Pillow."""
import os

from PIL import Image, ImageDraw

OUT = os.path.expanduser('~/workspace/historia/public/icons')
INK = (42, 35, 24, 255)
GOLD = (201, 164, 74, 255)
RUST = (164, 74, 36, 255)


def draw_icon(size: int, maskable: bool = False) -> Image.Image:
    img = Image.new('RGBA', (size, size), INK)
    d = ImageDraw.Draw(img)
    pad = int(size * 0.16) if maskable else 0
    m = int(size * 0.08) + pad
    d.rectangle([m, m, size - m, size - m], outline=GOLD, width=max(2, size // 64))
    cx, cy = size // 2, size // 2
    bar = size // 18
    h = size // 3
    x1 = cx - size // 6
    x2 = cx + size // 6 - bar
    # "H" — two pillars and a crossbar
    d.rectangle([x1, cy - h // 2, x1 + bar, cy + h // 2], fill=GOLD)
    d.rectangle([x2, cy - h // 2, x2 + bar, cy + h // 2], fill=GOLD)
    d.rectangle([x1, cy - bar // 2, x2 + bar, cy + bar // 2], fill=GOLD)
    # rust baseline
    d.rectangle(
        [cx - size // 4, cy + h // 2 + size // 24, cx + size // 4, cy + h // 2 + size // 24 + bar // 2],
        fill=RUST,
    )
    return img


os.makedirs(OUT, exist_ok=True)
draw_icon(192).save(f'{OUT}/icon-192.png')
draw_icon(512).save(f'{OUT}/icon-512.png')
draw_icon(512, maskable=True).save(f'{OUT}/icon-512-maskable.png')
print('icons written')
