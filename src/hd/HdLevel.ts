import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, RENDER } from '../core/depth';
import { armor } from '../core/Loadout';
import { HD_PARTS, HD_SHEETS, loadHdSkin, skinTextures } from './assets';
import {
  ARCHER_RIG,
  BAT_RIG,
  COBRA_RIG,
  HUSK_RIG,
  JACKAL_RIG,
  RAKAN_RIG,
  SCORPION_RIG,
  SHIELD_RIG,
  VULTURE_RIG,
} from './characters';
import { Reskin } from './reskin';
import {
  CHAMPION_RIG,
  EMBER_HOUND_RIG,
  GATEKEEPER_RIG,
  OIL_POURER_RIG,
  RAIDER_RIG,
  SIEGE_BRUTE_RIG,
  SPEAR_GUARD_RIG,
  WALL_ARCHER_RIG,
  CROSSBOW_RIG,
  TURRET_RIG,
} from './valley';
import { Puppet, type RigCtx, type RigSpec, type Shadowed } from './rig';

/**
 * Per-level HD art (docs/ART_STYLE.md). Art only: physics, levels and hitboxes are untouched.
 *  - characters: cutout rigs shadow the game sprites (Rakan and every enemy type that has a rig);
 *  - terrain, back wall and backdrop: HD layers built from the same map, for terrain themes that
 *    have HD art (the tomb so far; the rest are listed in docs/ART_CONVERSION_PLAN.md);
 *  - foreground silhouettes fade to half when Rakan is behind them.
 */
export interface HdHost {
  scene: Phaser.Scene;
  ground: Phaser.Tilemaps.TilemapLayer;
  back(): Phaser.Tilemaps.TilemapLayer | undefined;
  /** cells: 0 empty, 1 stone, 2 one-way wood */
  cell(x: number, y: number): number;
  /** pixel layers the HD terrain replaces (ground, back wall, old backdrop, cave fills) */
  pixelTerrain(): Phaser.GameObjects.GameObject[];
  dark(): Phaser.GameObjects.RenderTexture | undefined;
  foreground(): Phaser.GameObjects.Image[];
  player(): Shadowed;
  /** Rakan's gear state for his rig: weapon, mode, carry (Great Gate), tint (weapon version) */
  rakan(): RigCtx;
  enemies(): (Shadowed & { id: string })[];
}

const RIGS: Record<string, RigSpec> = {
  sand_husk: HUSK_RIG,
  cursed_archer: ARCHER_RIG,
  shieldbearer: SHIELD_RIG,
  tomb_bat: BAT_RIG,
  desert_jackal: JACKAL_RIG,
  sand_cobra: COBRA_RIG,
  dune_scorpion: SCORPION_RIG,
  carrion_swarm: VULTURE_RIG,
  pact_raider: RAIDER_RIG,
  duel_champion: RAIDER_RIG,
  trench_champion: CHAMPION_RIG,
  spear_guard: SPEAR_GUARD_RIG,
  wall_archer: WALL_ARCHER_RIG,
  crossbowman: CROSSBOW_RIG,
  wall_turret: TURRET_RIG,
  oil_pourer: OIL_POURER_RIG,
  ember_hound: EMBER_HOUND_RIG,
  siege_brute: SIEGE_BRUTE_RIG,
  gatekeeper: GATEKEEPER_RIG,
  stone_helm_champion: CHAMPION_RIG,
};
/** Enemies whose sprite keys are not their id */
const PREFIX: Record<string, string> = { trench_champion: 'champion', duel_champion: 'pact_raider', stone_helm_champion: 'champion', crossbowman: 'wall_archer', wall_turret: 'wall_archer' };
const RIGGED =
  /^(rakan_|sand_husk_|cursed_archer_|shieldbearer_|tomb_bat_|desert_jackal_|sand_cobra_|dune_scorpion_|carrion_swarm_|pact_raider_|spear_guard_|wall_archer_|oil_pourer_|ember_hound_|siege_brute_|gatekeeper_|champion[23]?_)/;

/** Terrain themes with HD art: tileset + back wall sheet suffix and the two backdrop layers. */
export type HdTheme = 'tomb' | 'desert' | 'valley' | 'valley_in';
const THEMES: Record<HdTheme, { suffix: string; far: string; near: string; veil: boolean }> = {
  tomb: { suffix: '', far: 'hd_bg_far', near: 'hd_bg_near', veil: true },
  desert: { suffix: '_desert', far: 'hd_bg_desert_far', near: 'hd_bg_desert_near', veil: false },
  // the valley keeps the level's own night veil and lamp light
  valley: { suffix: '_valley', far: 'hd_bg_valley_far', near: 'hd_bg_valley_near', veil: false },
  valley_in: { suffix: '_valley_in', far: 'hd_bg_valley_in_far', near: 'hd_bg_valley_in_near', veil: false },
};

interface TerrainInfo {
  file: string;
  tile: number;
  margin: number;
  spacing: number;
  blob: Record<string, number[]>;
  interior: { d1: number[]; d2: number[] };
  planks: Record<'single' | 'left' | 'mid' | 'right', number>;
  n?: number;
  w: number;
  h: number;
}

export class HdLevel {
  private far?: Phaser.GameObjects.TileSprite;
  private near?: Phaser.GameObjects.TileSprite;
  private puppets = new Map<Shadowed, Puppet>();
  /** tiled sprites (chains, sand pits) cache their pattern, so each gets an HD twin kept in sync */
  private twins: [Phaser.GameObjects.TileSprite, Phaser.GameObjects.TileSprite][] = [];
  private twinsMade = false;
  /** seconds since Rakan heaved the Great Gate (drives the throw pose for 0.35 s) */
  private gateT = 1;
  private lastCarry = 'none';
  /** level-local swaps (the fake-wall tile, blank character sheets), undone when the level ends */
  private local: Reskin;

  /** theme: this level's terrain theme, if it has HD art (null = keep the pixel terrain); tint: the
   *  level's colour, laid softly over the backdrop */
  constructor(
    private readonly h: HdHost,
    readonly theme: HdTheme | null,
    private readonly tint = 0xffffff,
  ) {
    const sc = h.scene;
    this.local = new Reskin(sc.textures);
    skinTextures(sc.textures); // textures the level generated (chests, traps, silhouettes)
    loadHdSkin(sc, armor()); // the equipped armor's recoloured parts (if changed since boot)
    sc.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.local.restore();
      for (const p of this.puppets.values()) p.release();
      this.puppets.clear();
      this.twins = [];
    });
    // Rakan's and the rigged enemies' own sheets draw nothing (after-images included): the rigs draw them
    if (!sc.textures.exists('hd2_blank'))
      sc.textures.addCanvas('hd2_blank', document.createElement('canvas'));
    const blank = sc.textures.get('hd2_blank').source[0]!;
    for (const key of sc.textures.getTextureKeys()) {
      if (!RIGGED.test(key)) continue;
      const tex = sc.textures.get(key);
      for (const name of tex.getFrameNames())
        this.local.frame(tex.get(name), 'hd2_blank', 0, 0, blank.width, blank.height);
    }
    h.dark()?.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (theme) this.buildTerrain(THEMES[theme]);
  }

  private buildTerrain(th: (typeof THEMES)[HdTheme]): void {
    const sc = this.h.scene;
    // half of the level tint (a sunset level stays warm, the haze stays light)
    const soft = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(0xffffff),
      Phaser.Display.Color.ValueToColor(this.tint),
      100,
      50,
    );
    const bgTint = Phaser.Display.Color.GetColor(soft.r, soft.g, soft.b);
    for (const o of this.h.pixelTerrain())
      (o as unknown as { setVisible(v: boolean): void }).setVisible(false);
    this.far = sc.add
      .tileSprite(0, 0, GAME_W, GAME_H, th.far)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.bg)
      .setTileScale(1 / RENDER.scale)
      .setTint(bgTint);
    this.near = sc.add
      .tileSprite(0, 0, GAME_W, GAME_H, th.near)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.bg + 1)
      .setTileScale(1 / RENDER.scale)
      .setTint(bgTint);
    if (th.veil) this.h.dark()?.setAlpha(0.45);
    const terr = HD_SHEETS['__terrain' + th.suffix] as unknown as TerrainInfo;
    // the fake-wall tile (a frame of the pixel terrain) -> an HD stone tile, for this level only
    if (sc.textures.exists('terrain') && sc.textures.get('terrain').has('fw')) {
      const id = terr.interior.d1[0]!;
      const cols = Math.floor(
        (terr.w - terr.margin * 2 + terr.spacing) / (terr.tile + terr.spacing),
      );
      this.local.frame(
        sc.textures.get('terrain').get('fw'),
        'hd2___terrain' + th.suffix,
        terr.margin + (id % cols) * (terr.tile + terr.spacing),
        terr.margin + Math.floor(id / cols) * (terr.tile + terr.spacing),
        terr.tile,
        terr.tile,
      );
    }
    const g = this.h.ground;
    const W = g.layer.width;
    const H = g.layer.height;
    const map = sc.make.tilemap({
      tileWidth: terr.tile,
      tileHeight: terr.tile,
      width: W,
      height: H,
    });
    const ts = map.addTilesetImage(
      'hd_terrain',
      'hd2___terrain' + th.suffix,
      terr.tile,
      terr.tile,
      terr.margin,
      terr.spacing,
      1,
    );
    const layer = ts && map.createBlankLayer('hd', ts, 0, 0);
    if (!layer) return;
    const stone = (x: number, y: number): boolean =>
      x < 0 || y < 0 || x >= W || y >= H || this.h.cell(x, y) === 1;
    const wood = (x: number, y: number): boolean =>
      x >= 0 && x < W && y >= 0 && y < H && this.h.cell(x, y) === 2;
    const hash = (x: number, y: number): number => ((x * 73856093) ^ (y * 19349663)) >>> 0;
    // distance (in tiles, up to 3) from open air: deep rock is darker
    const deep = (x: number, y: number): number => {
      for (let r = 1; r <= 3; r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) if (!stone(x + dx, y + dy)) return r;
      return 4;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = this.h.cell(x, y);
        if (c === 1) {
          const m =
            (stone(x, y - 1) ? 1 : 0) |
            (stone(x + 1, y) ? 2 : 0) |
            (stone(x, y + 1) ? 4 : 0) |
            (stone(x - 1, y) ? 8 : 0);
          const n = m & 1 && m & 2;
          const e = m & 4 && m & 2;
          const s = m & 4 && m & 8;
          const w = m & 1 && m & 8;
          const k =
            (n && stone(x + 1, y - 1) ? 1 : 0) |
            (e && stone(x + 1, y + 1) ? 2 : 0) |
            (s && stone(x - 1, y + 1) ? 4 : 0) |
            (w && stone(x - 1, y - 1) ? 8 : 0);
          let ids = terr.blob[`${m},${k}`];
          if (m === 15 && k === 15) ids = deep(x, y) >= 3 ? terr.interior.d2 : terr.interior.d1;
          if (ids?.length) layer.putTileAt(1 + ids[hash(x, y) % ids.length]!, x, y);
        } else if (c === 2) {
          const l = wood(x - 1, y);
          const r = wood(x + 1, y);
          layer.putTileAt(
            1 + terr.planks[l && r ? 'mid' : l ? 'right' : r ? 'left' : 'single'],
            x,
            y,
          );
        }
      }
    }
    layer.setScale(1 / RENDER.scale).setDepth(DEPTH.tiles);
    // the back wall: same cells, one calm faded tone (no per-tile shading: it showed as squares)
    const back = this.h.back();
    const bw = HD_SHEETS['__backwall' + th.suffix] as unknown as TerrainInfo;
    if (back) {
      const bmap = sc.make.tilemap({
        tileWidth: bw.tile,
        tileHeight: bw.tile,
        width: W,
        height: H,
      });
      const bts = bmap.addTilesetImage(
        'hd_back',
        'hd2___backwall' + th.suffix,
        bw.tile,
        bw.tile,
        bw.margin,
        bw.spacing,
        1,
      );
      const bl = bts && bmap.createBlankLayer('hdback', bts, 0, 0);
      if (bl) {
        back.forEachTile((t) => {
          if (t.index <= 0) return;
          bl.putTileAt(1 + (hash(t.x * 3 + 1, t.y * 7 + 2) % (bw.n ?? 12)), t.x, t.y);
        });
        bl.setScale(1 / RENDER.scale)
          .setDepth(back.depth)
          .setAlpha(0.72);
      }
    }
  }

  /** HD twins for the tiled sprites whose texture has an HD tile (made once the level is built). */
  private makeTwins(): void {
    const sc = this.h.scene;
    const TILES: Record<string, string> = {
      trap_sand: 'hd2___sandtile',
      trap_chain: 'hd2___chaintile',
      gate: 'hd2___gatetile',
    };
    for (const o of [...sc.children.list]) {
      if (!(o instanceof Phaser.GameObjects.TileSprite)) continue;
      // a tiled sprite's own texture is its generated pattern canvas: the source is displayTexture
      const hd =
        TILES[
          (o as unknown as { displayTexture?: Phaser.Textures.Texture }).displayTexture?.key ??
            o.texture.key
        ];
      if (!hd || !sc.textures.exists(hd)) continue;
      const twin = sc.add
        .tileSprite(o.x, o.y, o.width, o.height, hd)
        .setOrigin(o.originX, o.originY)
        .setTileScale(1 / RENDER.scale);
      (o as unknown as { willRender: () => boolean }).willRender = () => false;
      this.twins.push([o, twin]);
    }
  }

  private syncTwins(): void {
    for (const [o, t] of this.twins) {
      t.setVisible(o.visible && o.active)
        .setPosition(o.x, o.y)
        .setDepth(o.depth)
        .setAlpha(o.alpha);
      if (t.width !== o.width || t.height !== o.height) t.setSize(o.width, o.height);
    }
  }

  /**
   * A fallen foe's weapon, shield or helm flies off: the part's picture is copied where it hangs, the
   * original is hidden, and the copy tumbles away and crumbles (no body parts, no blood).
   */
  debris(s: Shadowed, dir: 1 | -1): void {
    const pup = this.puppets.get(s);
    if (!pup) return;
    const sc = this.h.scene;
    const found = pup.rig.partsMatching(/weapon|shield|spear|bow|halberd|helm|bucket|cauldron|pot|blade|sword|turret|staff|ram/i).slice(0, 2);
    for (const { name, img } of found) {
      const m = img.getWorldTransformMatrix();
      const d = m.decomposeMatrix();
      const piece = sc.add
        .image(d.translateX, d.translateY, img.texture.key)
        .setOrigin(img.originX, img.originY)
        .setScale(d.scaleX, d.scaleY)
        .setRotation(d.rotation)
        .setTint(img.tintTopLeft)
        .setDepth(s.depth + 1);
      pup.hidden.add(name);
      const fly = Phaser.Math.Between(34, 74) * dir;
      sc.tweens.add({ targets: piece, x: piece.x + fly, y: piece.y - Phaser.Math.Between(16, 34), angle: piece.angle + dir * Phaser.Math.Between(180, 420), duration: 340, ease: 'Quad.out' });
      sc.tweens.add({
        targets: piece,
        y: piece.y + 26,
        delay: 340,
        duration: 380,
        ease: 'Quad.in',
        onComplete: () => {
          sc.tweens.add({ targets: piece, alpha: 0, duration: 260, ease: 'Stepped', easeParams: [4], onComplete: () => piece.destroy() });
        },
      });
    }
  }

  /** The rig container that draws this sprite (Lion's Strike captures it), if it has one. */
  visualOf(s: Shadowed): Phaser.GameObjects.Container | undefined {
    return this.puppets.get(s)?.rig.c;
  }

  /** Every frame (after the game update): backdrop scroll, rigs, foreground fade. */
  update(dt: number): void {
    const sc = this.h.scene;
    const cam = sc.cameras.main;
    if (!this.twinsMade) {
      this.twinsMade = true;
      this.makeTwins();
    }
    this.syncTwins();
    if (this.far && this.near) {
      this.far.setSize(GAME_W, GAME_H).setTilePosition(cam.scrollX * 0.1 * RENDER.scale, 0);
      this.near.setSize(GAME_W, GAME_H).setTilePosition(cam.scrollX * 0.3 * RENDER.scale, 0);
    }
    const p = this.h.player();
    if (!this.puppets.has(p))
      this.puppets.set(
        p,
        new Puppet(sc, p, RAKAN_RIG, HD_PARTS, 'rakan', () => ({
          ...this.h.rakan(),
          gateThrow: this.gateT,
        })),
      );
    const carry = String(this.h.rakan().carry ?? 'none');
    if (this.lastCarry === 'carry' && carry === 'none') this.gateT = 0;
    this.lastCarry = carry;
    this.gateT = Math.min(1, this.gateT + dt / 0.35);
    for (const e of this.h.enemies()) {
      const r = RIGS[e.id];
      if (r && !this.puppets.has(e) && e.active)
        this.puppets.set(e, new Puppet(sc, e, r, HD_PARTS, PREFIX[e.id] ?? e.id));
    }
    for (const [s, pup] of this.puppets) {
      if (pup.gone) {
        pup.release();
        this.puppets.delete(s);
        continue;
      }
      // off-screen rigs are neither posed nor drawn
      const near =
        s.x > cam.scrollX - 64 &&
        s.x < cam.scrollX + GAME_W + 64 &&
        s.y > cam.scrollY - 64 &&
        s.y < cam.scrollY + GAME_H + 96;
      pup.rig.c.setVisible(near);
      if (near) pup.update(dt);
    }
    // foreground silhouettes (scroll factor 1.15 x, 0 y): half-transparent while Rakan is behind one
    const px = p.x - cam.scrollX;
    const py = p.y - 14 - cam.scrollY;
    const k = Math.min(1, dt * 8);
    for (const img of this.h.foreground()) {
      const sx = img.x - cam.scrollX * img.scrollFactorX;
      const left = sx - img.displayWidth * img.originX;
      const top = img.y - img.displayHeight * img.originY;
      const inside = (x: number, y: number): boolean => x > left - 6 && x < left + img.displayWidth + 6 && y > top && y < top + img.displayHeight;
      let behind = inside(px, py);
      // a foe behind it counts too: nothing in front ever hides the fight
      if (!behind) for (const e of this.h.enemies()) if (e.active && inside(e.x - cam.scrollX * img.scrollFactorX, e.y - 14 - cam.scrollY)) behind = true;
      img.setAlpha(img.alpha + ((behind ? 0.4 : ((img.getData('a') as number | undefined) ?? 0.88)) - img.alpha) * k);
    }
  }
}
