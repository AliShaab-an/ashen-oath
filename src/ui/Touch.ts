import Phaser from 'phaser';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { unlockAudio } from '../core/Sfx';
import type { Action, Input } from '../core/Input';

/** Forced on with ?touch (desktop testing). Otherwise HudScene asks the platform for the device type. */
export function wantsTouch(): boolean {
  return new URLSearchParams(location.search).has('touch');
}

const IDLE_FILL = 0x0e101c;
const IDLE_ALPHA = 0.38;
const LIT = 0xff6e28;

interface Btn {
  c: Phaser.GameObjects.Arc;
  r: number;
  label?: Phaser.GameObjects.Text;
  /** Dark sweep drawn over the button while it recharges. */
  cd?: Phaser.GameObjects.Graphics;
}

/**
 * Multi-touch buttons sized for thumbs.
 *  Left thumb: big move arrows, a down arrow above them (down + ATK in the air = down strike).
 *  Right thumb: JUMP (largest, far right), ATK and SPEC(ial) beside it, DASH and PARRY above,
 *  the two ability slots on top. Tap the weapon on the HUD to switch weapons.
 * Hit areas are larger than the drawn circles; every skill button shows its recharge as a sweep.
 */
export class TouchControls {
  private btns = new Map<Action, Btn>();

  constructor(scene: Phaser.Scene, input: Input) {
    scene.input.addPointer(3);
    const btn = (x: number, y: number, r: number, label: string, action: Action, arrow?: 'l' | 'r' | 'd'): Phaser.GameObjects.Arc => {
      const c = scene.add.circle(x, y, r, IDLE_FILL, IDLE_ALPHA).setStrokeStyle(1.5, 0xe8dec4, 0.7).setDepth(DEPTH.hud);
      let lbl: Phaser.GameObjects.Text | undefined;
      if (arrow) {
        const s = r * 0.42;
        const pts =
          arrow === 'd'
            ? [0, s, -s, -s * 0.7, s, -s * 0.7]
            : [(arrow === 'r' ? 1 : -1) * s, 0, (arrow === 'r' ? -1 : 1) * s * 0.7, -s, (arrow === 'r' ? -1 : 1) * s * 0.7, s];
        scene.add
          .triangle(x, y, pts[0], pts[1], pts[2], pts[3], pts[4], pts[5], 0xe8dec4, 0.85)
          .setOrigin(0, 0)
          .setDepth(DEPTH.hud);
      } else {
        lbl = scene.add.text(x, y, label, { ...FONT, color: '#E8DEC4' }).setOrigin(0.5).setDepth(DEPTH.hud + 1).setAlpha(0.9);
      }
      c.setInteractive(new Phaser.Geom.Circle(r, r, r + 8), Phaser.Geom.Circle.Contains);
      const down = (): void => {
        unlockAudio();
        input.setTouch(action, true);
        c.setFillStyle(LIT, 0.45);
      };
      const up = (): void => {
        input.setTouch(action, false);
        c.setFillStyle(IDLE_FILL, IDLE_ALPHA);
      };
      c.on('pointerdown', down);
      c.on('pointerup', up);
      c.on('pointerout', up);
      this.btns.set(action, { c, r, label: lbl });
      return c;
    };
    const W = GAME_W;
    const H = GAME_H;
    btn(32, H - 32, 24, '', 'left', 'l');
    btn(90, H - 32, 24, '', 'right', 'r');
    btn(61, H - 84, 16, '', 'down', 'd');
    btn(W - 34, H - 40, 26, 'JUMP', 'jump');
    btn(W - 92, H - 30, 22, 'ATK', 'attack');
    btn(W - 40, H - 100, 17, 'DASH', 'dash');
    btn(W - 96, H - 86, 17, 'PARRY', 'parry');
    btn(W - 146, H - 30, 16, 'SPEC', 'special');
    btn(W - 40, H - 148, 14, 'ASH', 'ability1');
    btn(W - 90, H - 136, 13, '', 'ability2');
    for (const a of ['dash', 'parry', 'special', 'ability1', 'ability2'] as Action[]) {
      const b = this.btns.get(a)!;
      b.cd = scene.add.graphics().setDepth(DEPTH.hud);
    }
  }

  /** Special / ability buttons: short name, recharge sweep, lit when ready; hidden when the slot is empty. */
  setSkill(action: Action, name: string, charge: number): void {
    const b = this.btns.get(action);
    if (!b) return;
    const on = !!name;
    b.c.setVisible(on);
    b.label?.setVisible(on);
    if (!on) {
      b.cd?.clear();
      return;
    }
    const short = name.split(' ').pop()!.toUpperCase().slice(0, 6);
    b.label?.setText(short);
    b.c.setStrokeStyle(charge >= 1 ? 2 : 1.5, charge >= 1 ? LIT : 0xe8dec4, charge >= 1 ? 1 : 0.7);
    this.setCharge(action, charge);
  }

  /** 0..1 recharge for DASH / PARRY (1 = ready: no sweep). */
  setCharge(action: Action, charge: number): void {
    const b = this.btns.get(action);
    if (!b?.cd) return;
    b.cd.clear();
    if (charge >= 1) return;
    const { x, y } = b.c;
    b.cd.fillStyle(0x000000, 0.5).slice(x, y, b.r, -Math.PI / 2 + charge * Math.PI * 2, Math.PI * 1.5, false).fillPath();
  }
}
