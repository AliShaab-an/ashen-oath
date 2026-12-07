import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, RENDER } from '../core/depth';
import { ARCHER_RIG, BAT_RIG, COBRA_RIG, HUSK_RIG, JACKAL_RIG, RAKAN_RIG, SCORPION_RIG, SHIELD_RIG } from './characters';
import { refreshCrops, Reskin, texts, type SheetInfo } from './reskin';
import { Puppet, type PartInfo, type RigSpec, type Shadowed } from './rig';

/**
 * HD cartoon style test (debug key 0 in level 1-1, dev builds). Art only: physics, levels and
 * hitboxes are untouched. When on, the canvas renders at 4x with every camera zoomed 4x (so world
 * units stay the same) and everything on screen is drawn in one ink style:
 *  - characters: cutout rigs that shadow the game sprites (Rakan and all seven 1-1 enemy types);
 *  - terrain and back walls: HD tile layers built from the same map;
 *  - every other texture (props, decor, traps, pickups, Sefa, portraits, effects, HUD icons,
 *    foreground silhouettes): its frames are re-pointed at an HD sheet (see reskin.ts);
 *  - text: a rounded font at 4x resolution; soft light textures are filtered smoothly.
 * Art: scripts/art/styletest_hd.py (+ styletest_hd_world.py) -> public/assets/styletest_hd/.
 */
export const HD_SCALE = 4;
const DIR = 'assets/styletest_hd/';
const FONT = 'HDFredoka';

export interface HdHost {
  scene: Phaser.Scene;
  ground: Phaser.Tilemaps.TilemapLayer;
  back(): Phaser.Tilemaps.TilemapLayer | undefined;
  /** cells: 0 empty, 1 stone, 2 one-way wood */
  cell(x: number, y: number): number;
  pixelArt(): Phaser.GameObjects.GameObject[];
  dark(): Phaser.GameObjects.RenderTexture | undefined;
  player(): Shadowed;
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
};
/** soft textures (light pools, shafts, the darkness mask): just filtered smoothly at 4x */
const SOFT = ['glow', 'ray', 'lightmask'];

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
type Sheets = Record<string, SheetInfo | TerrainInfo>;

export class HdStyleTest {
  on = false;
  private loading = false;
  private parts: Record<string, PartInfo> | null = null;
  private sheets: Sheets | null = null;
  private tiles?: Phaser.Tilemaps.TilemapLayer;
  private backTiles?: Phaser.Tilemaps.TilemapLayer;
  private far?: Phaser.GameObjects.TileSprite;
  private near?: Phaser.GameObjects.TileSprite;
  private twins: [Phaser.GameObjects.TileSprite, Phaser.GameObjects.TileSprite][] = [];
  private puppets = new Map<Shadowed, Puppet>();
  private hidden: Phaser.GameObjects.GameObject[] = [];
  private reskin: Reskin;
  private styled = new Map<Phaser.GameObjects.Text, { family: string; res: number; stroke: number; color: string; style: string }>();
  private frameNo = 0;

  constructor(private readonly h: HdHost) {
    this.reskin = new Reskin(h.scene.textures);
    h.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.set(false));
  }

  toggle(): void {
    if (this.loading) return;
    if (this.parts) return this.set(!this.on);
    // first use: load the vector art (rasterised by the browser) and the font
    const sc = this.h.scene;
    this.loading = true;
    const loadArt = (): void => {
      const parts = sc.cache.json.get('hd_parts') as Record<string, PartInfo>;
      const sheets = sc.cache.json.get('hd_sheets') as Sheets;
      const svg = (key: string, file: string, w: number, h: number): void => {
        if (!sc.textures.exists(key)) sc.load.svg(key, `${DIR}${file}.svg`, { width: w, height: h });
      };
      for (const [name, p] of Object.entries(parts)) svg(`hd_${name}`, name, p.w, p.h);
      for (const name of ['bg_far', 'bg_near']) svg(`hd_${name}`, name, 1536, 864);
      for (const [key, info] of Object.entries(sheets)) svg(`hd2_${key}`, info.file, info.w, info.h);
      const font = new FontFace(FONT, `url(${DIR}fonts/Fredoka.ttf)`, { weight: '300 700' });
      const fontReady = font.load().then((f) => document.fonts.add(f)).catch(() => undefined);
      const done = (): void => {
        for (const key of sc.textures.getTextureKeys()) if (key.startsWith('hd_') || key.startsWith('hd2_')) sc.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
        void fontReady.then(() => {
          this.parts = parts;
          this.sheets = sheets;
          this.loading = false;
          this.set(true);
        });
      };
      if (sc.load.list.size === 0) return done();
      sc.load.once(Phaser.Loader.Events.COMPLETE, done);
      sc.load.start();
    };
    if (sc.cache.json.exists('hd_sheets')) return loadArt();
    sc.load.json('hd_parts', `${DIR}parts.json`);
    sc.load.json('hd_sheets', `${DIR}sheets.json`);
    sc.load.once(Phaser.Loader.Events.COMPLETE, () => window.setTimeout(loadArt, 0));
    sc.load.start();
  }

  private scenes(): Phaser.Scene[] {
    const hud = this.h.scene.game.scene.getScene('Hud');
    return [this.h.scene, ...(hud?.sys.isActive() ? [hud] : [])];
  }

  private set(on: boolean): void {
    if (on === this.on || !this.parts) return;
    this.on = on;
    const sc = this.h.scene;
    const game = sc.game;
    RENDER.scale = on ? HD_SCALE : 1;
    game.scale.setGameSize(GAME_W * RENDER.scale, GAME_H * RENDER.scale);
    for (const s of this.scenes()) {
      const cam = s.cameras?.main as Phaser.Cameras.Scene2D.Camera | undefined;
      if (!cam) continue; // (a scene shutting down has no cameras left)
      cam.setSize(GAME_W * RENDER.scale, GAME_H * RENDER.scale);
      cam.setOrigin(on ? 0 : 0.5, on ? 0 : 0.5).setZoom(RENDER.scale);
      if (s === sc) {
        cam.useBounds = !on; // clamped by hand (bounds assume a centred origin)
        cam.setRoundPixels(!on);
      }
      // Phaser computes worldView (used for tile culling) as if the origin were centred: with a
      // top-left origin the view starts at the scroll position, so fix it after every preRender.
      const pc = cam as unknown as { preRender: () => void };
      if (on) {
        const orig = Object.getPrototypeOf(cam).preRender as () => void;
        pc.preRender = function (this: Phaser.Cameras.Scene2D.Camera) {
          orig.call(this);
          this.worldView.setTo(this.scrollX, this.scrollY, this.width / this.zoom, this.height / this.zoom);
        };
      } else delete (pc as { preRender?: unknown }).preRender;
    }
    const linear = on ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST;
    for (const k of SOFT) if (sc.textures.exists(k)) sc.textures.get(k).setFilter(linear);
    this.h.dark()?.texture.setFilter(linear);
    if (on) {
      this.build();
      this.skinTextures();
      this.hidden = this.h.pixelArt().filter((o) => (o as unknown as { visible: boolean }).visible);
      for (const o of this.hidden) (o as unknown as { setVisible(v: boolean): void }).setVisible(false);
      this.h.dark()?.setAlpha(0.45);
      this.restyleTexts();
    } else {
      this.reskin.restore();
      for (const s of this.scenes()) if (s.children) refreshCrops(s.children.list);
      for (const o of this.hidden) if (o.scene) (o as unknown as { setVisible(v: boolean): void }).setVisible(true);
      this.hidden = [];
      for (const p of this.puppets.values()) p.release();
      this.puppets.clear();
      this.h.dark()?.setAlpha(1);
      for (const [t, s] of this.styled) if (t.scene) t.setFontFamily(s.family).setFontStyle(s.style).setStroke(s.color, s.stroke).setResolution(s.res);
      this.styled.clear();
    }
    this.tiles?.setVisible(on);
    this.backTiles?.setVisible(on && !!this.h.back());
    this.far?.setVisible(on);
    this.near?.setVisible(on);
    for (const [px, hd] of this.twins) {
      px.setVisible(!on);
      hd.setVisible(on);
    }
  }

  /** Re-point every pixel texture that has an HD sheet; characters' own sheets go blank (the rigs draw them). */
  private skinTextures(): void {
    const sc = this.h.scene;
    const sheets = this.sheets!;
    for (const [key, info] of Object.entries(sheets)) if (!key.startsWith('__')) this.reskin.sheet(key, `hd2_${key}`, info as SheetInfo);
    // the fake wall tile (a frame of the pixel terrain) -> an HD stone tile
    const terr = sheets['__terrain'] as TerrainInfo;
    if (sc.textures.exists('terrain') && sc.textures.get('terrain').has('fw')) {
      const id = terr.interior.d1[0]!;
      const cols = Math.floor((terr.w - terr.margin * 2 + terr.spacing) / (terr.tile + terr.spacing));
      this.reskin.frame(sc.textures.get('terrain').get('fw'), 'hd2___terrain', terr.margin + (id % cols) * (terr.tile + terr.spacing), terr.margin + Math.floor(id / cols) * (terr.tile + terr.spacing), terr.tile, terr.tile);
    }
    // Rakan's and the rigged enemies' sheets: any leftover use (dodge after-images) draws nothing
    if (!sc.textures.exists('hd2_blank')) sc.textures.addCanvas('hd2_blank', document.createElement('canvas'));
    const blank = sc.textures.get('hd2_blank').source[0]!;
    for (const key of sc.textures.getTextureKeys()) {
      if (!/^(rakan_|sand_husk_|cursed_archer_|shieldbearer_|tomb_bat_|desert_jackal_|sand_cobra_|dune_scorpion_)/.test(key)) continue;
      const tex = sc.textures.get(key);
      for (const name of tex.getFrameNames()) this.reskin.frame(tex.get(name), 'hd2_blank', 0, 0, blank.width, blank.height);
    }
    for (const s of this.scenes()) refreshCrops(s.children.list);
  }

  /** Text in the rounded HD font, rendered at 4x (new texts are picked up as they appear). */
  private restyleTexts(): void {
    for (const s of this.scenes()) {
      if (!s.children) continue;
      for (const t of texts(s.children.list)) {
        if (this.styled.has(t)) continue;
        const st = t.style;
        this.styled.set(t, { family: st.fontFamily, res: st.resolution, stroke: st.strokeThickness, color: st.stroke as string, style: st.fontStyle });
        t.setFontFamily(FONT).setFontStyle('600').setResolution(HD_SCALE);
        t.setStroke((st.stroke as string) && st.strokeThickness ? (st.stroke as string) : '#120E14', Math.max(st.strokeThickness, 2));
      }
    }
  }

  /** The HD tile layers, the backdrop and twins for tiled sprites (once). */
  private build(): void {
    const sc = this.h.scene;
    if (!this.far) {
      this.far = sc.add.tileSprite(0, 0, GAME_W, GAME_H, 'hd_bg_far').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.bg).setTileScale(1 / HD_SCALE);
      this.near = sc.add.tileSprite(0, 0, GAME_W, GAME_H, 'hd_bg_near').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.bg + 1).setTileScale(1 / HD_SCALE);
      // sand pits: tiled sprites cache their pattern, so they get an HD twin instead of a re-skin
      for (const o of sc.children.list) {
        if (!(o instanceof Phaser.GameObjects.TileSprite) || o.texture.key !== 'trap_sand') continue;
        const hd = sc.add.tileSprite(o.x, o.y, o.width, o.height, 'hd2___sandtile').setOrigin(o.originX, o.originY).setDepth(o.depth).setAlpha(o.alpha).setTileScale(1 / HD_SCALE);
        this.twins.push([o, hd]);
      }
    }
    if (this.tiles) return;
    const terr = this.sheets!['__terrain'] as TerrainInfo;
    const g = this.h.ground;
    const W = g.layer.width;
    const H = g.layer.height;
    const map = sc.make.tilemap({ tileWidth: terr.tile, tileHeight: terr.tile, width: W, height: H });
    const ts = map.addTilesetImage('hd_terrain', 'hd2___terrain', terr.tile, terr.tile, terr.margin, terr.spacing, 1);
    const layer = ts && map.createBlankLayer('hd', ts, 0, 0);
    if (!layer) return;
    const stone = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || this.h.cell(x, y) === 1;
    const wood = (x: number, y: number): boolean => x >= 0 && x < W && y >= 0 && y < H && this.h.cell(x, y) === 2;
    const hash = (x: number, y: number): number => ((x * 73856093) ^ (y * 19349663)) >>> 0;
    // distance (in tiles, up to 3) from open air: deep rock is darker
    const deep = (x: number, y: number): number => {
      for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!stone(x + dx, y + dy)) return r;
      return 4;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = this.h.cell(x, y);
        if (c === 1) {
          const m = (stone(x, y - 1) ? 1 : 0) | (stone(x + 1, y) ? 2 : 0) | (stone(x, y + 1) ? 4 : 0) | (stone(x - 1, y) ? 8 : 0);
          const n = (m & 1) && (m & 2);
          const e = (m & 4) && (m & 2);
          const s = (m & 4) && (m & 8);
          const w = (m & 1) && (m & 8);
          const k = (n && stone(x + 1, y - 1) ? 1 : 0) | (e && stone(x + 1, y + 1) ? 2 : 0) | (s && stone(x - 1, y + 1) ? 4 : 0) | (w && stone(x - 1, y - 1) ? 8 : 0);
          let ids = terr.blob[`${m},${k}`];
          if (m === 15 && k === 15) ids = deep(x, y) >= 3 ? terr.interior.d2 : terr.interior.d1;
          if (ids?.length) layer.putTileAt(1 + ids[hash(x, y) % ids.length]!, x, y);
        } else if (c === 2) {
          const l = wood(x - 1, y);
          const r = wood(x + 1, y);
          layer.putTileAt(1 + terr.planks[l && r ? 'mid' : l ? 'right' : r ? 'left' : 'single'], x, y);
        }
      }
    }
    this.tiles = layer.setScale(1 / HD_SCALE).setDepth(DEPTH.tiles).setVisible(false);
    // the back wall: same cells and the same ambient shading as the pixel one, thinner and faded
    const back = this.h.back();
    const bw = this.sheets!['__backwall'] as TerrainInfo;
    if (back) {
      const bmap = sc.make.tilemap({ tileWidth: bw.tile, tileHeight: bw.tile, width: W, height: H });
      const bts = bmap.addTilesetImage('hd_back', 'hd2___backwall', bw.tile, bw.tile, bw.margin, bw.spacing, 1);
      const bl = bts && bmap.createBlankLayer('hdback', bts, 0, 0);
      if (bl) {
        back.forEachTile((t) => {
          if (t.index <= 0) return;
          const nt = bl.putTileAt(1 + (hash(t.x, t.y) % (bw.n ?? 8)), t.x, t.y);
          nt.tint = t.tint;
        });
        this.backTiles = bl.setScale(1 / HD_SCALE).setDepth(back.depth).setAlpha(0.88).setVisible(false);
      }
    }
  }

  /** Camera bounds by hand while zoomed (Phaser's bounds assume a centred camera origin). */
  clamp(cam: Phaser.Cameras.Scene2D.Camera): void {
    if (!this.on) return;
    const g = this.h.ground;
    cam.scrollX = Phaser.Math.Clamp(cam.scrollX, 0, Math.max(0, g.layer.widthInPixels - GAME_W));
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY, 0, Math.max(0, g.layer.heightInPixels - GAME_H));
  }

  /** Every frame (after the game update): follow sprites, scroll the backdrop, pick up new texts. */
  update(dt: number): void {
    if (!this.on || !this.parts) return;
    const sc = this.h.scene;
    const cam = sc.cameras.main;
    if (this.far && this.near) {
      this.far.setSize(GAME_W, GAME_H).setTilePosition(cam.scrollX * 0.1 * HD_SCALE, 0);
      this.near.setSize(GAME_W, GAME_H).setTilePosition(cam.scrollX * 0.3 * HD_SCALE, 0);
    }
    if (++this.frameNo % 10 === 0) this.restyleTexts();
    const p = this.h.player();
    if (!this.puppets.has(p)) this.puppets.set(p, new Puppet(sc, p, RAKAN_RIG, this.parts, 'rakan'));
    for (const e of this.h.enemies()) {
      const r = RIGS[e.id];
      if (r && !this.puppets.has(e) && e.active) this.puppets.set(e, new Puppet(sc, e, r, this.parts, e.id));
    }
    for (const [s, pup] of this.puppets) {
      if (pup.gone) {
        pup.release();
        this.puppets.delete(s);
        continue;
      }
      // off-screen rigs are neither posed nor drawn
      const near = s.x > cam.scrollX - 64 && s.x < cam.scrollX + GAME_W + 64 && s.y > cam.scrollY - 64 && s.y < cam.scrollY + GAME_H + 96;
      pup.rig.c.setVisible(near);
      if (near) pup.update(dt);
    }
  }
}

// dev only: lets a browser console lay out a pose gallery
if (import.meta.env.DEV) Object.assign(window, { __hd: { Puppet, RAKAN_RIG, HUSK_RIG, ARCHER_RIG, SHIELD_RIG, BAT_RIG, JACKAL_RIG, COBRA_RIG, SCORPION_RIG } });
