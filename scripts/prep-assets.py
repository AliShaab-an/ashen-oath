"""One-time asset prep (requires Pillow). Builds derived files from the raw packs:
  public/assets/tilesets/ashen_desert.png   - 16px tileset mixing Foozle brick tiles + ashen/ tiles
  public/assets/enemies/mummy/sand_husk_walk.png - the 5 loose mummy images packed into one
                                                  28x28-frame sheet, feet-aligned (frames 0-2 walk
                                                  left = files 3,6,7; frames 3-4 walk right = 4,8)
Raw packs are never modified. Run: python scripts/prep-assets.py
"""
from pathlib import Path
from PIL import Image
import numpy as np

A = Path('public/assets')
FOOZLE = A / 'tiles/foozle/Foozle_2DT0007_Cave_and_Desert_Tileset_Pixel_Art/Base Tileset/PNG/Tileset Base.png'

# ---- tileset: ids 1..5 ----
base = Image.open(FOOZLE).convert('RGBA')
tile = lambda c, r: base.crop((c * 16, r * 16, c * 16 + 16, r * 16 + 16))
tiles = [
    tile(56, 0),  # 1 brick, lit top edge (ground surface)
    tile(56, 1),  # 2 brick fill
    Image.open(A / 'ashen/tile_sandstone_16.png').convert('RGBA'),  # 3 sandstone
    Image.open(A / 'ashen/tile_cracked_wall_16.png').convert('RGBA'),  # 4 cracked wall (Stone Maul)
    tile(56, 5),  # 5 brick, shadowed bottom
]
sheet = Image.new('RGBA', (16 * len(tiles), 16))
for i, t in enumerate(tiles):
    sheet.paste(t, (i * 16, 0))
(A / 'tilesets').mkdir(exist_ok=True)
sheet.save(A / 'tilesets/ashen_desert.png')

# ---- sand husk sheet ----
order = [3, 6, 7, 4, 8]
W = H = 28
out = Image.new('RGBA', (W * len(order), H))
for i, n in enumerate(order):
    im = Image.open(A / f'enemies/mummy/Untitled_Artwork {n}.png').convert('RGBA')
    a = np.array(im)[:, :, 3] > 0
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    crop = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    out.paste(crop, (i * W + (W - crop.width) // 2, H - crop.height))
out.save(A / 'enemies/mummy/sand_husk_walk.png')
print('ok')
