import Phaser from 'phaser';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { TouchControls, wantsTouch } from '../ui/Touch';
import type { GameScene, HudState, Results } from './GameScene';

/** HUD overlay: health, coins, star, inscriptions, toasts, pause and results. Also touch input. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private coinText!: Phaser.GameObjects.Text;
  private star!: Phaser.GameObjects.Image;
  private inscription!: Phaser.GameObjects.Container;
  private inscriptionText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private overlay?: Phaser.GameObjects.Container;

  constructor() {
    super('Hud');
  }

  create(): void {
    const game = this.scene.get('Game') as GameScene;
    this.hearts = [];
    this.overlay = undefined;
    for (let i = 0; i < 8; i++) {
      this.hearts.push(this.add.image(11 + i * 14, 11, 'icon_health').setVisible(false));
    }
    this.add.sprite(GAME_W - 74, 11, 'coin', 0);
    this.coinText = this.add.text(GAME_W - 64, 11, '', FONT).setOrigin(0, 0.5);
    this.star = this.add.image(GAME_W - 14, 11, 'icon_star').setTint(0x333344).setAlpha(0.6);

    // inscription panel (bottom)
    const bg = this.add.rectangle(0, 0, GAME_W - 40, 22, 0x0e101c, 0.85).setStrokeStyle(1, 0xb08048);
    this.inscriptionText = this.add
      .text(0, 0, '', { ...FONT, color: '#E8DEC4', align: 'center', wordWrap: { width: GAME_W - 56 } })
      .setOrigin(0.5);
    this.inscription = this.add.container(GAME_W / 2, GAME_H - 20, [bg, this.inscriptionText]).setAlpha(0);
    this.toastText = this.add
      .text(GAME_W / 2, 34, '', { ...FONT, color: '#FF6E28', stroke: '#0E101C', strokeThickness: 3 })
      .setOrigin(0.5)
      .setAlpha(0);

    const pause = this.add
      .text(GAME_W / 2, 11, 'II', { ...FONT, fontSize: '10px', color: '#B08048' })
      .setOrigin(0.5)
      .setPadding(8, 3, 8, 3)
      .setInteractive({ useHandCursor: true });
    pause.on('pointerdown', () => game.pauseGame());

    let touch = false;
    const addTouch = (): void => {
      if (touch) return;
      touch = true;
      new TouchControls(this, game.controls);
    };
    if (wantsTouch()) addTouch();
    else this.input.on('pointerdown', (p: Phaser.Input.Pointer) => p.wasTouch && addTouch());

    const on = <A extends unknown[]>(ev: string, fn: (...a: A) => void): void => {
      game.events.on(ev, fn);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => game.events.off(ev, fn));
    };
    on('hud', (s: HudState) => this.render(s));
    on('inscription', (t: string | null) => this.showInscription(t));
    on('toast', (t: string) => this.toast(t));
    on('paused', (p: boolean) => (p ? this.showPause(game) : this.clearOverlay()));
    on('complete', (r: Results) => this.showResults(game, r));
    game.emitHud(true);
  }

  private render(s: HudState): void {
    this.hearts.forEach((h, i) => {
      h.setVisible(i < s.maxHealth);
      if (i < s.health) h.clearTint().setAlpha(1);
      else h.setTint(0x222233).setAlpha(0.6);
    });
    this.coinText.setText(`${s.coins}/${s.totalCoins}  (${s.gold})`);
    if (s.star) this.star.clearTint().setAlpha(1);
  }

  private showInscription(t: string | null): void {
    this.tweens.killTweensOf(this.inscription);
    if (t) this.inscriptionText.setText(t);
    this.tweens.add({ targets: this.inscription, alpha: t ? 1 : 0, duration: t ? 220 : 300 });
  }

  private toast(t: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(t).setAlpha(1);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: 1400, duration: 500 });
  }

  private clearOverlay(): void {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  private panel(lines: string[], color = '#E8DEC4'): Phaser.GameObjects.Container {
    this.clearOverlay();
    const shade = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.78);
    const texts = lines.map((l, i) =>
      this.add
        .text(GAME_W / 2, GAME_H / 2 - (lines.length - 1) * 7 + i * 14, l, {
          ...FONT,
          fontSize: i === 0 ? '14px' : '8px',
          color: i === 0 ? '#FF6E28' : color,
        })
        .setOrigin(0.5),
    );
    this.overlay = this.add.container(0, 0, [shade, ...texts]).setDepth(DEPTH.hud);
    return this.overlay;
  }

  private showPause(game: GameScene): void {
    this.panel(['PAUSED', '', 'P / Esc / tap to continue']);
    const resume = (): void => {
      this.input.keyboard?.off('keydown-P', resume);
      this.input.keyboard?.off('keydown-ESC', resume);
      this.input.off('pointerdown', resume);
      game.resumeGame();
    };
    // next frame, so the key that paused doesn't instantly resume
    this.time.delayedCall(50, () => {
      this.input.keyboard?.once('keydown-P', resume);
      this.input.keyboard?.once('keydown-ESC', resume);
      this.input.once('pointerdown', resume);
    });
  }

  private showResults(game: GameScene, r: Results): void {
    const s = Math.floor(r.timeMs / 1000);
    const stars = 1 + (r.coins >= r.totalCoins ? 1 : 0) + (r.star ? 1 : 0);
    this.panel([
      'THE TOMB IS BEHIND YOU',
      '',
      `time ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}    deaths ${r.deaths}`,
      `coins ${r.coins}/${r.totalCoins}    gold ${r.gold}`,
      `stars ${'*'.repeat(stars)}${'.'.repeat(3 - stars)}   (finish / all coins / secret)`,
      '',
      'press any key / tap to play again',
    ]);
    this.time.delayedCall(700, () => {
      const again = (): void => {
        game.scene.restart({ levelId: 'tomb1' });
      };
      this.input.keyboard?.once('keydown', again);
      this.input.once('pointerdown', again);
    });
  }
}
