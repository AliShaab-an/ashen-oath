import Phaser from 'phaser';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import type { Action, Input } from '../core/Input';

/** Forced on with ?touch; otherwise the buttons appear on the first real touch. */
export function wantsTouch(): boolean {
  return new URLSearchParams(location.search).has('touch');
}

/** Multi-touch buttons: move left/right (bottom-left), jump / attack / dodge (bottom-right). */
export class TouchControls {
  constructor(scene: Phaser.Scene, input: Input) {
    scene.input.addPointer(3);
    const btn = (x: number, y: number, r: number, label: string, action: Action): void => {
      const c = scene.add.circle(x, y, r, 0xe8dec4, 0.12).setStrokeStyle(1, 0xb08048, 0.6).setDepth(DEPTH.hud);
      scene.add.text(x, y, label, { ...FONT, color: '#E8DEC4' }).setOrigin(0.5).setDepth(DEPTH.hud).setAlpha(0.8);
      c.setInteractive(new Phaser.Geom.Circle(r, r, r + 6), Phaser.Geom.Circle.Contains);
      const down = (): void => {
        input.setTouch(action, true);
        c.setFillStyle(0xff6e28, 0.35);
      };
      const up = (): void => {
        input.setTouch(action, false);
        c.setFillStyle(0xe8dec4, 0.12);
      };
      c.on('pointerdown', down);
      c.on('pointerup', up);
      c.on('pointerout', up);
    };
    btn(30, GAME_H - 30, 18, '<', 'left');
    btn(76, GAME_H - 30, 18, '>', 'right');
    btn(GAME_W - 30, GAME_H - 34, 20, 'JUMP', 'jump');
    btn(GAME_W - 76, GAME_H - 26, 17, 'ATK', 'attack');
    btn(GAME_W - 58, GAME_H - 72, 13, 'ROLL', 'dodge');
  }
}
