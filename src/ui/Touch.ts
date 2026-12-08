import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, RENDER } from '../core/depth';
import { unlockAudio } from '../core/Sfx';
import { SAFE } from '../core/viewport';
import type { Action, Input } from '../core/Input';

/** Forced on with ?touch (desktop testing). Otherwise HudScene asks the platform for the device type. */
export function wantsTouch(): boolean {
  return new URLSearchParams(location.search).has('touch');
}

/** Frames in the ui_icons sheet (scripts/art/ui.py). */
export const ICON = { left: 0, right: 1, down: 2, jump: 3, attack: 4, dash: 5, parry: 6, bolt: 7, veil: 8, ash: 9, pause: 10, chest: 11, secret: 12, talk: 13, heart: 14, map: 15 } as const;

const FILL = 0x0e101c;
const FILL_A = 0.42;
const RING = 0xe8dec4;
const LIT = 0xf2c440;

interface Btn {
  action: Action;
  x: number;
  y: number;
  r: number;
  /** Extra reach around the drawn circle that still counts as a press. */
  reach: number;
  c: Phaser.GameObjects.Arc;
  icon: Phaser.GameObjects.Image;
  /** Dark sweep drawn over the button while it recharges. */
  cd?: Phaser.GameObjects.Graphics;
  visible: boolean;
  /** A skill that is not ready yet still shows, but dimmed. */
  ready: boolean;
}

/**
 * Touch controls, built for thumbs:
 *  - Left thumb: the whole lower-left corner is a move pad. Slide between ◀ and ▶ without lifting;
 *    ▼ sits above them (▼ + attack in the air = down strike, ▼ on a thin ledge drops through).
 *  - Right thumb: JUMP (biggest, in the corner) and ATTACK beside it, DASH and PARRY above them.
 *    The weapon special and the ability slots only appear when something is equipped there, each
 *    showing its own icon and its recharge as a dark sweep; Ash Strike lights up when the meter is full.
 *  - Every pointer is matched to the nearest button within reach, every frame, so a thumb that
 *    slides onto another button presses it (and releases the old one).
 */
export class TouchControls {
  private btns = new Map<Action, Btn>();
  private readonly scene: Phaser.Scene;
  private readonly input: Input;
  private held = new Set<Action>();
  private padSplit = 0;
  private padTop = 0;

  constructor(scene: Phaser.Scene, input: Input) {
    this.scene = scene;
    this.input = input;
    scene.input.addPointer(3);
    const L = SAFE.l;
    const R = GAME_W - SAFE.r;
    const H = GAME_H - Math.min(SAFE.b, 6);
    this.add('left', L + 32, H - 32, 26, 6, ICON.left);
    this.add('right', L + 94, H - 32, 26, 6, ICON.right);
    this.add('down', L + 63, H - 86, 16, 8, ICON.down);
    this.add('up', L + 63, H - 124, 16, 8, ICON.jump);
    this.btns.get('up')!.visible = false;
    this.btns.get('up')!.c.setVisible(false);
    this.btns.get('up')!.icon.setVisible(false);
    this.add('jump', R - 34, H - 38, 28, 10, ICON.jump);
    this.add('attack', R - 96, H - 28, 24, 8, ICON.attack);
    this.add('dash', R - 100, H - 84, 17, 7, ICON.dash);
    this.add('parry', R - 42, H - 104, 17, 7, ICON.parry);
    this.add('special', R - 150, H - 26, 16, 6, -1);
    this.add('ability1', R - 148, H - 70, 15, 6, ICON.bolt);
    this.add('ability2', R - 88, H - 132, 14, 6, ICON.veil);
    for (const a of ['dash', 'parry', 'special', 'ability1', 'ability2'] as Action[]) {
      this.btns.get(a)!.cd = scene.add.graphics().setDepth(DEPTH.hud);
    }
    // the move pad: anything left of this x (and below padTop) is left / right / down
    this.padSplit = L + 63;
    this.padTop = H - 142;

    const sync = (): void => this.sync();
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      unlockAudio();
      void p;
      sync();
    });
    scene.input.on('pointermove', sync);
    scene.input.on('pointerup', sync);
    scene.input.on('pointerupoutside', sync);
    scene.input.on('gameout', () => this.releaseAll());
    scene.events.on(Phaser.Scenes.Events.UPDATE, sync);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.releaseAll());
  }

  private add(action: Action, x: number, y: number, r: number, reach: number, frame: number): void {
    const c = this.scene.add.circle(x, y, r, FILL, FILL_A).setStrokeStyle(1, RING, 0.45).setDepth(DEPTH.hud);
    const icon = this.scene.add
      .image(x, y, frame >= 0 ? 'ui_icons' : 'weapon_icons', Math.max(0, frame))
      .setDepth(DEPTH.hud + 1)
      .setAlpha(0.9)
      .setScale(r >= 24 ? 1.5 : 1);
    this.btns.set(action, { action, x, y, r, reach, c, icon, visible: true, ready: true });
  }

  /** Which action is this screen point on? */
  private hit(x: number, y: number): Action | null {
    // move pad: generous, the thumb never has to look for the arrows
    if (x < this.padSplit + 64 && y > this.padTop) {
      const u = this.btns.get('up')!;
      if (u.visible && Math.hypot(x - u.x, y - u.y) <= u.r + u.reach) return 'up';
      const d = this.btns.get('down')!;
      if (Math.hypot(x - d.x, y - d.y) <= d.r + d.reach) return 'down';
      if (y > d.y + d.r) return x < this.padSplit ? 'left' : 'right';
    }
    let best: Btn | null = null;
    let bestD = Infinity;
    for (const b of this.btns.values()) {
      if (!b.visible) continue;
      const dist = Math.hypot(x - b.x, y - b.y);
      if (dist <= b.r + b.reach && dist - b.r < bestD) {
        best = b;
        bestD = dist - b.r;
      }
    }
    return best?.action ?? null;
  }

  private enabled = true;

  /** The UP button (climb) is only there while a ladder is in reach. */
  setLadder(near: boolean): void {
    const b = this.btns.get('up');
    if (!b) return;
    b.visible = near;
    if (!this.enabled) return;
    b.c.setVisible(near);
    b.icon.setVisible(near);
    if (!near && this.held.has('up')) this.set('up', false);
  }

  /** Hide the buttons (conversations) or bring them back. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.releaseAll();
    for (const b of this.btns.values()) {
      const show = on && b.visible;
      b.c.setVisible(show);
      b.icon.setVisible(show);
      if (!show) b.cd?.clear();
    }
  }

  private sync(): void {
    if (!this.enabled) return;
    const now = new Set<Action>();
    for (const p of this.scene.input.manager.pointers) {
      if (!p.isDown) continue;
      const a = this.hit(p.x / RENDER.scale, p.y / RENDER.scale);
      if (a) now.add(a);
    }
    for (const a of this.held) if (!now.has(a)) this.set(a, false);
    for (const a of now) if (!this.held.has(a)) this.set(a, true);
    this.held = now;
  }

  private set(a: Action, on: boolean): void {
    this.input.setTouch(a, on);
    const b = this.btns.get(a);
    if (!b) return;
    b.c.setFillStyle(on ? LIT : FILL, on ? 0.5 : FILL_A);
    b.icon.setScale((b.r >= 24 ? 1.5 : 1) * (on ? 0.9 : 1));
  }

  private releaseAll(): void {
    for (const a of this.held) this.set(a, false);
    this.held.clear();
  }

  /**
   * Special / ability buttons: icon, recharge sweep, lit ring when ready; hidden when the slot is
   * empty. `icon` is a ui_icons frame, or a weapon_icons frame when `weaponIcon` is set.
   */
  setSkill(action: Action, name: string, charge: number, weaponIcon?: { frame: number; tint: number }): void {
    const b = this.btns.get(action);
    if (!b) return;
    const on = !!name;
    b.visible = on;
    if (!this.enabled) return;
    b.c.setVisible(on);
    b.icon.setVisible(on);
    if (!on) {
      b.cd?.clear();
      if (this.held.has(action)) this.set(action, false);
      return;
    }
    if (weaponIcon) b.icon.setTexture('weapon_icons', weaponIcon.frame).setTint(weaponIcon.tint);
    else b.icon.setTexture('ui_icons', /bolt|volley/i.test(name) ? ICON.bolt : /veil|cry/i.test(name) ? ICON.veil : ICON.ash);
    const ready = charge >= 1;
    b.ready = ready;
    b.icon.setAlpha(ready ? 1 : 0.55);
    if (!this.held.has(action)) b.c.setStrokeStyle(ready ? 2 : 1, ready ? LIT : RING, ready ? 0.95 : 0.45);
    this.setCharge(action, charge);
  }

  /** 0..1 recharge for DASH / PARRY (1 = ready: no sweep). */
  setCharge(action: Action, charge: number): void {
    const b = this.btns.get(action);
    if (!b?.cd) return;
    b.cd.clear();
    if (charge >= 1 || !b.visible || !this.enabled) return;
    b.cd.fillStyle(0x000000, 0.5).slice(b.x, b.y, b.r, -Math.PI / 2 + charge * Math.PI * 2, Math.PI * 1.5, false).fillPath();
  }
}
