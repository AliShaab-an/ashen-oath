/**
 * Every loaded asset: keys, paths (relative to public/assets/), frame sizes, pivots and anims.
 * WORLD SCALE: 1:1 pixels everywhere, 16 px tiles, Rakan ~33 px tall (2 tiles), canvas 384x216.
 * Nothing is scaled at runtime.
 */
export interface Sheet {
  key: string;
  path: string;
  fw: number;
  fh: number;
}
export interface Anim {
  key: string;
  sheet: string;
  frames: number;
  fps: number;
  /** -1 loop (default) / 0 once */
  repeat?: number;
}

const FOOZLE = 'tiles/foozle/Foozle_2DT0007_Cave_and_Desert_Tileset_Pixel_Art/';

export const IMAGES: { key: string; path: string }[] = [
  { key: 'tiles', path: 'tilesets/ashen_desert.png' },
  { key: 'terrain', path: 'tilesets/terrain.png' },
  { key: 'backwall', path: 'tilesets/backwall.png' },
  { key: 'bg_city_far', path: 'tilesets/bg_city_far.png' },
  { key: 'bg_city_near', path: 'tilesets/bg_city_near.png' },
  { key: 'pot', path: 'props/pot.png' },
  { key: 'tablet', path: 'props/tablet.png' },
  { key: 'door', path: 'props/door.png' },
  { key: 'arrow', path: 'fx/proj_arrow.png' },
  { key: 'javelin', path: 'ashen/javelin_24x7.png' },
  { key: 'fireball', path: 'fx/proj_fireball.png' },
  { key: 'gate', path: 'props/gate.png' },
  { key: 'great_gate', path: 'props/great_gate.png' },
  { key: 'heart', path: 'props/heart.png' },
  { key: 'ash_meter_bg', path: 'ashen/ui_ash_meter_bg_64x10.png' },
  { key: 'ash_meter_fill', path: 'ashen/ui_ash_meter_fill_60x6.png' },
];

/** Parallax sets, back -> front. f = horizontal parallax factor. */
const FACTORS = [0, 0.08, 0.18, 0.3, 0.45];
export const BACKGROUNDS: Record<'underground' | 'desert' | 'valley', { key: string; path: string; f: number }[]> = {
  underground: [5, 4, 3, 2, 1].map((n, i) => ({
    key: `bg_ug${n}`,
    path: `${FOOZLE}Backgrounds/Underground/PNGs/Desert Background Underground Layer ${n}.png`,
    f: FACTORS[i]!,
  })),
  desert: [5, 4, 3, 2, 1].map((n, i) => ({
    key: `bg_de${n}`,
    path: `${FOOZLE}Backgrounds/Desert/PNGs/Desert Background Desert Layer ${n}.png`,
    f: FACTORS[i]!,
  })),
  /** World 2 (scripts/art/valley.py): sky, hills with fortress silhouettes, palms, near palms. */
  valley: [
    { key: 'bg_valley_sky', path: 'tilesets/bg_valley_sky.png', f: 0 },
    { key: 'bg_valley_hills', path: 'tilesets/bg_valley_hills.png', f: 0.1 },
    { key: 'bg_valley_palms', path: 'tilesets/bg_valley_palms.png', f: 0.24 },
    { key: 'bg_valley_near', path: 'tilesets/bg_valley_near.png', f: 0.42 },
  ],
};


// ------------------------------------------------------------------------ characters
/** Character art: frames drawn facing right, feet on row `feetY - 1`, pivot = feet centre. */
export interface CharArt {
  prefix: string;
  fw: number;
  fh: number;
  pivotX: number;
  feetY: number;
  anims: Record<string, [frames: number, fps: number, repeat?: number]>;
}

export const RAKAN: CharArt = {
  prefix: 'rakan',
  fw: 80,
  fh: 68,
  pivotX: 34,
  feetY: 67,
  anims: {
    idle: [6, 7],
    run: [8, 13],
    jump: [2, 10],
    fall: [2, 10],
    land: [2, 16, 0],
    // Attack anims are frame-driven by the attack phases (see weapons.json), fps unused.
    attack1: [4, 1, 0],
    attack2: [4, 1, 0],
    attack3: [5, 1, 0],
    airattack: [4, 1, 0],
    dodge: [6, 22, 0],
    hurt: [2, 10, 0],
    death: [8, 12, 0],
    maul: [5, 1, 0],
    throw: [4, 1, 0],
    ash: [6, 1, 0],
    hang: [2, 3],
    climb: [2, 1, 0],
    // Phase 1 combat poses (frame-driven); one sheet per weapon family
    parry: [3, 1, 0],
    parry_maul: [3, 1, 0],
    parry_jav: [3, 1, 0],
    plunge: [2, 12],
    plunge_maul: [2, 12],
    plunge_jav: [2, 12],
    dash: [3, 1, 0],
    dash_maul: [3, 1, 0],
    dash_jav: [3, 1, 0],
  },
};

export const ENEMY_ART: Record<string, CharArt> = {
  sand_husk: {
    prefix: 'sand_husk',
    fw: 53,
    fh: 44,
    pivotX: 22,
    feetY: 43,
    anims: {
      idle: [4, 5],
      move: [6, 7],
      windup: [3, 8, 0],
      attack: [3, 14, 0],
      hurt: [2, 10, 0],
      death: [6, 10, 0],
    },
  },
  cursed_archer: {
    prefix: 'cursed_archer',
    fw: 53,
    fh: 44,
    pivotX: 20,
    feetY: 43,
    anims: {
      idle: [4, 5],
      move: [6, 8],
      windup: [4, 6, 0],
      attack: [2, 10, 0],
      hurt: [2, 10, 0],
      death: [6, 10, 0],
    },
  },
  shieldbearer: {
    prefix: 'shieldbearer',
    fw: 53,
    fh: 44,
    pivotX: 19,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 7], windup: [3, 6, 0], attack: [3, 14, 0], block: [2, 12, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  dune_scorpion: {
    prefix: 'dune_scorpion',
    fw: 53,
    fh: 44,
    pivotX: 22,
    feetY: 43,
    anims: { idle: [4, 6], move: [6, 14], windup: [3, 8, 0], attack: [3, 14, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  carrion_swarm: {
    prefix: 'carrion_swarm',
    fw: 53,
    fh: 44,
    pivotX: 24,
    feetY: 31,
    anims: { idle: [4, 10], move: [4, 12], windup: [3, 7, 0], attack: [2, 10], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  tomb_bat: {
    prefix: 'tomb_bat',
    fw: 53,
    fh: 44,
    pivotX: 24,
    feetY: 31,
    anims: { idle: [4, 12], move: [4, 14], windup: [3, 7, 0], attack: [2, 10], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  desert_jackal: {
    prefix: 'desert_jackal',
    fw: 53,
    fh: 44,
    pivotX: 24,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 14], windup: [3, 8, 0], attack: [3, 14, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  sand_cobra: {
    prefix: 'sand_cobra',
    fw: 53,
    fh: 44,
    pivotX: 20,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 8], windup: [4, 6, 0], attack: [2, 10, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  pact_raider: {
    prefix: 'pact_raider',
    fw: 53,
    fh: 44,
    pivotX: 22,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 13], windup: [3, 10, 0], attack: [3, 14, 0], dodge: [2, 12, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  spear_guard: {
    prefix: 'spear_guard',
    fw: 53,
    fh: 44,
    pivotX: 22,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 7], windup: [3, 6, 0], attack: [3, 14, 0], block: [2, 12, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  wall_archer: {
    prefix: 'wall_archer',
    fw: 53,
    fh: 44,
    pivotX: 22,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 8], windup: [3, 5, 0], attack: [2, 10, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  oil_pourer: {
    prefix: 'oil_pourer',
    fw: 53,
    fh: 44,
    pivotX: 22,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 6], windup: [3, 4, 0], attack: [3, 8], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  ember_hound: {
    prefix: 'ember_hound',
    fw: 53,
    fh: 44,
    pivotX: 24,
    feetY: 43,
    anims: { idle: [4, 5], move: [6, 16], windup: [3, 10, 0], attack: [3, 14, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  siege_brute: {
    prefix: 'siege_brute',
    fw: 64,
    fh: 56,
    pivotX: 26,
    feetY: 55,
    anims: { idle: [4, 4], move: [6, 6], windup: [3, 4, 0], attack: [3, 14, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  gatekeeper: {
    prefix: 'gatekeeper',
    fw: 64,
    fh: 56,
    pivotX: 26,
    feetY: 55,
    anims: { idle: [4, 4], move: [6, 6], windup: [3, 5, 0], attack: [3, 9, 0], bashwind: [2, 6, 0], bash: [3, 10, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  stone_helm_champion: {
    prefix: 'champion',
    fw: 64,
    fh: 56,
    pivotX: 26,
    feetY: 55,
    anims: { idle: [4, 4], move: [6, 6], windup: [3, 5, 0], attack: [3, 9, 0], chargewind: [2, 6, 0], charge: [2, 12], slam: [3, 6, 0], cast: [3, 5, 0], hurt: [2, 10, 0], death: [6, 10, 0] },
  },
  hollow_warden: {
    prefix: 'warden',
    fw: 101,
    fh: 78,
    pivotX: 31,
    feetY: 77,
    anims: { idle: [4, 5], move: [6, 7], sword: [6, 1, 0], ember: [6, 1, 0], hurt: [2, 10, 0], death: [8, 8, 0] },
  },
};

Object.defineProperty(ENEMY_ART, 'trench_champion', { value: ENEMY_ART.stone_helm_champion, enumerable: false });
Object.defineProperty(ENEMY_ART, 'duel_champion', { value: ENEMY_ART.pact_raider, enumerable: false });
for (const id of ['crossbowman', 'wall_turret']) Object.defineProperty(ENEMY_ART, id, { value: ENEMY_ART.wall_archer, enumerable: false });

/** Boss phase 2 uses the same frames with the burning art. */
export const WARDEN2: CharArt = { ...(ENEMY_ART.hollow_warden as CharArt), prefix: 'warden2' };

/** The Stone-Helm Champion: the same frames with the helm cracked (phase 2) and split (phase 3). */
export const CHAMPION2: CharArt = { ...(ENEMY_ART.stone_helm_champion as CharArt), prefix: 'champion2' };
export const CHAMPION3: CharArt = { ...(ENEMY_ART.stone_helm_champion as CharArt), prefix: 'champion3' };

function charSheets(a: CharArt, dir: string): Sheet[] {
  if (a.prefix.startsWith('warden')) dir = 'enemies/hollow_warden';
  if (a.prefix === 'champion' || a.prefix === 'champion2' || a.prefix === 'champion3') dir = `enemies/${a.prefix}`;
  return Object.keys(a.anims).map((name) => ({
    key: `${a.prefix}_${name}`,
    path: `${dir}/${a.prefix}_${name}.png`,
    fw: a.fw,
    fh: a.fh,
  }));
}
function charAnims(a: CharArt): Anim[] {
  return Object.entries(a.anims).map(([name, [frames, fps, repeat]]) => ({
    key: `${a.prefix}_${name}`,
    sheet: `${a.prefix}_${name}`,
    frames,
    fps,
    repeat: repeat ?? -1,
  }));
}

// ------------------------------------------------------------------------ effects
/** pixelfx sheets (grid, no spacing). pivot = the effect origin (e.g. the actor's feet). */
export interface FxDef {
  key: string;
  path: string;
  fw: number;
  fh: number;
  frames: number;
  fps: number;
  pivot: [number, number];
}
export const FX: Record<string, FxDef> = {
  slash1: { key: 'fx_slash1', path: 'fx/fx_slash1.png', fw: 136, fh: 104, frames: 24, fps: 40, pivot: [44, 92] },
  slash2: { key: 'fx_slash2', path: 'fx/fx_slash2.png', fw: 136, fh: 104, frames: 24, fps: 40, pivot: [44, 92] },
  slash3: { key: 'fx_slash3', path: 'fx/fx_slash3.png', fw: 136, fh: 104, frames: 24, fps: 34, pivot: [44, 92] },
  slashair: { key: 'fx_slash_air', path: 'fx/fx_slash_air.png', fw: 136, fh: 104, frames: 24, fps: 40, pivot: [44, 92] },
  spark: { key: 'fx_spark_ember', path: 'fx/fx_spark_ember.png', fw: 136, fh: 80, frames: 16, fps: 36, pivot: [44, 64] },
  poof: { key: 'fx_death_poof', path: 'fx/fx_death_poof.png', fw: 112, fh: 92, frames: 49, fps: 40, pivot: [56, 80] },
  collect: { key: 'fx_collect', path: 'fx/fx_collect.png', fw: 112, fh: 108, frames: 42, fps: 42, pivot: [56, 94] },
  ash: { key: 'fx_ash_burst', path: 'fx/fx_ash_burst.png', fw: 128, fh: 128, frames: 8, fps: 18, pivot: [64, 64] },
};

export const SHEETS: Sheet[] = [
  { key: 'coin', path: 'ashen/coin_16x16_4f.png', fw: 16, fh: 16 },
  { key: 'stele', path: 'props/stele.png', fw: 16, fh: 32 },
  { key: 'torch', path: `${FOOZLE}Decorations/PNGs/Wall Torch.png`, fw: 32, fh: 32 },
  { key: 'spikes', path: `${FOOZLE}Traps/PNGs/Retracting Spikes.png`, fw: 32, fh: 32 },
  /** 0 sand, 1 sand2, 2 ash, 3 ember, 4 ember big, 5 ember red, 6 bone mote, 7 ash flake */
  { key: 'particles', path: 'fx/fx_particles.png', fw: 8, fh: 8 },
  { key: 'shrine_maul', path: 'props/shrine_maul.png', fw: 24, fh: 32 },
  { key: 'shrine_javelins', path: 'props/shrine_javelins.png', fw: 24, fh: 32 },
  { key: 'shrine_sayf', path: 'props/shrine_sayf.png', fw: 24, fh: 32 },
  { key: 'lever', path: 'props/lever.png', fw: 16, fh: 16 },
  { key: 'crumble', path: 'props/crumble.png', fw: 16, fh: 16 },
  { key: 'weapon_icons', path: 'props/weapon_icons.png', fw: 16, fh: 16 },
  { key: 'ui_icons', path: 'props/ui_icons.png', fw: 20, fh: 20 },
  /** 0 the boy's shield, 1 the sword shard, 2 earth from the trench (the HD sheet draws them; scripts/art/memories.py has the old pixel art) */
  { key: 'memories', path: 'props/memories.png', fw: 20, fh: 20 },
  /** World decoration (scripts/art/deco.py): 32x56 cells, see GameScene.decorate(). */
  { key: 'deco', path: 'props/deco.png', fw: 32, fh: 56 },
  /** World 2 decoration (scripts/art/valley.py): 40x64 cells, bottom-anchored. */
  /** Stage 2 props: the battering ram (2 frames, 80x44) and Nizar's ember silhouette (scripts/art/valley_stage2.py). */
  { key: 'ram', path: 'props/ram.png', fw: 80, fh: 44 },
  { key: 'deco_valley', path: 'props/deco_valley.png', fw: 40, fh: 64 },
  /** Sefa, the Lantern Keeper (scripts/art/npc.py) and the dialogue portraits. */
  { key: 'sefa', path: 'props/sefa_idle.png', fw: 40, fh: 48 },
  { key: 'portraits', path: 'props/portraits.png', fw: 48, fh: 48 },
  ...charSheets(RAKAN, 'hero/rakan'),
  ...[...Object.values(ENEMY_ART), WARDEN2, CHAMPION2, CHAMPION3].flatMap((a) => charSheets(a, `enemies/${a.prefix}`)),
  ...Object.values(FX).map((f) => ({ key: f.key, path: f.path, fw: f.fw, fh: f.fh })),
];

export const ANIMS: Anim[] = [
  { key: 'coin_spin', sheet: 'coin', frames: 4, fps: 8 },
  { key: 'torch_burn', sheet: 'torch', frames: 4, fps: 8 },
  { key: 'stele_lit', sheet: 'stele', frames: 3, fps: 6 },
  { key: 'sefa_idle', sheet: 'sefa', frames: 6, fps: 6 },
  ...charAnims(RAKAN),
  ...[...Object.values(ENEMY_ART), WARDEN2, CHAMPION2, CHAMPION3].flatMap(charAnims),
  ...Object.values(FX).map((f) => ({ key: f.key, sheet: f.key, frames: f.frames, fps: f.fps, repeat: 0 })),
];
