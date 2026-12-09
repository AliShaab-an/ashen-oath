import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, TILE } from '../core/depth';

/** Frames in the deco sheet (scripts/art/deco.py). */
const D = {
  brokenColumn: 0,
  tallColumn: 1,
  statue: 2,
  urns: 3,
  bones: 4,
  shrub: 5,
  deadTree: 6,
  rocks: 7,
  banner: 8,
  roots: 9,
  chain: 10,
  cobweb: 11,
  brazier: 12,
  grass: 13,
  carving: 14,
  fallenBlock: 15,
  desertGrass: 16,
  shards: 17,
  obelisk: 18,
  lantern: 19,
} as const;

/** Tiles of headroom each tall piece needs. */
const TALL: Record<number, number> = { [D.tallColumn]: 4, [D.obelisk]: 4, [D.deadTree]: 4, [D.statue]: 3, [D.brokenColumn]: 3, [D.carving]: 2 };

/** Frames in the valley sheet (scripts/art/valley.py, 40x64 cells). */
const V = { palm: 0, palm2: 1, reeds: 2, well: 3, tent: 4, bannerPole: 5, cauldron: 6, cart: 7, hay: 8, pottery: 9, lantern: 11, torchPost: 13, crates: 14, basket: 16 } as const;
const TALL_V: Record<number, number> = { [V.palm]: 5, [V.palm2]: 4, [V.tent]: 3, [V.bannerPole]: 4, [V.well]: 2 };

/** Frames in the HD desert sheet (scripts/art/hd_desert.py, 40x80 cells): generic camps and oases. */
const DS = { palm: 0, palmSmall: 1, tent: 2, banner: 3, spears: 4, jars: 5, supplies: 6, stakes: 7, rocks: 8, grass: 9, shrub: 10, skull: 11, brazier: 12, lantern: 13, cloth: 14, boulder: 15 } as const;
/** Frames of deco_desert by name (the 'prop' object of a level). */
export const DESERT_PROPS: Record<string, number> = { palm: 0, palmSmall: 1, tent: 2, banner: 3, spears: 4, jars: 5, supplies: 6, stakes: 7, rocks: 8, grass: 9, shrub: 10, skull: 11, brazier: 12, lantern: 13, cloth: 14, boulder: 15, well: 16, dune: 17, bigtent: 18, planks: 19, cart: 20 };
const TALL_DS: Record<number, number> = { [DS.palm]: 5, [DS.palmSmall]: 4, [DS.tent]: 3, [DS.banner]: 5, [DS.boulder]: 2, [DS.spears]: 3 };
/** The desert outdoors (theme 1 above ground): the camp and oasis sheet. */
const DESERT_POOL = {
  big: [DS.palm, DS.palmSmall, DS.tent, DS.banner, DS.boulder, DS.palm, DS.spears],
  small: [DS.jars, DS.supplies, DS.stakes, DS.rocks, DS.skull, DS.shrub, DS.brazier, DS.rocks],
  ceiling: [DS.cloth, DS.lantern, DS.cloth],
  front: [DS.grass],
};

interface Pools {
  big: number[];
  small: number[];
  ceiling: number[];
  front: number[];
}

/** 0 tomb, 1 desert / market, 2 temple (same order as the terrain rows). */
const POOLS: Pools[] = [
  { big: [D.brokenColumn, D.tallColumn, D.statue, D.carving, D.obelisk], small: [D.urns, D.bones, D.rocks, D.shards, D.fallenBlock, D.brazier], ceiling: [D.roots, D.roots, D.chain, D.cobweb, D.lantern, D.banner], front: [] },
  { big: [D.brokenColumn, D.tallColumn, D.deadTree, D.obelisk, D.deadTree], small: [D.shrub, D.desertGrass, D.rocks, D.bones, D.shards, D.fallenBlock, D.urns], ceiling: [D.roots, D.cobweb], front: [D.desertGrass, D.shrub] },
  { big: [D.tallColumn, D.statue, D.obelisk, D.carving, D.tallColumn], small: [D.urns, D.brazier, D.shards, D.bones, D.brazier], ceiling: [D.banner, D.chain, D.lantern, D.banner, D.cobweb], front: [] },
  // 3 the valley (own sheet): palms, wells, tents and banners behind; carts, hay, jars and torch posts on the floor
  { big: [V.palm, V.palm2, V.well, V.tent, V.bannerPole, V.palm], small: [V.reeds, V.cauldron, V.cart, V.hay, V.pottery, V.crates, V.basket, V.torchPost, V.reeds], ceiling: [V.lantern], front: [V.reeds] },
  // 4 the valley indoors (cisterns, the citadel): banners, jars, crates and torch posts, no palms or tents
  { big: [V.bannerPole, V.well, V.bannerPole], small: [V.pottery, V.crates, V.basket, V.torchPost, V.cauldron, V.hay, V.pottery, V.torchPost], ceiling: [V.lantern], front: [] },
];

export interface DecorInput {
  ground: Phaser.Tilemaps.TilemapLayer;
  theme: number;
  seed: string;
  /** Tile columns where gameplay objects stand (chests, doors, steles...): keep them readable. */
  busy: Set<number>;
  /** Spike pits (world rects): nothing grows on them. */
  spikes: Phaser.Geom.Rectangle[];
  underground: boolean;
  /** One-way wooden planks: only small props stand on them (no palms or tents on a bridge). */
  wood?: (x: number, y: number) => boolean;
  /** Light sources found while dressing (braziers, lanterns): the scene carves them out of the darkness. */
  lights?: { x: number; y: number; r: number }[];
  /** Pieces drawn in front of the action: they fade to 40% while Rakan or a foe stands behind them. */
  front?: Phaser.GameObjects.Image[];
}

/**
 * Dresses a level: ruins and statues behind the play field, small props on the floor, roots /
 * chains / banners / lanterns under ceilings, cobwebs in corners, grass in front, glowing braziers,
 * light shafts and drifting dust underground. Deterministic per level (seeded by its id), purely
 * visual: nothing here collides.
 * Returns the dust emitter (the scene moves it with the camera).
 */
export function decorate(scene: Phaser.Scene, inp: DecorInput): Phaser.GameObjects.Particles.ParticleEmitter | undefined {
  const L = inp.ground;
  const W = L.layer.width;
  const H = L.layer.height;
  const rnd = new Phaser.Math.RandomDataGenerator([inp.seed]);
  const desert = inp.theme === 1 && !inp.underground && scene.textures.exists('deco_desert');
  const pool = desert ? DESERT_POOL : (POOLS[inp.theme === 3 && inp.underground ? 4 : inp.theme] ?? POOLS[0]!);
  const val = inp.theme === 3;
  // no cobwebs in the valley or the open desert
  const noWebs = val || desert;
  const sheet = desert ? 'deco_desert' : val ? 'deco_valley' : 'deco';
  const tall = desert ? TALL_DS : val ? TALL_V : TALL;
  const fBrazier = desert ? DS.brazier : val ? V.torchPost : D.brazier;
  const fLantern = desert ? DS.lantern : val ? V.lantern : D.lantern;
  const fCobweb = noWebs ? -1 : D.cobweb;
  const fBanner = desert || val ? -1 : D.banner;
  const solid = (x: number, y: number): boolean => {
    if (x < 0 || x >= W || y >= H) return true;
    if (y < 0) return false;
    const t = L.getTileAt(x, y);
    return !!t && t.index > 0;
  };
  const onSpikes = (x: number, y: number): boolean => inp.spikes.some((r) => r.contains(x * TILE + 8, y * TILE - 4));
  let lastBig = -99;
  let lastSmall = -99;
  let lastCeil = -99;

  const glow = (x: number, y: number, tint: number, scale: number): void => {
    inp.lights?.push({ x, y, r: 70 * scale });
    const g = scene.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setAlpha(0.4).setScale(scale).setDepth(DEPTH.deco - 1);
    scene.tweens.add({ targets: g, alpha: { from: 0.3, to: 0.48 }, duration: 160 + rnd.between(0, 80), yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
  };

  for (let x = 1; x < W - 1; x++) {
    for (let y = 1; y < H; y++) {
      const top = solid(x, y) && !solid(x, y - 1);
      const under = solid(x, y) && y + 1 < H && !solid(x, y + 1);
      if (top && !onSpikes(x, y)) {
        let room = 0;
        while (room < 6 && !solid(x, y - 1 - room)) room++;
        const flat = solid(x - 1, y) && solid(x + 1, y) && !solid(x - 1, y - 1) && !solid(x + 1, y - 1);
        const busy = inp.busy.has(x) || inp.busy.has(x - 1) || inp.busy.has(x + 1);
        const plank = inp.wood?.(x, y) ?? false;
        const fx = x * TILE + 8;
        const fy = y * TILE;
        if (flat && !busy && !plank && x - lastBig >= 8 && rnd.frac() < 0.3) {
          const f = rnd.pick(pool.big);
          if (room >= (tall[f] ?? 2)) {
            // background pieces: a little darker, so they read as "behind"
            scene.add.image(fx, fy, sheet, f).setOrigin(0.5, 1).setDepth(DEPTH.deco - 2).setTint(0xb4a49a).setFlipX(rnd.frac() < 0.5);
            lastBig = x;
            continue;
          }
        }
        if (!busy && room >= 2 && x - lastSmall >= 2 && rnd.frac() < 0.22) {
          const f = rnd.pick(pool.small);
          scene.add.image(fx + rnd.between(-3, 3), fy, sheet, f).setOrigin(0.5, 1).setDepth(DEPTH.deco).setFlipX(rnd.frac() < 0.5);
          if (f === fBrazier) glow(fx, fy - (val ? 30 : desert ? 22 : 18), 0xff6e28, 0.9);
          lastSmall = x;
          continue;
        }
        if (pool.front.length && !plank && room >= 2 && rnd.frac() < 0.1) {
          const fr = scene.add.image(fx, fy + 1, sheet, rnd.pick(pool.front)).setOrigin(0.5, 1).setDepth(DEPTH.player + 2).setAlpha(0.9);
          fr.setData('a', 0.9);
          inp.front?.push(fr);
        }
      }
      if (under) {
        let drop = 0;
        while (drop < 5 && y + 1 + drop < H && !solid(x, y + 1 + drop)) drop++;
        if (drop < 3 || x - lastCeil < 3) continue;
        const cx = x * TILE + 8;
        const cy = (y + 1) * TILE;
        // cobwebs hug a corner (a wall right below the ceiling on one side)
        const wallL = solid(x - 1, y + 1);
        const wallR = solid(x + 1, y + 1);
        if (!noWebs && (wallL || wallR) && rnd.frac() < 0.5) {
          scene.add
            .image(wallL ? x * TILE : (x + 1) * TILE, cy, 'deco', D.cobweb)
            .setOrigin(wallL ? 0 : 1, 0)
            .setFlipX(!wallL)
            .setDepth(DEPTH.deco)
            .setAlpha(0.7);
          lastCeil = x;
          continue;
        }
        if (rnd.frac() < 0.2) {
          const f = rnd.pick(pool.ceiling.filter((k) => k !== fCobweb));
          if (f === undefined || (f === fBanner && drop < 4)) continue;
          scene.add.image(cx, cy, sheet, f).setOrigin(0.5, 0).setDepth(DEPTH.deco - 1);
          if (f === fLantern) glow(cx, cy + (desert ? 16 : 17), 0xffc060, 0.7);
          lastCeil = x;
        }
      }
    }
  }

  if (!inp.underground) return undefined;
  // light shafts from cracks far above: slow breathing beams (screen space, light parallax)
  if (!scene.textures.exists('ray')) {
    const c = scene.textures.createCanvas('ray', 24, 128);
    if (c) {
      const ctx = c.getContext();
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, 'rgba(255,230,170,0.55)');
      g.addColorStop(1, 'rgba(255,230,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(16, 0);
      ctx.lineTo(24, 128);
      ctx.lineTo(0, 128);
      ctx.closePath();
      ctx.fill();
      c.refresh();
    }
  }
  const worldW = W * TILE;
  for (let x = rnd.between(80, 200); x < worldW; x += rnd.between(220, 420)) {
    const r = scene.add.image(x, 30, 'ray').setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0.85, 1).setDepth(DEPTH.deco - 3);
    r.setScale(rnd.realInRange(1.4, 2.4), rnd.realInRange(1.1, 1.5)).setAngle(rnd.realInRange(-10, 10)).setAlpha(0.14);
    scene.tweens.add({ targets: r, alpha: { from: 0.07, to: 0.16 }, duration: rnd.between(2400, 4200), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  // dust motes drifting through the light
  const dust = scene.add.particles(0, 0, 'particles', {
    frame: [0, 6],
    x: { min: 0, max: GAME_W },
    y: { min: 0, max: GAME_H },
    lifespan: 5000,
    speedX: { min: -6, max: 6 },
    speedY: { min: -4, max: 3 },
    alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * 0.7 },
    scale: { min: 0.4, max: 0.8 },
    frequency: 260,
    quantity: 1,
    blendMode: Phaser.BlendModes.ADD,
  });
  dust.setDepth(DEPTH.fx - 2);
  return dust;
}
