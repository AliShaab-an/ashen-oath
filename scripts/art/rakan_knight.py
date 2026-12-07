"""Rakan, built from the "FREE Knight 2D Pixel Art v1.2" sprite pack (licensed for use in game projects, modified here).

The source sheets live in art-src/knight/ (git-ignored: the license forbids redistributing the raw pack). If they are
missing this script does nothing and the committed sheets in public/assets/hero/rakan/ stay as they are.

Every Rakan animation the game asks for (src/data/assets.ts RAKAN.anims) is assembled from the knight's frames:
  - frames are 112x96 in the pack; we crop rows 14..86 -> 112x72, feet on row 69, pivot x 55;
  - the white sword smears baked into the attack frames are removed (the game draws its own slash effects,
    tinted per weapon version), so only the body and the blade stay;
  - the palette is the pack's own; the armor skins (src/data/catalog.ts RAKAN_RAMPS) remap the red cloth,
    the blue shield and the gold trim.

Run: python scripts/art/rakan_knight.py  ->  public/assets/hero/rakan/rakan_<anim>.png
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art-src' / 'knight'
OUT = ROOT / 'public' / 'assets' / 'hero' / 'rakan'
SW, SH = 112, 96  # source frame
Y0, FH = 14, 72  # crop
FW = SW

LIGHT = {(255, 255, 255), (199, 207, 221), (252, 255, 255), (180, 180, 180)}


def frames(name: str) -> list[Image.Image]:
    im = Image.open(SRC / f'{name}.png').convert('RGBA')
    return [im.crop((i * SW, Y0, i * SW + SW, Y0 + FH)) for i in range(im.width // SW)]


def strip_smear(fr: Image.Image) -> Image.Image:
    """Removes the white swing smear: light pixels with no darker (body) pixel within 2 px, then any light
    pixel group left that touches no body pixel at all."""
    fr = fr.copy()
    px = fr.load()
    w, h = fr.size

    def light(x, y):
        p = px[x, y]
        return p[3] > 0 and p[:3] in LIGHT

    def body(x, y):
        p = px[x, y]
        return p[3] > 0 and p[:3] not in LIGHT

    kill = []
    for y in range(h):
        for x in range(w):
            if not light(x, y):
                continue
            near = any(
                0 <= x + dx < w and 0 <= y + dy < h and body(x + dx, y + dy)
                for dy in range(-2, 3) for dx in range(-2, 3)
            )
            if not near:
                kill.append((x, y))
    for x, y in kill:
        px[x, y] = (0, 0, 0, 0)
    # flood: light groups not 8-touching a body pixel
    seen = set()
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not light(x, y):
                continue
            group, stack, touch = [], [(x, y)], False
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                group.append((cx, cy))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if not (0 <= nx < w and 0 <= ny < h) or (nx, ny) in seen:
                            continue
                        if body(nx, ny):
                            touch = True
                        elif light(nx, ny):
                            seen.add((nx, ny))
                            stack.append((nx, ny))
            if not touch or len(group) > 40:
                for gx, gy in group:
                    px[gx, gy] = (0, 0, 0, 0)
    return fr


def shift(fr: Image.Image, dx: int = 0, dy: int = 0) -> Image.Image:
    out = Image.new('RGBA', fr.size, (0, 0, 0, 0))
    out.alpha_composite(fr, (dx, dy)) if dx >= 0 and dy >= 0 else out.paste(fr, (dx, dy), fr)
    return out


def save(name: str, fs: list[Image.Image]) -> None:
    sheet = Image.new('RGBA', (FW * len(fs), FH), (0, 0, 0, 0))
    for i, f in enumerate(fs):
        sheet.alpha_composite(f, (i * FW, 0))
    sheet.save(OUT / f'rakan_{name}.png')


def main() -> None:
    if not (SRC / 'IDLE.png').exists():
        print(f'rakan_knight: {SRC} not found, keeping the committed Rakan sheets')
        return
    OUT.mkdir(parents=True, exist_ok=True)
    idle, run = frames('IDLE'), frames('RUN')
    js, jt, jf = frames('JUMP-START'), frames('JUMP-TRANSITION'), frames('JUMP-FALL')
    a1 = [strip_smear(f) for f in frames('ATTACK 1')]
    a2 = [strip_smear(f) for f in frames('ATTACK 2')]
    a3 = [strip_smear(f) for f in frames('ATTACK 3')]
    block, hurt, death = frames('BLOCK'), frames('HURT'), frames('DEATH')

    # Attack sheets (frame ranges per phase live in src/data/weapons.json):
    #   attack1 / airattack / throw: 0-1 wind up, 2-3 swing, 4-6 recover
    #   attack2: same layout;  attack3 / maul: 0-2 wind up, 3-4 swing, 5-9 recover
    A1 = [a1[i] for i in (1, 2, 3, 4, 5, 6, 7)]
    A2 = [a2[i] for i in (2, 3, 5, 6, 6, 7, 8)]  # a2[4] is all smear
    A3 = [a3[i] for i in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)]
    sheets: dict[str, list[Image.Image]] = {
        'idle': idle,
        'run': run,
        'jump': [js[1], js[2]],
        'fall': jf,
        'land': [js[0], idle[0]],
        'attack1': A1,
        'attack2': A2,
        'attack3': A3,
        'airattack': A1,
        'dodge': [run[i] for i in (1, 2, 3, 4, 5, 6)],
        'hurt': [hurt[2], hurt[4]],
        'death': death[1:],
        'maul': A3,
        'throw': A1,
        'ash': [a3[i] for i in (0, 1, 2, 3, 4, 6)],
        'hang': [shift(jf[0], 0, 6), shift(jf[1], 0, 6)],
        'climb': [jt[1], js[0]],
        'parry': [block[1], block[2], block[5]],
        'plunge': [jf[1], jf[2]],
        'dash': [run[2], run[3], run[4]],
    }
    # one look for every weapon family (the knight's blade and shield)
    for base in ('parry', 'plunge', 'dash'):
        sheets[f'{base}_maul'] = sheets[base]
        sheets[f'{base}_jav'] = sheets[base]
    for name, fs in sheets.items():
        save(name, fs)
    print(f'rakan_knight: wrote {len(sheets)} sheets to {OUT}')


if __name__ == '__main__':
    main()
