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

/**
 * Multi-touch buttons sized for thumbs: big move arrows bottom-left; jump (largest, far right),
 * attack, roll, swap and ash in an arc bottom-right. Hit areas are larger than the drawn circles.
 */
export class TouchControls {
  private ash?: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, input: Input) {
    scene.input.addPointer(3);
    const btn = (x: number, y: number, r: number, label: string, action: Action, arrow?: 1 | -1): Phaser.GameObjects.Arc => {
      const c = scene.add.circle(x, y, r, IDLE_FILL, IDLE_ALPHA).setStrokeStyle(1.5, 0xe8dec4, 0.7).setDepth(DEPTH.hud);
      if (arrow) {
        const s = r * 0.42;
        scene.add
          .triangle(x, y, arrow * s, 0, -arrow * s * 0.7, -s, -arrow * s * 0.7, s, 0xe8dec4, 0.85)
          .setOrigin(0, 0)
          .setDepth(DEPTH.hud);
      } else {
        scene.add.text(x, y, label, { ...FONT, color: '#E8DEC4' }).setOrigin(0.5).setDepth(DEPTH.hud).setAlpha(0.9);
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
      return c;
    };
    const W = GAME_W;
    const H = GAME_H;
    btn(32, H - 32, 24, '', 'left', -1);
    btn(90, H - 32, 24, '', 'right', 1);
    btn(W - 34, H - 36, 26, 'JUMP', 'jump');
    btn(W - 92, H - 28, 22, 'ATK', 'attack');
    btn(W - 66, H - 92, 16, 'ROLL', 'dodge');
    btn(W - 140, H - 38, 14, 'SWAP', 'swap');
    this.ash = btn(W - 116, H - 82, 15, 'ASH', 'ash');
  }

  /** Lights the ASH button when the meter is full. */
  setAshReady(ready: boolean): void {
    this.ash?.setStrokeStyle(ready ? 2 : 1.5, ready ? LIT : 0xe8dec4, ready ? 1 : 0.7);
  }
}
