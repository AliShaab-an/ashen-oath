"""Tiny level-building DSL that writes Tiled JSON maps (tileset 'tiles': 1 top, 2 fill, 3 sandstone,
4 cracked/breakable, 5 shadow). Terrain is a sequence of runs (width, ground row); objects are placed
on tiles. validate() rejects objects buried in walls or floating with no ground under them.

Player reach (see src/config/tuning.ts): jump ~3.2 tiles high, running jump ~5.5 tiles long.
"""
from __future__ import annotations

import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'maps'
T = 16
EMPTY, TOP, FILL, SAND, CRACK, SHADOW = 0, 1, 2, 3, 4, 5
STANDING = {'player_spawn', 'pot', 'checkpoint', 'shrine', 'lever', 'exit', 'inscription', 'heart', 'firejet', 'chest'}


class Level:
    def __init__(self, name: str, height: int = 15, ceiling: bool = True):
        self.name = name
        self.h = height
        self.ceiling = ceiling
        self.cols: list[tuple[int | None, bool]] = []  # (ground_row, spikes)
        self.solid: dict[tuple[int, int], int] = {}
        self.carved: set[tuple[int, int]] = set()
        self.objects: list[dict] = []
        self.flying: set[int] = set()

    # ------------------------------------------------------------------ terrain
    @property
    def x(self) -> int:
        return len(self.cols)

    def run(self, w: int, row: int | None, spikes: bool = True) -> int:
        """Ground at `row` for `w` columns. row=None: pit (spikes=True: spike floor, False: bottomless)."""
        start = self.x
        for _ in range(w):
            self.cols.append((row, spikes))
        return start

    def wall(self, w: int = 2) -> int:
        return self.run(w, 0 if not self.ceiling else 2)

    def on(self, x: int) -> int:
        row = self.cols[x][0]
        if row is None:
            raise ValueError(f'{self.name}: no ground at x={x}')
        return row

    def platform(self, x: int, row: int, w: int, mat: int = FILL) -> None:
        for i in range(w):
            self.solid[(x + i, row)] = mat

    def block(self, x: int, row: int, w: int, h: int, mat: int = FILL) -> None:
        for i in range(w):
            for j in range(h):
                self.solid[(x + i, row + j)] = mat

    def crack(self, x: int, row: int, w: int = 1, h: int = 1) -> None:
        self.block(x, row, w, h, CRACK)

    def carve(self, x: int, row: int, w: int, h: int) -> None:
        for i in range(w):
            for j in range(h):
                self.carved.add((x + i, row + j))

    # ------------------------------------------------------------------ objects
    def obj(self, kind: str, x: int, row: int | None = None, w: int = 0, h: int = 0, **props) -> None:
        if row is None:
            row = self.on(x)
        o = {'type': kind, 'tx': x, 'row': row, 'w': w, 'h': h, 'props': props}
        self.objects.append(o)

    def enemy(self, kind: str, x: int, row: int | None = None) -> None:
        self.obj('enemy', x, row, enemy=kind)

    def flyer(self, x: int, row: int) -> None:
        self.obj('enemy', x, row, enemy='carrion_swarm', _fly=1)

    def coins(self, xs, row: int | None = None) -> None:
        for x in xs:
            self.obj('coin', x, (self.on(x) - 1) if row is None else row)

    def arc(self, x0: int, w: int, row: int) -> None:
        """Coins in an arch over a gap (row = the highest point)."""
        for i in range(w):
            mid = (w - 1) / 2
            self.obj('coin', x0 + i, row + round(abs(i - mid) * 0.7))

    def say(self, x: int, text: str, row: int | None = None) -> None:
        self.obj('inscription', x, row, text=text)

    # ------------------------------------------------------------------ traps (hurt enemies too)
    def stone(self, x: int, row: int) -> None:
        """A stone hanging in tile row-1 (row = the first empty row under it), on a chain from the ceiling."""
        self.obj('stone', x, row)

    def sandpit(self, w: int, row: int) -> int:
        """Quicksand `w` wide: the surface is at `row`, a solid floor 2 tiles down. Sinking hurts."""
        start = self.run(w, row + 2)
        self.obj('sandpit', start, row, w=w, h=2)
        return start

    def firejet(self, x: int, height: int = 3, period: int = 3000, offset: int = 0) -> None:
        self.obj('firejet', x, None, height=height, period=period, offset=offset)

    # ------------------------------------------------------------------ build
    def grid(self) -> list[list[int]]:
        W, H = self.x, self.h
        g = [[EMPTY] * W for _ in range(H)]
        for c, (row, spikes) in enumerate(self.cols):
            if self.ceiling:
                g[0][c] = g[1][c] = FILL
            if row is None:
                if spikes:
                    g[H - 1][c] = FILL
            else:
                for r in range(row, H):
                    g[r][c] = FILL
        for (c, r), m in self.solid.items():
            if 0 <= c < W and 0 <= r < H:
                g[r][c] = m
        for (c, r) in self.carved:
            if 0 <= c < W and 0 <= r < H:
                g[r][c] = EMPTY
        for r in range(H):
            for c in range(W):
                if g[r][c] == FILL:
                    above = g[r - 1][c] if r > 0 else FILL
                    if above == EMPTY:
                        g[r][c] = TOP
                    elif r < H - 1 and g[r + 1][c] == EMPTY and r > 1:
                        g[r][c] = SHADOW
        return g

    def validate(self, g: list[list[int]]) -> list[str]:
        errs = []
        W, H = self.x, self.h
        for o in self.objects:
            if o['w']:
                continue
            x, row = o['tx'], o['row']
            if not (0 <= x < W and 0 < row <= H):
                errs.append(f"{o['type']} out of bounds at {x},{row}")
                continue
            feet = g[row - 1][x]
            if feet not in (EMPTY,):
                errs.append(f"{o['type']} buried at x={x} row={row}")
            if o['type'] in STANDING or (o['type'] == 'enemy' and not o['props'].get('_fly')):
                below = g[row][x] if row < H else EMPTY
                if below == EMPTY:
                    errs.append(f"{o['type']} floating at x={x} row={row}")
        # Walls on the walking path: anything filling the body space (2 tiles above the floor)
        # must be low enough to jump onto (top at most 3 tiles up), or have gates/cracks to remove.
        gate_cols = {o['tx'] for o in self.objects if o['type'] == 'gate'}
        for c in range(1, W - 1):
            f = self.cols[c][0]
            if f is None or c in gate_cols:
                continue
            if any(g[r][c] not in (EMPTY, CRACK) for r in (f - 1, f - 2) if r >= 0):
                top = f - 1
                while top - 1 >= 0 and g[top - 1][c] not in (EMPTY,):
                    top -= 1
                if f - top > 3 and not any(g[r][c] == CRACK for r in range(top, f)):
                    errs.append(f'wall too tall to jump at x={c} ({f - top} tiles)')
        # Ground steps up more than 3 tiles with no ledge nearby to climb
        for c in range(1, W):
            a, b = self.cols[c - 1][0], self.cols[c][0]
            if a is not None and b is not None and b > 2 and a - b > 3:
                helped = any((c - 3 <= x <= c) and (b < r < a) for (x, r) in self.solid)
                if not helped:
                    errs.append(f'step up of {a - b} tiles at x={c}')
        if not any(o['type'] == 'player_spawn' for o in self.objects):
            errs.append('no player_spawn')
        if self.name != 'trial' and not any(o['type'] == 'exit' for o in self.objects):
            errs.append('no exit')
        return errs

    def save(self) -> None:
        # spike pits become spike objects automatically
        c = 0
        while c < self.x:
            row, spikes = self.cols[c]
            if row is None and spikes:
                s = c
                while c < self.x and self.cols[c][0] is None and self.cols[c][1]:
                    c += 1
                self.obj('spikes', s, self.h - 1, w=c - s, h=1)
            else:
                c += 1
        g = self.grid()
        errs = self.validate(g)
        if errs:
            raise SystemExit(f'{self.name}: ' + '; '.join(errs))
        W, H = self.x, self.h
        objs = []
        for i, o in enumerate(self.objects, 1):
            props = {k: v for k, v in o['props'].items() if not k.startswith('_')}
            w, h = o['w'], o['h']
            d = {'id': i, 'name': o['type'], 'type': o['type'], 'x': o['tx'] * T + (0 if w else T // 2),
                 'y': o['row'] * T, 'width': w * T, 'height': h * T, 'rotation': 0, 'visible': True}
            if not w:
                d['point'] = True
            if props:
                d['properties'] = [{'name': k, 'type': 'int' if isinstance(v, int) else 'string', 'value': v}
                                   for k, v in props.items()]
            objs.append(d)
        tmx = {
            'compressionlevel': -1, 'height': H, 'width': W, 'infinite': False, 'orientation': 'orthogonal',
            'renderorder': 'right-down', 'tiledversion': '1.10.2', 'version': '1.10', 'type': 'map',
            'tileheight': T, 'tilewidth': T, 'nextlayerid': 3, 'nextobjectid': len(objs) + 1,
            'tilesets': [{'firstgid': 1, 'name': 'tiles', 'image': '../tilesets/ashen_desert.png',
                          'imagewidth': 80, 'imageheight': 16, 'tilewidth': T, 'tileheight': T,
                          'tilecount': 5, 'columns': 5, 'margin': 0, 'spacing': 0}],
            'layers': [
                {'id': 1, 'name': 'ground', 'type': 'tilelayer', 'width': W, 'height': H, 'x': 0, 'y': 0,
                 'opacity': 1, 'visible': True, 'data': [g[r][c] for r in range(H) for c in range(W)]},
                {'id': 2, 'name': 'objects', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
                 'opacity': 1, 'visible': True, 'objects': objs},
            ],
        }
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / f'{self.name}.json').write_text(json.dumps(tmx), encoding='utf-8')
        n = lambda t: sum(1 for o in self.objects if o['type'] == t)
        print(f"{self.name:8} {W:3}x{H} tiles  coins {n('coin'):2}  enemies {n('enemy'):2}  pots {n('pot'):2}  "
              f"checkpoints {n('checkpoint')}  star {n('star')}")
