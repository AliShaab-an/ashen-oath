// Regenerates the sample map public/assets/maps/level1.json (uses tilesets/ashen_desert.png,
// built by scripts/prep-assets.py). Run with `npm run gen:assets`. WARNING: overwrites the map —
// once you edit level1.json in Tiled, don't run this again. It is NOT part of the game build.
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('public/assets');
fs.mkdirSync(path.join(OUT, 'maps'), { recursive: true });

// ---------- sample map ----------
// Tile ids (tilesets/ashen_desert.png): 1 brick top, 2 brick fill, 3 sandstone, 4 cracked wall,
// 5 brick shadow.
const T = 16;
const TILES = 5;
const W = 100;
const H = 14;
const TOP = 1, FILL = 2, SAND = 3, CRACK = 4, SHADOW = 5;
const ground = new Array(W * H).fill(0);
const cover = new Array(W * H).fill(0);
const set = (arr, x, y, id) => (arr[y * W + x] = id);
const rect = (arr, x0, x1, y0, y1, id) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(arr, x, y, id);
};
// Floor with pits at 30-32 and 60-63
for (let x = 0; x < W; x++) {
  if ((x >= 30 && x <= 32) || (x >= 60 && x <= 63)) continue;
  set(ground, x, 12, TOP);
  set(ground, x, 13, SHADOW);
}
void FILL;
// Platforms (sandstone)
rect(ground, 14, 17, 10, 10, SAND); // Stone Maul chest
rect(ground, 22, 25, 9, 9, SAND);
rect(ground, 38, 42, 10, 10, SAND); // Oath Javelins chest
rect(ground, 61, 62, 11, 11, SAND); // stepping stone over pit
rect(ground, 44, 46, 10, 10, SAND); // stairs to the secret room
rect(ground, 48, 50, 8, 8, SAND);
rect(ground, 52, 58, 6, 6, SAND);
// Secret room: ceiling, right wall, left wall = CRACKED (needs the Stone Maul), interior covered
rect(ground, 54, 59, 2, 2, SAND);
rect(ground, 59, 59, 3, 5, SAND);
rect(ground, 54, 54, 3, 5, CRACK);
rect(cover, 55, 58, 3, 5, SAND);
// Vault: closed by a gate that opens when a thrown javelin hits the switch
rect(ground, 82, 89, 9, 9, SAND);
rect(ground, 89, 89, 10, 11, SAND);
rect(ground, 72, 74, 10, 10, SAND); // stairs to the switch ledge
rect(ground, 76, 79, 8, 8, SAND);

let nextId = 1;
const objs = [];
const prop = (name, type, value) => ({ name, type, value });
const add = (type, tx, ty, wTiles, hTiles, properties = []) =>
  objs.push({
    id: nextId++,
    name: '',
    type,
    x: tx * T,
    y: ty * T,
    width: wTiles * T,
    height: hTiles * T,
    rotation: 0,
    visible: true,
    properties,
  });

add('player_spawn', 3, 11, 1, 1);
add('exit', 97, 10, 1, 2);
add('secret', 55, 3, 4, 3);
add('checkpoint', 35, 10, 1, 2);
add('checkpoint', 65, 10, 1, 2);
add('chest', 16, 9, 1, 1, [prop('weapon', 'string', 'stone_maul'), prop('coins', 'int', 3)]);
add('chest', 40, 9, 1, 1, [prop('weapon', 'string', 'oath_javelins'), prop('coins', 'int', 5)]);
add('chest', 87, 11, 1, 1, [prop('coins', 'int', 10)]);
add('switch', 78, 7, 1, 1, [prop('group', 'string', 'vault')]);
add('gate', 82, 10, 1, 2, [prop('group', 'string', 'vault')]);
const coins = [
  [8, 11], [9, 11], [10, 11], [15, 9], [16, 8], [23, 8], [24, 8], [31, 10], [36, 11],
  [39, 8], [41, 8], [45, 9], [49, 7], [53, 5], [56, 5], [57, 5], [58, 5], [62, 10],
  [70, 11], [72, 9], [73, 9], [84, 11], [85, 11], [86, 11], [88, 11], [92, 11],
];
for (const [x, y] of coins) add('coin', x, y, 1, 1);
const enemy = (id, x, y) => add('enemy', x, y, 1, 1, [prop('enemy', 'string', id)]);
enemy('sand_husk', 20, 11);
enemy('sand_husk', 46, 11);
enemy('sand_husk', 80, 11);
enemy('dune_scorpion', 28, 11);
enemy('dune_scorpion', 52, 11);
enemy('dune_scorpion', 76, 11);
enemy('carrion_swarm', 26, 5); // flying: placed in mid-air
enemy('carrion_swarm', 68, 5);
enemy('cursed_archer', 56, 11);
enemy('cursed_archer', 93, 11);
enemy('shieldbearer', 69, 11);

const map = {
  compressionlevel: -1,
  width: W,
  height: H,
  tilewidth: T,
  tileheight: T,
  infinite: false,
  orientation: 'orthogonal',
  renderorder: 'right-down',
  tiledversion: '1.10.2',
  type: 'map',
  version: '1.10',
  nextlayerid: 4,
  nextobjectid: nextId,
  properties: [prop('background', 'string', '#6fbad2'), prop('title', 'string', 'Dunes of Ash')],
  layers: [
    { id: 1, name: 'ground', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: ground },
    { id: 2, name: 'secret_cover', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: cover },
    { id: 3, name: 'objects', type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects: objs },
  ],
  tilesets: [
    { firstgid: 1, name: 'tiles', image: '../tilesets/ashen_desert.png', imagewidth: T * TILES, imageheight: T, tilewidth: T, tileheight: T, tilecount: TILES, columns: TILES, margin: 0, spacing: 0 },
  ],
};
fs.writeFileSync(path.join(OUT, 'maps/level1.json'), JSON.stringify(map));
console.log(`Wrote maps/level1.json (${coins.length} coins, ${objs.length} objects)`);
