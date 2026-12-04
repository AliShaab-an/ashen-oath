"""Builds Level 1 "The Waking Tomb" as a Tiled JSON map (public/assets/maps/tomb1.json).

Open it in Tiled to tweak; re-running this script OVERWRITES it.
Design (teach -> test -> twist), x in tiles:
  0-24   wake up, inscription, coin line (move)            | 25-34 steps + spike pit (jump)
  35-50  first Husk alone + pots (attack)                  | 51-70 two Husks + platform coins + high ledge
  71-74  Husk on a raised block (twist)                    | 75-80 checkpoint + inscription
  81-100 spike pit, then an Archer on a plinth (dodge/jump) | 101-122 Husk + Archer together
  123-140 cracked-wall secret chamber (combo finisher)     | 141-171 pit, final fight, exit door
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'maps' / 'tomb1.json'
W, H, T = 172, 15, 16
EMPTY, TOP, FILL, SAND, CRACK, SHADOW = 0, 1, 2, 3, 4, 5

# terrain runs: (width, ground_row) ; ground_row = first solid row (None = spike pit)
RUNS = [
    (2, 2), (23, 12), (3, 11), (4, 10), (3, None), (16, 10), (20, 12), (4, 10), (6, 10),
    (4, None), (11, 10), (5, 8), (4, 10), (18, 12), (5, 12), (13, 8), (4, None), (16, 10),
    (9, 10), (2, 2),
]
assert sum(w for w, _ in RUNS) == W, sum(w for w, _ in RUNS)

grid = [[EMPTY] * W for _ in range(H)]
ground = []
x = 0
for w, g in RUNS:
    for _ in range(w):
        ground.append(g)
        for r in range(0, 2):  # tomb ceiling
            grid[r][x] = FILL
        if g is None:
            grid[H - 1][x] = FILL  # pit floor under the spikes
        else:
            for r in range(g, H):
                grid[r][x] = FILL
        x += 1

# one-tile-thick ledges: (x, row, width)
PLATFORMS = [(56, 9, 4), (62, 6, 3), (118, 9, 5), (125, 10, 2), (153, 8, 2), (157, 6, 4)]
for px, row, w in PLATFORMS:
    for i in range(w):
        grid[row][px + i] = FILL

# secret chamber inside the block at x 128-140 (ground row 8): hollow rows 10-11, x 129-134,
# sealed at x 128 by brittle cracked tiles.
for cx in range(129, 135):
    grid[10][cx] = EMPTY
    grid[11][cx] = EMPTY
grid[10][128] = CRACK
grid[11][128] = CRACK
grid[9][128] = CRACK

# surface tiles: solid with air above -> brick top; sandstone accents for the tomb walls
for r in range(H):
    for c in range(W):
        if grid[r][c] == FILL:
            above = grid[r - 1][c] if r > 0 else FILL
            if above == EMPTY:
                grid[r][c] = TOP
            elif r < H - 1 and grid[r + 1][c] == EMPTY and r > 1:
                grid[r][c] = SHADOW
for c in (0, 1, W - 2, W - 1):
    for r in range(2, H):
        grid[r][c] = SAND

objs = []
oid = 1


def obj(kind, tx, row, w=0, h=0, **props):
    """Point objects stand on the top of `row` (feet at row*T). Rect objects use tx,row as top-left."""
    global oid
    o = {'id': oid, 'name': kind, 'type': kind, 'x': tx * T + (T // 2 if not w else 0),
         'y': row * T, 'width': w * T, 'height': h * T, 'rotation': 0, 'visible': True}
    if props:
        o['properties'] = [{'name': k, 'type': 'int' if isinstance(v, int) else 'string', 'value': v}
                           for k, v in props.items()]
    if not w:
        o['point'] = True
    objs.append(o)
    oid += 1


def on(tx):
    return ground[tx]


obj('player_spawn', 4, on(4))
obj('inscription', 7, on(7), text='Here sleep the Oathguard. May the drought never wake them.')
for tx in (11, 13, 15, 17, 19, 21):
    obj('coin', tx, on(tx) - 1)
obj('torch', 5, 7)
obj('torch', 16, 7)
obj('torch', 30, 6)
for tx in (26, 29):
    obj('coin', tx, on(tx) - 1)
for tx, row in ((32, 8), (33, 7), (34, 8)):  # arc over the pit
    obj('coin', tx, row)
obj('spikes', 32, H - 1, 3, 1)
# first husk alone
obj('inscription', 37, on(37), text='The rain came. Azhar took the people as payment.')
obj('pot', 40, on(40))
obj('inscription', 41, on(41), text='They flash before they strike. Meet the blow: {parry}. Then cut deep.')
obj('enemy', 45, on(45), enemy='sand_husk')
obj('pot', 49, on(49))
obj('torch', 47, 6)
# two husks, platform coins, high ledge
obj('enemy', 60, on(60), enemy='sand_husk')
obj('enemy', 67, on(67), enemy='sand_husk')
for tx in (56, 57, 58, 59):
    obj('coin', tx, 8)
for tx in (62, 63, 64):
    obj('coin', tx, 5)
obj('pot', 53, on(53))
obj('torch', 64, 8)
# husk on the block (twist)
obj('inscription', 70, on(70), text='Strike from above: hold {down} and {attack} in the air.')
obj('enemy', 73, on(73), enemy='sand_husk')
# checkpoint
obj('checkpoint', 77, on(77))
obj('inscription', 79, on(79), text='His fire lives in an oath that was never finished.')
obj('spikes', 81, H - 1, 4, 1)
for tx, row in ((81, 7), (82, 6), (83, 6), (84, 7)):
    obj('coin', tx, row)
# archer on a plinth: dodge or jump the arrows
for tx in (87, 89, 91):
    obj('coin', tx, on(tx) - 1)
obj('torch', 90, 6)
obj('inscription', 88, on(88), text='Cut an arrow, or meet it with {parry}: it flies home to the archer.')
obj('enemy', 98, on(98), enemy='cursed_archer')
obj('pot', 102, on(102))
# husk + archer together
obj('pot', 107, on(107))
obj('enemy', 112, on(112), enemy='sand_husk')
obj('enemy', 120, 9, enemy='cursed_archer')
obj('torch', 110, 7)
# secret: cracked wall into a hidden chamber
obj('inscription', 123, on(123), text='Strike hard where the stone is weak.')
obj('secret', 129, 10, 6, 2)
obj('star', 133, 12)
for tx in (130, 131, 132):
    obj('coin', tx, 12)
obj('inscription', 134, 12, text="The king's name was cut from every wall. The city remembers.")
for tx in (130, 133, 136, 139):
    obj('coin', tx, on(tx) - 1)
obj('spikes', 141, H - 1, 4, 1)
for tx, row in ((141, 6), (142, 5), (143, 5), (144, 6)):
    obj('coin', tx, row)
# final fight
obj('enemy', 150, on(150), enemy='sand_husk')
obj('enemy', 155, on(155), enemy='sand_husk')
obj('enemy', 159, 6, enemy='cursed_archer')
obj('pot', 147, on(147))
obj('torch', 152, 6)
obj('inscription', 163, on(163), text='Ur-Saba sleeps below. Climb, last of the Oathguard.')
obj('exit', 167, on(167))

data = [grid[r][c] for r in range(H) for c in range(W)]
tmx = {
    'compressionlevel': -1, 'height': H, 'width': W, 'infinite': False, 'orientation': 'orthogonal',
    'renderorder': 'right-down', 'tiledversion': '1.10.2', 'version': '1.10', 'type': 'map',
    'tileheight': T, 'tilewidth': T, 'nextlayerid': 3, 'nextobjectid': oid,
    'properties': [{'name': 'name', 'type': 'string', 'value': 'The Waking Tomb'}],
    'tilesets': [{
        'firstgid': 1, 'name': 'tiles', 'image': '../tilesets/ashen_desert.png', 'imagewidth': 80,
        'imageheight': 16, 'tilewidth': T, 'tileheight': T, 'tilecount': 5, 'columns': 5, 'margin': 0,
        'spacing': 0,
    }],
    'layers': [
        {'id': 1, 'name': 'ground', 'type': 'tilelayer', 'width': W, 'height': H, 'x': 0, 'y': 0,
         'opacity': 1, 'visible': True, 'data': data},
        {'id': 2, 'name': 'objects', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
         'opacity': 1, 'visible': True, 'objects': objs},
    ],
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(tmx), encoding='utf-8')
coins = sum(1 for o in objs if o['type'] == 'coin')
print(f'{OUT.name}: {W}x{H} tiles, {len(objs)} objects, {coins} coins')
