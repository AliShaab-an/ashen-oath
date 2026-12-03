import Phaser from 'phaser';
import { DEPTH, GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { TouchControls, wantsTouchControls } from '../ui/TouchControls';
import { starIcon } from '../ui/Button';
import type { GameScene, HudState } from './GameScene';

/** HUD overlay (runs in parallel with GameScene): health, gold, ash meter, weapon, pause + touch. */
export class UIScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private coinText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private weaponIcon!: Phaser.GameObjects.Rectangle;
  private secretIcon!: Phaser.GameObjects.Image;
  private ashFill!: Phaser.GameObjects.Image;
  private ashHint!: Phaser.GameObjects.Text;
  private ashPulse?: Phaser.Tweens.Tween;

  constructor() {
    super('UI');
  }

  create(): void {
    const game = this.scene.get('Game') as GameScene;
    const d = DEPTH.ui;
    // Scene instances are reused between levels: reset per-run state.
    this.hearts = [];
    this.ashPulse = undefined;

    // Health (16px heart icons)
    for (let i = 0; i < 8; i++) {
      this.hearts.push(
        this.add
          .image(12 + i * 15, 11, 'icon_health')
          .setDepth(d)
          .setVisible(false),
      );
    }
    // Ash meter: bg 64x10, fill 60x6 drawn at offset (2,2) and cropped by percentage.
    const mx = 5;
    const my = 28;
    this.add.image(mx, my, 'ash_meter_bg').setOrigin(0).setDepth(d);
    this.ashFill = this.add
      .image(mx + 2, my + 2, 'ash_meter_fill')
      .setOrigin(0)
      .setDepth(d);
    this.add
      .text(mx + 68, my + 5, 'ASH', { ...TEXT_STYLE, color: '#ff9a5c' })
      .setOrigin(0, 0.5)
      .setDepth(d);
    this.ashHint = this.add
      .text(mx, my + 16, '', { ...TEXT_STYLE, fontSize: '8px', color: '#ffb27a' })
      .setDepth(d);
    // Gold
    this.add.sprite(12, 56, 'coin', 0).setDepth(d);
    this.coinText = this.add.text(24, 56, '', TEXT_STYLE).setOrigin(0, 0.5).setDepth(d);
    this.secretIcon = starIcon(this, 12, 72, false).setDepth(d).setScale(0.75);
    this.add
      .text(24, 72, 'secret', { ...TEXT_STYLE, color: '#c9b79a' })
      .setOrigin(0, 0.5)
      .setDepth(d);
    // Weapon (+ ammo for thrown weapons)
    this.weaponIcon = this.add.rectangle(GAME_WIDTH / 2 - 52, 11, 8, 8, 0xffffff).setDepth(d);
    this.weaponText = this.add
      .text(GAME_WIDTH / 2 - 44, 11, '', TEXT_STYLE)
      .setOrigin(0, 0.5)
      .setDepth(d);

    // Pause button (works for mouse + touch; keyboard uses P / Esc)
    const pause = this.add
      .text(GAME_WIDTH - 8, 11, 'II', { ...TEXT_STYLE, fontSize: '12px', fontStyle: 'bold' })
      .setOrigin(1, 0.5)
      .setDepth(d)
      .setPadding(8, 4, 6, 4)
      .setInteractive({ useHandCursor: true });
    pause.on('pointerup', () => game.pauseGame());

    if (wantsTouchControls(this)) new TouchControls(this, game.inputSystem);

    const onHud = (h: HudState): void => this.render(h);
    game.events.on('hud', onHud);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => game.events.off('hud', onHud));
    game.emitHud();
  }

  private render(h: HudState): void {
    this.hearts.forEach((img, i) => {
      img.setVisible(i < h.maxHealth);
      if (i < h.health) img.clearTint().setAlpha(1);
      else img.setTint(0x222222).setAlpha(0.55);
    });
    this.coinText.setText(`${h.coins}   ${h.mapCoins}/${h.totalMapCoins}`);
    this.weaponText.setText(h.ammo ? `${h.weaponName}  x${h.ammo.count}` : h.weaponName);
    this.weaponIcon.setFillStyle(h.weaponColor);
    if (h.secretFound) this.secretIcon.clearTint().setAlpha(1);

    const pct = Phaser.Math.Clamp(h.ash / h.ashMax, 0, 1);
    this.ashFill.setCrop(0, 0, Math.round(60 * pct), 6);
    const full = pct >= 1;
    this.ashHint.setText(full ? 'ASH STRIKE: L / E' : '');
    if (full && !this.ashPulse) {
      this.ashPulse = this.tweens.add({
        targets: this.ashFill,
        alpha: 0.5,
        duration: 280,
        yoyo: true,
        repeat: -1,
      });
    } else if (!full && this.ashPulse) {
      this.ashPulse.stop();
      this.ashPulse = undefined;
      this.ashFill.setAlpha(1);
    }
  }
}
