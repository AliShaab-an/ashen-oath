import Phaser from 'phaser';
import { GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { services, withAdBreak } from '../systems/services';
import { createBackdrop, createButton, createTitle } from '../ui/Button';
import type { GameScene } from './GameScene';

/** Shown on death. Offers a rewarded-ad revive (once per run), retry, or level select. */
export class GameOverScene extends Phaser.Scene {
  private levelId = '';
  private canRevive = true;
  private busy = false;

  constructor() {
    super('GameOver');
  }

  init(data: { levelId: string; canRevive: boolean }): void {
    this.levelId = data.levelId;
    this.canRevive = data.canRevive;
    this.busy = false;
  }

  create(): void {
    createBackdrop(this, 0.65);
    createTitle(this, 56, 'GAME OVER');
    const x = GAME_WIDTH / 2;
    let y = 96;

    if (this.canRevive) {
      const revive = createButton(
        this,
        x,
        y,
        160,
        24,
        'RISE AGAIN (watch ad)',
        () => void this.revive(revive),
      );
      y += 30;
    }
    createButton(
      this,
      x,
      y,
      160,
      22,
      'RETRY',
      () => void this.leave('Game', { levelId: this.levelId }),
    );
    createButton(this, x, y + 28, 160, 22, 'LEVEL SELECT', () => void this.leave('LevelSelect'));
    this.add
      .text(x, y + 56, 'gold from this run is lost', {
        ...TEXT_STYLE,
        fontSize: '8px',
        color: '#9aa3b5',
      })
      .setOrigin(0.5)
      .setDepth(200);
  }

  private async revive(btn: { setEnabled(e: boolean): void }): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    btn.setEnabled(false);
    const rewarded = await withAdBreak(() => services.ads.showRewarded());
    if (rewarded) {
      this.scene.stop();
      (this.scene.get('Game') as GameScene).revive();
    } else {
      this.busy = false; // ad failed / skipped: let the player try something else
    }
  }

  private async leave(next: string, data?: object): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await withAdBreak(() => services.ads.showInterstitial());
    this.scene.stop('Game');
    this.scene.start(next, data);
  }
}
