"""UI icons for the touch buttons and the HUD (20x20 frames, light glyph + dark 1px outline).

0 left  1 right  2 down  3 jump  4 attack  5 dash  6 parry  7 bolt  8 veil  9 ash
10 pause  11 chest  12 secret  13 talk  14 heart  15 map

Run: python scripts/art/ui.py  ->  public/assets/props/ui_icons.png
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'props' / 'ui_icons.png'
S = 20
LIGHT = (232, 222, 196, 255)
MID = (176, 128, 72, 255)
EMB = (255, 110, 40, 255)
GOLD = (255, 200, 96, 255)
RED = (190, 40, 30, 255)
PINK = (255, 110, 168, 255)
DARK = (14, 16, 28, 255)


def outline(img: Image.Image) -> Image.Image:
    a = np.array(img)
    solid = a[:, :, 3] > 0
    p = np.pad(solid, 1)
    ring = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]  # no wrap-around at the edges
    ring &= ~solid
    a[ring] = DARK
    return Image.fromarray(a)


def icon(fn) -> Image.Image:
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    fn(ImageDraw.Draw(im))
    return outline(im)


def left(d):
    d.polygon([(4, 10), (12, 3), (12, 17)], fill=LIGHT)
    d.rectangle([12, 8, 16, 12], fill=LIGHT)


def right(d):
    d.polygon([(15, 10), (7, 3), (7, 17)], fill=LIGHT)
    d.rectangle([3, 8, 7, 12], fill=LIGHT)


def down(d):
    d.polygon([(10, 16), (3, 8), (17, 8)], fill=LIGHT)
    d.rectangle([8, 3, 12, 8], fill=LIGHT)


def jump(d):
    d.polygon([(10, 2), (3, 10), (7, 10), (7, 14), (13, 14), (13, 10), (17, 10)], fill=LIGHT)
    d.rectangle([4, 16, 16, 17], fill=MID)


def attack(d):
    # a broad blade on the diagonal, bronze guard and grip
    d.polygon([(15, 2), (17, 2), (17, 4), (8, 13), (6, 11)], fill=LIGHT)
    d.line([(9, 10), (15, 4)], fill=(255, 255, 255, 255))
    d.line([(4, 9), (10, 15)], fill=GOLD, width=2)
    d.line([(3, 17), (7, 13)], fill=MID, width=3)


def dash(d):
    for x0 in (1, 8):
        d.polygon([(x0, 3), (x0 + 4, 3), (x0 + 10, 10), (x0 + 4, 17), (x0, 17), (x0 + 6, 10)], fill=LIGHT)


def parry(d):
    d.polygon([(10, 2), (17, 5), (16, 12), (10, 18), (4, 12), (3, 5)], fill=LIGHT)
    d.polygon([(10, 5), (14, 7), (13, 11), (10, 15), (7, 11), (6, 7)], fill=MID)
    d.line([(10, 6), (10, 14)], fill=GOLD)


def bolt(d):
    d.ellipse([7, 6, 16, 15], fill=EMB)
    d.ellipse([10, 8, 14, 12], fill=GOLD)
    d.polygon([(2, 9), (8, 7), (8, 14), (2, 12)], fill=RED)


def veil(d):
    d.ellipse([3, 3, 17, 17], outline=LIGHT, width=2)
    d.arc([6, 6, 14, 14], 200, 340, fill=GOLD, width=2)
    d.point([(10, 10)], fill=LIGHT)


def ash(d):
    d.polygon([(10, 2), (15, 9), (16, 14), (13, 18), (7, 18), (4, 14), (5, 9), (8, 11)], fill=EMB)
    d.polygon([(10, 8), (13, 13), (12, 16), (8, 16), (7, 13)], fill=GOLD)


def pause(d):
    d.rectangle([5, 4, 8, 16], fill=LIGHT)
    d.rectangle([12, 4, 15, 16], fill=LIGHT)


def chest(d):
    d.rectangle([3, 8, 16, 16], fill=MID)
    d.pieslice([3, 3, 16, 13], 180, 360, fill=MID)
    d.rectangle([3, 8, 16, 9], fill=GOLD)
    d.rectangle([9, 9, 10, 12], fill=GOLD)


def secret(d):
    d.rectangle([3, 8, 16, 16], fill=PINK)
    d.pieslice([3, 3, 16, 13], 180, 360, fill=PINK)
    d.rectangle([3, 8, 16, 9], fill=GOLD)
    d.rectangle([9, 9, 10, 12], fill=LIGHT)


def talk(d):
    d.rounded_rectangle([2, 3, 17, 13], radius=3, fill=LIGHT)
    d.polygon([(6, 13), (10, 13), (5, 17)], fill=LIGHT)
    for x in (6, 10, 14):
        d.point([(x - 1, 8), (x, 8)], fill=DARK)


def heart(d):
    d.ellipse([2, 4, 10, 12], fill=RED)
    d.ellipse([9, 4, 17, 12], fill=RED)
    d.polygon([(3, 10), (16, 10), (10, 17)], fill=RED)
    d.point([(5, 6), (6, 6)], fill=LIGHT)


def worldmap(d):
    d.polygon([(2, 4), (7, 2), (13, 4), (18, 2), (18, 16), (13, 18), (7, 16), (2, 18)], fill=MID)
    d.line([(4, 13), (8, 9), (11, 11), (15, 6)], fill=LIGHT, width=1)
    d.point([(15, 6), (4, 13)], fill=EMB)


ICONS = [left, right, down, jump, attack, dash, parry, bolt, veil, ash, pause, chest, secret, talk, heart, worldmap]

if __name__ == '__main__':
    sheet = Image.new('RGBA', (S * len(ICONS), S), (0, 0, 0, 0))
    for i, f in enumerate(ICONS):
        sheet.alpha_composite(icon(f), (i * S, 0))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT)
    print(OUT.name, len(ICONS), 'icons')
