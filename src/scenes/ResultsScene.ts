import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { playMusic, sfx } from '../core/Sfx';
import { LEVELS, TRIAL } from '../data';
import { Menu, panel } from '../ui/Menu';
import type { Results } from './GameScene';

/**
 * Level complete: stars, time, gold. "Offering" (rewarded) doubles the gold of this level once.
 * The midgame ad plays when leaving for the next level (a natural break, as CrazyGames requires).
 */
export class ResultsScene extends Phaser.Scene {
  private r!: Results;
  private offered = false;
  private busy = false;

  constructor() {
    super('Results');
  }

  init(r: Results): void {
    this.r = r;
    this.offered = !!r.offered;
    this.busy = false;
  }

  create(): void {
    playMusic('menu');
    const r = this.r;
    const tr = r.trial;
    const last = !tr && r.levelIndex >= LEVELS.length - 1;
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.75).setDepth(DEPTH.hud);
    panel(this, GAME_W / 2, GAME_H / 2, 300, 190);
    const t = (y: number, s: string, size = '8px', color = '#E8DEC4'): Phaser.GameObjects.Text =>
      this.add.text(GAME_W / 2, y, s, { ...FONT, fontSize: size, color }).setOrigin(0.5).setDepth(DEPTH.hud + 2);
    t(24, tr ? (tr.newBest ? 'NEW BEST WAVE!' : 'THE TRIAL ENDS') : last ? 'THE OATH IS KEPT' : 'LEVEL COMPLETE', '14px', '#FF6E28');
    t(40, tr ? `${TRIAL.name}  -  reached wave ${tr.wave}  (best ${tr.best})` : LEVELS[r.levelIndex]!.name, '8px', '#B08048');
    // stars
    const labels = r.starLabels;
    r.stars.forEach((got, i) => {
      const x = GAME_W / 2 - 50 + i * 50;
      const s = this.add.image(x, 62, 'icon_star').setDepth(DEPTH.hud + 2).setScale(got ? 1 : 0.8);
      if (!got) s.setTint(0x333344).setAlpha(0.6);
      else {
        s.setScale(0);
        this.tweens.add({ targets: s, scale: 1, delay: 200 + i * 220, duration: 260, ease: 'Back.out', onStart: () => sfx('coin') });
      }
      this.add.text(x, 76, labels[i]!, { ...FONT, color: '#6e6a7a' }).setOrigin(0.5).setDepth(DEPTH.hud + 2);
    });
    const sec = Math.floor(r.timeMs / 1000);
    const time = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    t(92, tr ? `time ${time}    foes slain ${r.coins}` : `time ${time}    deaths ${r.deaths}    coins ${r.coins}/${r.totalCoins}`);
    const goldText = t(106, '', '8px', '#FFC060');
    const total = save.data.gold;
    const bonusText = r.bonus > 0 ? `  (clear bonus ${r.bonus})` : '';
    if (this.offered) goldText.setText(`+${r.gold * 2} gold   (total ${total})`);
    else {
      // count the gold up, with a tick per step
      const shown = { v: 0 };
      const step = Math.max(1, Math.round(r.gold / 24));
      let lastTick = -1;
      this.tweens.add({
        targets: shown,
        v: r.gold,
        duration: Math.min(1200, 300 + r.gold * 4),
        delay: 500,
        onUpdate: () => {
          const v = Math.round(shown.v);
          if (Math.floor(v / step) !== lastTick) {
            lastTick = Math.floor(v / step);
            sfx('tally');
          }
          goldText.setText(`+${v} gold${bonusText}`);
        },
        onComplete: () => {
          goldText.setText(`+${r.gold} gold${bonusText}   total ${total}`);
          if (r.gold > 0) sfx('gold');
        },
      });
    }
    if (last) t(120, 'Azhar still burns beyond the gate... World 2 is coming.', '8px', '#B08048');
    this.buildMenu(goldText, last);
  }

  private buildMenu(goldText: Phaser.GameObjects.Text, last: boolean): void {
    const r = this.r;
    const specs = [];
    if (!last && !r.trial) specs.push({ label: 'Next level', onPick: () => void this.next(), width: 120 });
    if (!this.offered && r.gold > 0 && services.platform.rewardedAvailable()) {
      specs.push({
        label: 'Offering',
        sub: `watch an ad: +${r.gold} gold`,
        accent: true,
        width: 140,
        onPick: () => void this.offering(goldText, last),
      });
    }
    specs.push({ label: r.trial ? 'Try again' : 'Retry', onPick: () => this.go(r.levelIndex), width: 120 });
    specs.push({ label: 'World map', onPick: () => this.toMap(), width: 120 });
    new Menu(this, GAME_W / 2, last ? 138 : 128, specs, { gap: 3 });
  }

  private async offering(goldText: Phaser.GameObjects.Text, last: boolean): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const ok = await services.ads.showRewarded();
    this.busy = false;
    if (ok) {
      this.offered = true;
      this.r.offered = true;
      save.data.gold += this.r.gold;
      save.save();
      sfx('buy');
      goldText.setText(`+${this.r.gold * 2} gold   (total ${save.data.gold})`);
    }
    this.scene.restart(this.r);
    void last;
  }

  private async next(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await services.ads.showInterstitial(); // the SDK caps the frequency (max 1 per 3 min)
    this.go(this.r.levelIndex + 1);
  }

  private go(levelIndex: number): void {
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('Game', levelIndex < 0 ? { trial: true } : { levelIndex });
  }

  private toMap(): void {
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('LevelSelect');
  }
}
