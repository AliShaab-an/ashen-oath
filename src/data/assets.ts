/**
 * Every loaded asset: keys, paths (relative to public/assets/), frame sizes, pivots and anims.
 * WORLD SCALE: 1:1 pixels everywhere, 16 px tiles, Rakan ~31 px tall (2 tiles), canvas 384x216.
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
  { key: 'icon_health', path: 'ashen/icon_health_16.png' },
  { key: 'icon_star', path: 'ashen/icon_star_16.png' },
  { key: 'pot', path: 'props/pot.png' },
  { key: 'tablet', path: 'props/tablet.png' },
  { key: 'door', path: 'props/door.png' },
  { key: 'arrow', path: 'fx/proj_arrow.png' },
];

/** Tomb parallax, back -> front. f = horizontal parallax factor. */
export const BACKGROUND: { key: string; path: string; f: number }[] = [5, 4, 3, 2, 1].map((n, i) => ({
  key: `bg_ug${n}`,
  path: `${FOOZLE}Backgrounds/Underground/PNGs/Desert Background Underground Layer ${n}.png`,
  f: [0, 0.08, 0.18, 0.3, 0.45][i],
}));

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
  fw: 64,
  fh: 48,
  pivotX: 26,
  feetY: 47,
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
  },
};

export const ENEMY_ART: Record<string, CharArt> = {
  sand_husk: {
    prefix: 'sand_husk',
    fw: 48,
    fh: 40,
    pivotX: 20,
    feetY: 39,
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
    fw: 48,
    fh: 40,
    pivotX: 18,
    feetY: 39,
    anims: {
      idle: [4, 5],
      move: [6, 8],
      windup: [4, 6, 0],
      attack: [2, 10, 0],
      hurt: [2, 10, 0],
      death: [6, 10, 0],
    },
  },
};

function charSheets(a: CharArt, dir: string): Sheet[] {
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
};

export const SHEETS: Sheet[] = [
  { key: 'coin', path: 'ashen/coin_16x16_4f.png', fw: 16, fh: 16 },
  { key: 'stele', path: 'props/stele.png', fw: 16, fh: 32 },
  { key: 'torch', path: `${FOOZLE}Decorations/PNGs/Wall Torch.png`, fw: 32, fh: 32 },
  { key: 'spikes', path: `${FOOZLE}Traps/PNGs/Retracting Spikes.png`, fw: 32, fh: 32 },
  /** 0 sand, 1 sand2, 2 ash, 3 ember, 4 ember big, 5 ember red, 6 bone mote, 7 ash flake */
  { key: 'particles', path: 'fx/fx_particles.png', fw: 8, fh: 8 },
  ...charSheets(RAKAN, 'hero/rakan'),
  ...Object.values(ENEMY_ART).flatMap((a) => charSheets(a, `enemies/${a.prefix}`)),
  ...Object.values(FX).map((f) => ({ key: f.key, path: f.path, fw: f.fw, fh: f.fh })),
];

export const ANIMS: Anim[] = [
  { key: 'coin_spin', sheet: 'coin', frames: 4, fps: 8 },
  { key: 'torch_burn', sheet: 'torch', frames: 4, fps: 8 },
  { key: 'stele_lit', sheet: 'stele', frames: 3, fps: 6 },
  ...charAnims(RAKAN),
  ...Object.values(ENEMY_ART).flatMap(charAnims),
  ...Object.values(FX).map((f) => ({ key: f.key, sheet: f.key, frames: f.frames, fps: f.fps, repeat: 0 })),
];
