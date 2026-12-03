import Phaser from 'phaser';
import { COLORS, DEPTH, GAME_HEIGHT, GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { services } from '../systems/services';

export interface ButtonHandle {
  container: Phaser.GameObjects.Container;
  setLabel(text: string): void;
  setEnabled(enabled: boolean): void;
}

/** Simple rectangle button used by every menu. Pointer-driven so it works on touch and mouse. */
export function createButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
): ButtonHandle {
  const bg = scene.add.rectangle(0, 0, w, h, COLORS.button).setStrokeStyle(1, 0xffffff, 0.35);
  const text = scene.add.text(0, 0, label, TEXT_STYLE).setOrigin(0.5);
  const container = scene.add.container(x, y, [bg, text]).setDepth(DEPTH.ui + 1);
  let enabled = true;

  bg.setInteractive({ useHandCursor: true });
  bg.on('pointerover', () => enabled && bg.setFillStyle(COLORS.buttonHover));
  bg.on('pointerout', () => bg.setFillStyle(enabled ? COLORS.button : COLORS.buttonDisabled));
  bg.on('pointerup', () => {
    if (!enabled) return;
    services.audio.play('click');
    onClick();
  });

  return {
    container,
    setLabel: (t) => text.setText(t),
    setEnabled: (e) => {
      enabled = e;
      bg.setFillStyle(e ? COLORS.button : COLORS.buttonDisabled);
      text.setAlpha(e ? 1 : 0.5);
    },
  };
}

/** Full-screen dim layer. Interactive so clicks/touches don't leak to scenes underneath. */
export function createBackdrop(scene: Phaser.Scene, alpha = 0.6): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, alpha)
    .setOrigin(0)
    .setDepth(DEPTH.ui)
    .setInteractive();
}

export function createTitle(
  scene: Phaser.Scene,
  y: number,
  text: string,
  size = 16,
): Phaser.GameObjects.Text {
  return scene.add
    .text(GAME_WIDTH / 2, y, text, { ...TEXT_STYLE, fontSize: `${size}px`, fontStyle: 'bold' })
    .setOrigin(0.5)
    .setDepth(DEPTH.ui + 1);
}

/** Star icon (ashen/icon_star_16.png); a dark tint is used for the "not earned" state. */
export function starIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  earned: boolean,
): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, 'icon_star');
  if (!earned) img.setTint(0x30344a).setAlpha(0.8);
  return img;
}
