"""CrazyGames covers from the game's own art: 1920x1080 (16:9), 800x1200 (2:3), 800x800 (1:1).
Rules (docs.crazygames.com/requirements/game-covers): no borders, no text except the title, no logos.
Pixel art is upscaled with nearest-neighbour at whole multiples, so it stays crisp (not blurry).

Run: python scripts/make-covers.py  ->  submission/covers/*.png
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / 'public' / 'assets'
OUT = ROOT / 'submission' / 'covers'
BG = A / 'tiles/foozle/Foozle_2DT0007_Cave_and_Desert_Tileset_Pixel_Art/Backgrounds/Underground/PNGs'
FONT = Path('C:/Windows/Fonts/constanb.ttf')


def frame(sheet: Path, fw: int, i: int) -> Image.Image:
    im = Image.open(sheet).convert('RGBA')
    f = im.crop((i * fw, 0, (i + 1) * fw, im.height))
    return f.crop(f.getbbox())


def up(im: Image.Image, k: int) -> Image.Image:
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def background(w: int, h: int, k: int) -> Image.Image:
    base = Image.new('RGBA', (512, 512), (14, 16, 28, 255))
    for n in (5, 4, 3, 2, 1):
        base.alpha_composite(Image.open(BG / f'Desert Background Underground Layer {n}.png').convert('RGBA'))
    # crop a band matching the aspect, upscale crisp
    bw, bh = -(-w // k), -(-h // k)
    bw, bh = min(bw, 512), min(bh, 512)
    y0 = max(0, min(512 - bh, 170))
    band = base.crop((0, y0, bw, y0 + bh))
    img = up(band, k).crop((0, 0, w, h))
    # warm ember tint from below
    tint = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(tint)
    for i in range(h):
        a = int(110 * max(0, (i - h * 0.45) / (h * 0.55)))
        d.line([(0, i), (w, i)], fill=(190, 40, 30, a))
    img.alpha_composite(tint)
    return img


def glow(img: Image.Image, cx: int, cy: int, r: int, color=(255, 110, 40), a=150) -> None:
    g = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*color, a))
    img.alpha_composite(g.filter(ImageFilter.GaussianBlur(r * 0.45)))


def embers(img: Image.Image, n: int, k: int, seed: int) -> None:
    rnd = random.Random(seed)
    d = ImageDraw.Draw(img)
    for _ in range(n):
        x, y = rnd.randrange(img.width), rnd.randrange(img.height // 3, img.height)
        c = rnd.choice([(255, 110, 40), (255, 192, 96), (190, 40, 30)])
        s = k * rnd.choice([1, 1, 2])
        d.rectangle([x, y, x + s - 1, y + s - 1], fill=(*c, 230))


def title(img: Image.Image, text: str, cx: int, cy: int, size: int) -> None:
    f = ImageFont.truetype(str(FONT), size) if FONT.exists() else ImageFont.load_default()
    d = ImageDraw.Draw(img)
    w = d.textlength(text, font=f)
    x, y = cx - w / 2, cy - size / 2
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((x, y + size * 0.06), text, font=f, fill=(14, 16, 28, 255))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(size * 0.05)))
    glow(img, int(cx), int(cy), int(size * 1.1), a=60)
    d.text((x, y), text, font=f, fill=(255, 110, 40, 255), stroke_width=max(2, size // 22), stroke_fill=(14, 16, 28, 255))


def ground(img: Image.Image, y: int, k: int) -> None:
    tiles = Image.open(A / 'tilesets/ashen_desert.png').convert('RGBA')
    top = up(tiles.crop((0, 0, 16, 16)), k)
    fill = up(tiles.crop((16, 0, 32, 16)), k)
    for x in range(0, img.width, top.width):
        img.alpha_composite(top, (x, y))
        for yy in range(y + top.height, img.height, fill.height):
            img.alpha_composite(fill, (x, yy))


def cover(w: int, h: int, k: int, layout: str) -> Image.Image:
    img = background(w, h, max(2, k // 2))
    floor = int(h * (0.78 if layout != 'portrait' else 0.8))
    ground(img, floor, k)
    rakan = up(frame(A / 'hero/rakan/rakan_attack3.png', 112, 3), k)
    warden = up(frame(A / 'enemies/hollow_warden/warden2_sword.png', 72, 0), k)
    husk = up(frame(A / 'enemies/sand_husk/sand_husk_windup.png', 48, 1), k)
    if layout == 'landscape':
        rx, wx = int(w * 0.30), int(w * 0.66)
        img.alpha_composite(husk, (int(w * 0.06), floor - husk.height))
    elif layout == 'portrait':
        rx, wx = int(w * 0.02), int(w * 0.40)
    else:
        rx, wx = int(w * 0.03), int(w * 0.44)
    glow(img, wx + warden.width // 2, floor - warden.height // 2, warden.width // 2, a=120)
    img.alpha_composite(warden, (wx, floor - warden.height))
    glow(img, rx + rakan.width // 2, floor - rakan.height // 2, rakan.width // 3, a=110)
    img.alpha_composite(rakan, (rx, floor - rakan.height))
    embers(img, 140 if layout == 'landscape' else 90, k, hash(layout) & 0xFFFF)
    ty = int(h * (0.17 if layout != 'portrait' else 0.14))
    title(img, 'ASHEN OATH', w // 2, ty, int(min(w, h * 1.6) * (0.11 if layout == 'landscape' else 0.115)))
    return img.convert('RGB')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (w, h, k, lay) in {
        'cover_1920x1080': (1920, 1080, 8, 'landscape'),
        'cover_800x1200': (800, 1200, 7, 'portrait'),
        'cover_800x800': (800, 800, 6, 'square'),
    }.items():
        cover(w, h, k, lay).save(OUT / f'{name}.png')
        print(OUT / f'{name}.png')
