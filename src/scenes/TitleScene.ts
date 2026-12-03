import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { BACKGROUND } from '../data/assets';

/** Minimal title card (full menus come in Phase 4). Any key / tap starts the level. */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    for (const l of BACKGROUND) {
      this.add.tileSprite(0, 0, GAME_W, GAME_H, l.key).setOrigin(0).setDepth(DEPTH.bg).setTilePosition(0, 170);
    }
    this.add
      .text(GAME_W / 2, 52, 'ASHEN OATH', { ...FONT, fontSize: '24px', color: '#FF6E28', stroke: '#0E101C', strokeThickness: 4 })
      .setOrigin(0.5);
    this.add
      .text(GAME_W / 2, 76, 'Beneath Ur-Saba, the last of the Oathguard wakes.', { ...FONT, color: '#E8DEC4' })
      .setOrigin(0.5);
    this.add.sprite(GAME_W / 2, 150, 'rakan_idle').setOrigin(26 / 64, 47 / 48).play('rakan_idle');
    const glow = this.add.image(GAME_W / 2 + 7, 133, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff6e28).setAlpha(0.35).setScale(0.6);
    this.tweens.add({ targets: glow, alpha: 0.2, duration: 300, yoyo: true, repeat: -1 });
    const prompt = this.add.text(GAME_W / 2, 176, 'press any key / tap', { ...FONT, color: '#B08048' }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    this.add
      .text(GAME_W / 2, 198, 'move  arrows/WASD   jump  Space/Z   attack  X/J   dodge  C/K/Shift', { ...FONT, color: '#6e6a7a' })
      .setOrigin(0.5);

    let started = false;
    const go = (): void => {
      if (started) return;
      started = true;
      this.cameras.main.fadeOut(200, 14, 16, 28);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { levelId: 'tomb1' }));
    };
    this.input.keyboard?.once('keydown', go);
    this.input.once('pointerdown', go);
    void services.ads.init();
  }
}
