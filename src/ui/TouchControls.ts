import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import type { Action, InputSystem } from '../systems/InputSystem';

/** True on touch devices (or when the URL has ?touch=1, handy for desktop testing). */
export function wantsTouchControls(scene: Phaser.Scene): boolean {
  return scene.sys.game.device.input.touch || new URLSearchParams(location.search).has('touch');
}

/**
 * On-screen buttons: left, right, jump, attack, switch weapon. Each button feeds InputSystem,
 * so gameplay code never knows whether input came from keyboard or touch.
 */
export class TouchControls {
  constructor(
    scene: Phaser.Scene,
    private readonly input: InputSystem,
  ) {
    scene.input.addPointer(3); // multi-touch: move + jump + attack at once
    const m = 6;
    this.button(scene, 'left', 26 + m, GAME_HEIGHT - 28, 22, '<');
    this.button(scene, 'right', 76 + m, GAME_HEIGHT - 28, 22, '>');
    this.button(scene, 'jump', GAME_WIDTH - 30 - m, GAME_HEIGHT - 30, 24, 'JUMP');
    this.button(scene, 'attack', GAME_WIDTH - 82 - m, GAME_HEIGHT - 22, 20, 'ATK');
    this.button(scene, 'switch', GAME_WIDTH - 82 - m, GAME_HEIGHT - 66, 14, 'SW');
    this.button(scene, 'special', GAME_WIDTH - 30 - m, GAME_HEIGHT - 76, 16, 'ASH');
  }

  private button(
    scene: Phaser.Scene,
    action: Action,
    x: number,
    y: number,
    radius: number,
    label: string,
  ): void {
    const circle = scene.add
      .circle(x, y, radius, 0xffffff, 0.18)
      .setStrokeStyle(1, 0xffffff, 0.5)
      .setDepth(DEPTH.ui);
    scene.add
      .text(x, y, label, { ...TEXT_STYLE, fontSize: '8px' })
      .setOrigin(0.5)
      .setAlpha(0.8)
      .setDepth(DEPTH.ui);

    // Hit area is larger than the visual so thumbs don't miss.
    circle.setInteractive(
      new Phaser.Geom.Circle(radius, radius, radius + 8),
      Phaser.Geom.Circle.Contains,
    );
    const set = (down: boolean): void => {
      this.input.setTouch(action, down);
      circle.setFillStyle(0xffffff, down ? 0.4 : 0.18);
    };
    circle.on('pointerdown', () => set(true));
    circle.on('pointerup', () => set(false));
    circle.on('pointerout', () => set(false));
    // Sliding a thumb from left to right button should keep working.
    circle.on('pointerover', (p: Phaser.Input.Pointer) => p.isDown && set(true));
  }
}
