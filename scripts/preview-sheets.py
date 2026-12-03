"""Zoomed contact sheet of animation strips for visual review.

Usage: python scripts/preview-sheets.py OUT.png ZOOM FRAME_W strip1.png strip2.png ...
Each strip is a row; sprites sit on a sand-coloured background with the reference hero
(21px tall) pasted in the first row for scale comparison.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

out, zoom, fw, *strips = sys.argv[1:]
zoom, fw = int(zoom), int(fw)
imgs = [Image.open(s).convert('RGBA') for s in strips]
W = max(i.width for i in imgs) * zoom
rows = [i.height * zoom + 12 for i in imgs]
sheet = Image.new('RGBA', (W, sum(rows)), (120, 150, 190, 255))
d = ImageDraw.Draw(sheet)
y = 0
for s, im in zip(strips, imgs):
    bg = Image.new('RGBA', im.size, (184, 160, 120, 255))
    # checker so transparency edges are visible
    bg.alpha_composite(im)
    sheet.paste(bg.resize((im.width * zoom, im.height * zoom), Image.NEAREST), (0, y + 12))
    d.text((2, y), Path(s).stem, fill=(255, 255, 255, 255))
    for k in range(1, im.width // fw):
        d.line([(k * fw * zoom, y + 12), (k * fw * zoom, y + 12 + im.height * zoom)], fill=(0, 0, 0, 90))
    y += im.height * zoom + 12
sheet.save(out)
print(out, sheet.size)
