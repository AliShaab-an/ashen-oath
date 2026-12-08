import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, RENDER } from './depth';

/**
 * Lion's Strike, the signature ability (docs/GAME_DESIGN.md, "Powers"). An in-engine moment on the
 * ability button, not a new control: time slows, the camera pushes in, one white slash crosses the
 * screen and every foe in reach is cut in two (across for regular foes, down for tall or armored
 * ones). No blood: the halves part along an inked cut edge and crumble into sand.
 *
 * This class owns the presentation only (slow motion, push-in, the slash, the halves). The game
 * (GameScene) applies `slow` to its clock and `push` to its camera, and decides who is cut.
 */

type Phase = 'idle' | 'gather' | 'cut' | 'recover';

/** Real-time lengths (ms) of the phases that are not tied to the game clock. */
const CUT_MS = 420;
const RECOVER_MS = 320;
const GATHER_SLOW = 0.5;
const CUT_SLOW = 0.1;
const PUSH = 1.16;
/** The halves crumble this long (real ms) after the cut, then fade. */
const CRUMBLE_AT = 620;
const FADE_MS = 280;

interface Piece {
  img: Phaser.GameObjects.Image;
  rt: Phaser.GameObjects.RenderTexture;
  /** the pair shares one render texture: only the first owner destroys it */
  owner: boolean;
  born: number;
  /** cut direction: 'h' parts up/down, 'v' parts left/right */
  vx: number;
  vy: number;
  spin: number;
  crumbled: boolean;
  x0: number;
  y0: number;
  /** the cut runs this long (world px) and is vertical or horizontal */
  len: number;
  vertical: boolean;
}

export interface CutTarget {
  /** world centre of the foe and its visual size (world px) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** the rig container (or sprite) to capture */
  visual: Phaser.GameObjects.Container | Phaser.GameObjects.Sprite;
  vertical: boolean;
}

export class LionStrike {
  /** 1 = normal; the game multiplies its time step by this */
  slow = 1;
  /** 1 = normal; the game zooms its camera by this about Rakan */
  push = 1;
  private phase: Phase = 'idle';
  private t = 0;
  private pieces: Piece[] = [];
  private dim?: Phaser.GameObjects.Rectangle;
  private slash?: Phaser.GameObjects.Graphics;
  private edges?: Phaser.GameObjects.Graphics;
  private slashY = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  get active(): boolean {
    return this.phase !== 'idle';
  }

  /** Rakan starts gathering: slow down and push in. */
  begin(): void {
    this.phase = 'gather';
    this.t = 0;
    this.dim?.destroy();
    this.dim = this.scene.add
      .rectangle(0, 0, GAME_W * 2, GAME_H * 2, 0x0b0a14, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.fx + 4);
  }

  /** The cut: a white slash crosses the screen at Rakan's height and every target is cut apart. */
  strike(rakanScreenY: number, targets: CutTarget[]): void {
    this.phase = 'cut';
    this.t = 0;
    this.slashY = rakanScreenY;
    this.drawSlash(0);
    for (const tg of targets) this.cut(tg);
    this.scene.cameras.main.flash(110, 255, 250, 235);
  }

  /** Back to normal at once (scene restart, death, level end). */
  reset(): void {
    this.phase = 'idle';
    this.slow = 1;
    this.push = 1;
    this.dim?.destroy();
    this.dim = undefined;
    this.slash?.destroy();
    this.slash = undefined;
    for (const p of this.pieces) this.drop(p);
    this.pieces = [];
    this.edges?.destroy();
    this.edges = undefined;
  }

  /** Real (unscaled) milliseconds since the last frame. */
  update(realMs: number): void {
    this.t += realMs;
    switch (this.phase) {
      case 'gather': {
        const k = Phaser.Math.Clamp(this.t / 140, 0, 1);
        this.slow = 1 + (GATHER_SLOW - 1) * k;
        this.push = 1 + (PUSH - 1) * k;
        break;
      }
      case 'cut': {
        const k = Phaser.Math.Clamp(this.t / 90, 0, 1);
        this.slow = GATHER_SLOW + (CUT_SLOW - GATHER_SLOW) * k;
        this.push = PUSH;
        this.drawSlash(this.t);
        if (this.t >= CUT_MS) {
          this.phase = 'recover';
          this.t = 0;
        }
        break;
      }
      case 'recover': {
        const k = Phaser.Math.Clamp(this.t / RECOVER_MS, 0, 1);
        const e = k * k * (3 - 2 * k);
        this.slow = CUT_SLOW + (1 - CUT_SLOW) * e;
        this.push = PUSH + (1 - PUSH) * e;
        this.drawSlash(CUT_MS + this.t);
        if (k >= 1) {
          this.phase = 'idle';
          this.slow = 1;
          this.push = 1;
          this.slash?.destroy();
          this.slash = undefined;
        }
        break;
      }
      default:
        break;
    }
    if (this.dim) {
      const want = this.phase === 'idle' ? 0 : this.phase === 'recover' ? 0.18 * (1 - this.t / RECOVER_MS) : 0.3;
      this.dim.setAlpha(this.dim.alpha + (want - this.dim.alpha) * Math.min(1, realMs / 90));
      if (this.phase === 'idle' && this.dim.alpha < 0.01) {
        this.dim.destroy();
        this.dim = undefined;
      }
    }
    this.updatePieces(realMs);
  }

  // ------------------------------------------------------------------ the slash

  /** A tapered white blade of light across the screen, ink-edged, flaring then thinning. */
  private drawSlash(ms: number): void {
    this.slash ??= this.scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.fx + 5);
    const g = this.slash;
    g.clear();
    const grow = Phaser.Math.Clamp(ms / 70, 0, 1);
    const fade = Phaser.Math.Clamp(1 - (ms - 260) / 460, 0, 1);
    const thick = (1 - Math.pow(1 - grow, 3)) * 7 * (0.35 + 0.65 * fade);
    const w = GAME_W * 1.6;
    const x0 = GAME_W / 2 - w / 2;
    // the line tilts a little, as a swing would
    const tilt = -0.07;
    const y = this.slashY;
    const pt = (x: number, dy: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y + (x - GAME_W / 2) * tilt + dy);
    const blade = (k: number): Phaser.Math.Vector2[] => [pt(x0, 0), pt(x0 + w * 0.5, -thick * k), pt(x0 + w, 0), pt(x0 + w * 0.5, thick * k)];
    // clip to the grown length
    g.setAlpha(fade);
    g.fillStyle(0x120e14, 0.9).fillPoints(blade(1.5), true);
    g.fillStyle(0xfff4d0, 1).fillPoints(blade(1), true);
    g.fillStyle(0xffffff, 1).fillPoints(blade(0.45), true);
  }

  // ------------------------------------------------------------------ the halves

  /** Capture the foe's picture and replace it by two halves that part and crumble. */
  private cut(tg: CutTarget): void {
    const S = RENDER.scale;
    const w = Math.max(64, Math.ceil(tg.w + 26));
    const h = Math.max(64, Math.ceil(tg.h + 30));
    const rt = this.scene.make.renderTexture({ width: w * S, height: h * S }, false);
    const v = tg.visual;
    const px = v.x;
    const py = v.y;
    const sx = v.scaleX;
    const sy = v.scaleY;
    v.setPosition(w * S * 0.5 + (px - tg.x) * S, h * S * 0.5 + (py - tg.y) * S).setScale(sx * S, sy * S);
    rt.draw(v);
    v.setPosition(px, py).setScale(sx, sy);
    const key = `lion_${Math.random().toString(36).slice(2)}`;
    rt.saveTexture(key);
    const depth = DEPTH.enemies + 1;
    const mk = (crop: [number, number, number, number], ox: number, oy: number): Phaser.GameObjects.Image =>
      this.scene.add
        .image(tg.x + ox, tg.y + oy, key)
        .setScale(1 / S)
        .setCrop(...crop)
        .setDepth(depth);
    const W = w * S;
    const H = h * S;
    const a = tg.vertical ? mk([0, 0, W / 2, H], 0, 0) : mk([0, 0, W, H / 2], 0, 0);
    const b = tg.vertical ? mk([W / 2, 0, W / 2, H], 0, 0) : mk([0, H / 2, W, H / 2], 0, 0);
    const dir = tg.vertical ? [-1, 0] : [0, -1];
    const spin = (tg.vertical ? 1 : 0.7) * (Math.random() < 0.5 ? 1 : -1);
    const base = { rt, born: 0, crumbled: false };
    const len = tg.vertical ? tg.h : tg.w;
    this.pieces.push({ ...base, img: a, owner: true, vx: dir[0]!, vy: dir[1]!, spin: -spin, x0: a.x, y0: a.y, len, vertical: tg.vertical });
    this.pieces.push({ ...base, img: b, owner: false, vx: -dir[0]!, vy: -dir[1]!, spin, x0: b.x, y0: b.y, len, vertical: tg.vertical });
    rt.setVisible(false);
  }

  private updatePieces(realMs: number): void {
    const live: Piece[] = [];
    const edge = (this.edges ??= this.scene.add.graphics().setDepth(DEPTH.enemies + 2));
    edge.clear();
    for (const p of this.pieces) {
      p.born += realMs;
      const t = p.born;
      // part quickly, then drift: the push eases out
      const k = 1 - Math.pow(1 - Phaser.Math.Clamp(t / 360, 0, 1), 3);
      p.img.setPosition(p.x0 + p.vx * 9 * k, p.y0 + p.vy * 7 * k + (t > 360 ? ((t - 360) / 1000) * 14 : 0));
      p.img.setAngle(p.spin * 14 * k);
      // the inked cut edge: a bright seam on each half that cools off
      if (t < 460) {
        const a = 1 - t / 460;
        const h = p.len * 0.5;
        const [x1, y1, x2, y2] = p.vertical ? [p.img.x, p.img.y - h, p.img.x, p.img.y + h] : [p.img.x - h, p.img.y, p.img.x + h, p.img.y];
        edge.lineStyle(2.6, 0x120e14, a).lineBetween(x1, y1, x2, y2);
        edge.lineStyle(1.1, 0xfff4d0, a).lineBetween(x1, y1, x2, y2);
      }
      if (t >= CRUMBLE_AT && !p.crumbled) {
        p.crumbled = true;
        this.scene.events.emit('lion-crumble', p.img.x, p.img.y);
      }
      if (t >= CRUMBLE_AT) p.img.setAlpha(Math.max(0, 1 - (t - CRUMBLE_AT) / FADE_MS));
      if (t >= CRUMBLE_AT + FADE_MS) this.drop(p);
      else live.push(p);
    }
    this.pieces = live;
  }

  private drop(p: Piece): void {
    p.img.destroy();
    if (p.owner) p.rt.destroy();
  }
}
