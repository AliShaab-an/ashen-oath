import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, RENDER } from '../core/depth';
import { ARCHER_RIG, HUSK_RIG, RAKAN_RIG } from './characters';
import { Puppet, type PartInfo, type RigSpec, type Shadowed } from './rig';

/**
 * HD cartoon style test (debug key 0 in level 1-1). Art only: physics, levels and hitboxes are
 * untouched. When on, the canvas renders at 4x with every camera zoomed 4x (so world units stay the
 * same), and vector art from public/assets/styletest_hd/ replaces Rakan, Sand Husks, Cursed Archers,
 * the tomb tiles and the backdrop. Everything else (props, FX, HUD, other enemies) is the pixel art,
 * shown 4x. Built by scripts/art/styletest_hd.py.
 */
export const HD_SCALE = 4;
const DIR = 'assets/styletest_hd/';

export interface HdHost {
  scene: Phaser.Scene;
  ground: Phaser.Tilemaps.TilemapLayer;
  /** cells: 0 empty, 1 stone, 2 one-way wood */
  cell(x: number, y: number): number;
  pixelArt(): Phaser.GameObjects.GameObject[];
  dark(): Phaser.GameObjects.RenderTexture | undefined;
  player(): Shadowed;
  enemies(): (Shadowed & { id: string })[];
}

const RIGS: Record<string, [RigSpec, string]> = {
  sand_husk: [HUSK_RIG, 'sand_husk'],
  cursed_archer: [ARCHER_RIG, 'cursed_archer'],
};

export class HdStyleTest {
  on = false;
  private loading = false;
  private parts: Record<string, PartInfo> | null = null;
  private tiles?: Phaser.Tilemaps.TilemapLayer;
  private far?: Phaser.GameObjects.TileSprite;
  private near?: Phaser.GameObjects.TileSprite;
  private puppets = new Map<Shadowed, Puppet>();
  private hidden: Phaser.GameObjects.GameObject[] = [];

  constructor(private readonly h: HdHost) {
    h.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.set(false));
  }

  toggle(): void {
    if (this.loading) return;
    if (this.parts) return this.set(!this.on);
    // first use: load the vector art (rasterised by the browser at 4x)
    const sc = this.h.scene;
    this.loading = true;
    // (the loader skips keys that are already cached, so a later level restart costs nothing)
    const loadArt = (): void => {
      const parts = sc.cache.json.get('hd_parts') as Record<string, PartInfo>;
      const names = [...Object.keys(parts), 'bg_far', 'bg_near'];
      for (const name of names) {
        if (sc.textures.exists(`hd_${name}`)) continue;
        const size = parts[name] ?? { w: 1536, h: 864 };
        sc.load.svg(`hd_${name}`, `${DIR}${name}.svg`, { width: size.w, height: size.h });
      }
      const done = (): void => {
        for (const name of names) sc.textures.get(`hd_${name}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
        this.parts = parts;
        this.loading = false;
        this.set(true);
      };
      if (sc.load.list.size === 0) return done();
      sc.load.once(Phaser.Loader.Events.COMPLETE, done);
      sc.load.start();
    };
    if (sc.cache.json.exists('hd_parts')) return loadArt();
    sc.load.json('hd_parts', `${DIR}parts.json`);
    sc.load.once(Phaser.Loader.Events.COMPLETE, () => window.setTimeout(loadArt, 0));
    sc.load.start();
  }

  private set(on: boolean): void {
    if (on === this.on || !this.parts) return;
    this.on = on;
    const sc = this.h.scene;
    const game = sc.game;
    RENDER.scale = on ? HD_SCALE : 1;
    game.scale.setGameSize(GAME_W * RENDER.scale, GAME_H * RENDER.scale);
    for (const s of [sc, game.scene.getScene('Hud')]) {
      if (!s?.sys.isActive()) continue;
      const cam = s.cameras.main;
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
    if (on) {
      this.build();
      this.hidden = this.h.pixelArt().filter((o) => (o as unknown as { visible: boolean }).visible);
      for (const o of this.hidden) (o as unknown as { setVisible(v: boolean): void }).setVisible(false);
      this.h.dark()?.setAlpha(0.6);
    } else {
      for (const o of this.hidden) if (o.scene) (o as unknown as { setVisible(v: boolean): void }).setVisible(true);
      this.hidden = [];
      for (const p of this.puppets.values()) p.release();
      this.puppets.clear();
      this.h.dark()?.setAlpha(1);
    }
    this.tiles?.setVisible(on);
    this.far?.setVisible(on);
    this.near?.setVisible(on);
  }

  /** The HD tile layer and backdrop (once). */
  private build(): void {
    const sc = this.h.scene;
    if (!this.far) {
      this.far = sc.add.tileSprite(0, 0, GAME_W, GAME_H, 'hd_bg_far').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.bg).setTileScale(1 / HD_SCALE);
      this.near = sc.add.tileSprite(0, 0, GAME_W, GAME_H, 'hd_bg_near').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.bg + 1).setTileScale(1 / HD_SCALE);
    }
    if (this.tiles) return;
    const info = this.parts!['tiles_tomb'] as PartInfo & { tile: number; margin: number; spacing: number; plankRow: number; cols: number };
    const g = this.h.ground;
    const W = g.layer.width;
    const H = g.layer.height;
    const map = sc.make.tilemap({ tileWidth: info.tile, tileHeight: info.tile, width: W, height: H });
    const ts = map.addTilesetImage('hd_tiles', 'hd_tiles_tomb', info.tile, info.tile, info.margin, info.spacing, 1);
    const layer = ts && map.createBlankLayer('hd', ts, 0, 0);
    if (!layer) return;
    const stone = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || this.h.cell(x, y) === 1;
    const wood = (x: number, y: number): boolean => x >= 0 && x < W && y >= 0 && y < H && this.h.cell(x, y) === 2;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = this.h.cell(x, y);
        if (c === 1) {
          const m = (stone(x, y - 1) ? 1 : 0) | (stone(x + 1, y) ? 2 : 0) | (stone(x, y + 1) ? 4 : 0) | (stone(x - 1, y) ? 8 : 0);
          const k = (stone(x + 1, y - 1) ? 1 : 0) | (stone(x + 1, y + 1) ? 2 : 0) | (stone(x - 1, y + 1) ? 4 : 0) | (stone(x - 1, y - 1) ? 8 : 0);
          layer.putTileAt(1 + (m | (k << 4)), x, y);
        } else if (c === 2) {
          const l = wood(x - 1, y);
          const r = wood(x + 1, y);
          layer.putTileAt(1 + info.plankRow * info.cols + (l && r ? 2 : l ? 3 : r ? 1 : 0), x, y);
        }
      }
    }
    this.tiles = layer.setScale(1 / HD_SCALE).setDepth(DEPTH.tiles).setVisible(false);
  }

  /** Camera bounds by hand while zoomed (Phaser's bounds assume a centred camera origin). */
  clamp(cam: Phaser.Cameras.Scene2D.Camera): void {
    if (!this.on) return;
    const g = this.h.ground;
    cam.scrollX = Phaser.Math.Clamp(cam.scrollX, 0, Math.max(0, g.layer.widthInPixels - GAME_W));
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY, 0, Math.max(0, g.layer.heightInPixels - GAME_H));
  }

  /** Every frame (after the game update): follow sprites, scroll the backdrop, clamp the camera. */
  update(dt: number): void {
    if (!this.on || !this.parts) return;
    const sc = this.h.scene;
    const cam = sc.cameras.main;
    if (this.far && this.near) {
      this.far.setSize(GAME_W, GAME_H).setTilePosition(cam.scrollX * 0.1 * HD_SCALE, 0);
      this.near.setSize(GAME_W, GAME_H).setTilePosition(cam.scrollX * 0.3 * HD_SCALE, 0);
    }
    const p = this.h.player();
    if (!this.puppets.has(p)) this.puppets.set(p, new Puppet(sc, p, RAKAN_RIG, this.parts, 'rakan'));
    for (const e of this.h.enemies()) {
      const r = RIGS[e.id];
      if (r && !this.puppets.has(e) && e.active) this.puppets.set(e, new Puppet(sc, e, r[0], this.parts, r[1]));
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
if (import.meta.env.DEV) Object.assign(window, { __hd: { Puppet, RAKAN_RIG, HUSK_RIG, ARCHER_RIG } });
