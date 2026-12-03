import Phaser from 'phaser';
import { GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { nextLevel } from '../data';
import type { LevelProgress } from '../systems/SaveSystem';
import { services, withAdBreak } from '../systems/services';
import { createBackdrop, createButton, createTitle, starIcon } from '../ui/Button';

interface CompleteData {
  levelId: string;
  coins: number;
  mapCoins: number;
  totalMapCoins: number;
  stars: LevelProgress;
}

/** Results screen: 3 star conditions, coins, "double coins" rewarded ad, next/replay/menu. */
export class LevelCompleteScene extends Phaser.Scene {
  private d!: CompleteData;
  private busy = false;
  private doubled = false;

  constructor() {
    super('LevelComplete');
  }

  init(data: CompleteData): void {
    this.d = data;
    this.busy = false;
    this.doubled = false;
  }

  create(): void {
    const d = this.d;
    const x = GAME_WIDTH / 2;
    createBackdrop(this, 0.7);
    createTitle(this, 28, 'OATH KEPT');

    const rows: [boolean, string][] = [
      [d.stars.completed, 'Level complete'],
      [d.stars.allCoins, `All gold (${d.mapCoins}/${d.totalMapCoins})`],
      [d.stars.secret, 'Secret found'],
    ];
    rows.forEach(([got, text], i) => {
      const y = 54 + i * 16;
      starIcon(this, x - 70, y, got).setDepth(200);
      this.add
        .text(x - 56, y, text, { ...TEXT_STYLE, color: got ? '#ffffff' : '#7a819a' })
        .setOrigin(0, 0.5)
        .setDepth(200);
    });

    const coinText = this.add
      .text(x, 108, `Gold earned: ${d.coins}`, { ...TEXT_STYLE, color: '#ffd23f' })
      .setOrigin(0.5)
      .setDepth(200);

    const dbl = createButton(
      this,
      x,
      132,
      170,
      20,
      'OFFERING: double gold (watch ad)',
      () => void this.doubleCoins(dbl, coinText),
    );
    const next = nextLevel(d.levelId);
    if (next) {
      createButton(
        this,
        x,
        156,
        170,
        20,
        'NEXT LEVEL',
        () => void this.leave('Game', { levelId: next.id }),
      );
    }
    createButton(
      this,
      x - 44,
      182,
      80,
      20,
      'REPLAY',
      () => void this.leave('Game', { levelId: d.levelId }),
    );
    createButton(this, x + 44, 182, 80, 20, 'MENU', () => void this.leave('LevelSelect'));
  }

  private async doubleCoins(
    btn: { setEnabled(e: boolean): void; setLabel(t: string): void },
    label: Phaser.GameObjects.Text,
  ): Promise<void> {
    if (this.busy || this.doubled) return;
    this.busy = true;
    btn.setEnabled(false);
    const ok = await withAdBreak(() => services.ads.showRewarded());
    this.busy = false;
    if (ok) {
      this.doubled = true;
      services.save.addCoins(this.d.coins); // coins were already banked once; add the bonus copy
      label.setText(`Gold earned: ${this.d.coins * 2}  (doubled!)`);
      btn.setLabel('OFFERING ACCEPTED');
      services.audio.play('coin');
    } else {
      btn.setEnabled(true);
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
