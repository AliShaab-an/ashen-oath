import Phaser from 'phaser';
import { betweenLevels } from '../ads/Interstitials';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { playMusic, sfx } from '../core/Sfx';
import { ALL_LEVELS } from '../data';
import { ADS } from '../data/catalog';
import { makeChestTexture } from '../entities/Props';
import { InkRect } from '../ui/InkRect';
import { Menu, panel, type ButtonSpec } from '../ui/Menu';
import type { Results, TrialRun } from './GameScene';
import { shardIcon } from './HudScene';

/**
 * Level complete: chests found X/Y, secrets found X/2, time, gold and shards earned.
 * Optional rewarded ads: "Double rewards" and "Open the sealed chest" (once each).
 * An interstitial may play when leaving for the next level (frequency-capped, src/ads/Interstitials.ts).
 */
export class ResultsScene extends Phaser.Scene {
  private r!: Results;
  private busy = false;

  constructor() {
    super('Results');
  }

  init(r: Results): void {
    this.r = r;
    this.busy = false;
  }

  create(): void {
    playMusic('menu');
    makeChestTexture(this);
    const r = this.r;
    const tr = r.trial;
    const last = !tr && (r.levelIndex === 9 || r.levelIndex === 19); // the end of a world
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.78).setDepth(DEPTH.hud);
    panel(this, GAME_W / 2, GAME_H / 2, 320, 200);
    const t = (x: number, y: number, s: string, color = '#E8DEC4', size = '8px', ox = 0.5): Phaser.GameObjects.Text =>
      this.add.text(x, y, s, { ...FONT, fontSize: size, color }).setOrigin(ox, 0.5).setDepth(DEPTH.hud + 2);
    const L = ALL_LEVELS[r.levelIndex];
    t(GAME_W / 2, 20, tr ? (tr.newBest ? 'NEW BEST STREAK!' : 'THE RUN ENDS') : last ? (r.levelIndex === 9 ? 'THE OATH IS KEPT' : 'THE VALLEY IS FREE') : 'LEVEL COMPLETE', '#FF6E28', '14px');
    t(
      GAME_W / 2,
      35,
      tr
        ? `Trial of the Sands  -  ${tr.streak} room${tr.streak === 1 ? '' : 's'} cleared  (best ${Math.max(tr.best, tr.streak)})`
        : last
          ? r.levelIndex === 9 ? 'World 1 complete. The Years of Light are told. The road leads to the Valley of Fortresses.' : 'World 2 complete. The valley gates are open, and the light grows tired.'
          : `${L!.num}  ${L!.name}`,
      last ? '#C8A0FF' : '#B08048',
    );

    const x0 = GAME_W / 2 - 120;
    const x1 = GAME_W / 2 + 10;
    let y = 52;
    const row = (label: string, value: string, color = '#E8DEC4', delay = 0): void => {
      const a = t(x0, y, label, '#B08048', '8px', 0).setAlpha(0);
      const b = t(x1, y, value, color, '8px', 0).setAlpha(0);
      this.tweens.add({ targets: [a, b], alpha: 1, delay, duration: 200, onStart: () => sfx('tally') });
      y += 12;
    };
    const sec = Math.floor(r.timeMs / 1000);
    const time = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (!tr) {
      const [cf, ct] = r.chests;
      const [sf, st] = r.secrets;
      row('Chests found', `${cf}/${ct}${r.best.chests > cf ? `   (best ${r.best.chests}/${ct})` : ''}`, cf >= ct ? '#FFC060' : '#E8DEC4', 200);
      row('Secrets found', `${sf}/${st}${r.best.secrets > sf ? `   (best ${r.best.secrets}/${st})` : ''}`, sf >= st ? '#FFC060' : '#E8DEC4', 350);
      row('Time', `${time}${r.deaths ? `   (${r.deaths} fall${r.deaths > 1 ? 's' : ''})` : ''}`, '#E8DEC4', 500);
    } else {
      row('Rooms cleared', `${tr.streak}`, '#FFC060', 200);
      row('Time in the last room', time, '#E8DEC4', 350);
    }
    // gold counts up
    const mult = r.doubled ? 2 : 1;
    t(x0, y, 'Gold earned', '#B08048', '8px', 0);
    const goldText = t(x1, y, '', '#FFC060', '8px', 0);
    const goldTotal = r.gold * mult;
    const bonusText = r.bonus > 0 ? `  (clear bonus ${r.bonus})` : '';
    const shown = { v: 0 };
    let lastTick = -1;
    const stepN = Math.max(1, Math.round(goldTotal / 24));
    this.tweens.add({
      targets: shown,
      v: goldTotal,
      duration: Math.min(1200, 300 + goldTotal * 3),
      delay: 650,
      onUpdate: () => {
        const v = Math.round(shown.v);
        if (Math.floor(v / stepN) !== lastTick) {
          lastTick = Math.floor(v / stepN);
          sfx('tally');
        }
        goldText.setText(`+${v}${bonusText}`);
      },
      onComplete: () => {
        goldText.setText(`+${goldTotal}${r.doubled ? '  (doubled)' : bonusText}`);
        if (goldTotal > 0) sfx('gold');
      },
    });
    y += 12;
    t(x0, y, 'Ember Shards', '#B08048', '8px', 0);
    shardIcon(this, x1 + 3, y, DEPTH.hud + 2);
    t(x1 + 10, y, `+${r.shards * mult}`, '#FF9EC0', '8px', 0);
    y += 14;
    // the stat rows sit in an inked box
    new InkRect(this, GAME_W / 2, (y + 39) / 2, 262, y - 52, 0x232a44, 0.85, { radius: 4 }).setDepth(DEPTH.hud + 1.5);
    if (last) t(GAME_W / 2, y, r.levelIndex === 9 ? 'The first war is over. The next one is harder. Sefa will tell it.' : 'World 3, The Crimson Plain, is coming soon.', '#B08048');
    if (r.sealed) this.add.sprite(GAME_W / 2 + 140, 70, 'chest', 3).setDepth(DEPTH.hud + 2).setScale(2);
    this.buildMenu(y + 14);
  }

  private buildMenu(top: number): void {
    const r = this.r;
    const specs: ButtonSpec[] = [];
    const ads = services.platform.rewardedAvailable();
    if (!r.trial && r.levelIndex + 1 < ALL_LEVELS.length) specs.push({ label: 'Next level', onPick: () => void this.next(), width: 132 });
    if (ADS.doubleRewards && !r.doubled && (r.gold > 0 || r.shards > 0) && ads) {
      specs.push({ label: 'Double rewards', sub: `ad: +${r.gold} gold${r.shards ? ` +${r.shards} shards` : ''}`, accent: true, width: 132, onPick: () => void this.double() });
    }
    if (!r.sealed && ads) {
      specs.push({ label: 'Open the sealed chest', sub: 'ad: a bonus chest', accent: true, width: 132, onPick: () => void this.sealed() });
    }
    specs.push({ label: r.trial ? 'New run' : 'Retry', onPick: () => this.go(r.levelIndex), width: 132 });
    specs.push({ label: 'World map', onPick: () => this.toMap(), width: 132 });
    new Menu(this, GAME_W / 2, Math.min(top, GAME_H - 8 - Math.ceil(specs.length / 2) * 27), specs, { columns: 2, gap: 3 });
  }

  private async double(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    let ok: boolean;
    try {
      ok = await this.waiting(() => services.ads.showRewarded());
    } finally {
      this.busy = false;
    }
    if (!ok) return;
    save.data.gold += this.r.gold;
    save.data.shards += this.r.shards;
    save.save();
    sfx('buy');
    this.scene.restart({ ...this.r, doubled: true });
  }

  private async sealed(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    let ok: boolean;
    try {
      ok = await this.waiting(() => services.ads.showRewarded());
    } finally {
      this.busy = false;
    }
    if (!ok) return;
    const [lo, hi] = ADS.sealedChestGold;
    const gold = Phaser.Math.Between(lo, hi);
    const shard = Math.random() < ADS.sealedChestShardChance ? 1 : 0;
    save.data.gold += gold;
    save.data.shards += shard;
    save.save();
    // the chest bursts open in the middle of the screen
    const c = this.add.sprite(GAME_W / 2, GAME_H / 2 + 10, 'chest', 2).setScale(3).setDepth(DEPTH.hud + 10);
    const t = this.add
      .text(GAME_W / 2, GAME_H / 2 - 30, `+${gold} gold${shard ? '   +1 Ember Shard' : ''}`, { ...FONT, fontSize: '10px', color: '#FFC060', stroke: '#0E101C', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 10)
      .setAlpha(0);
    this.tweens.add({ targets: c, angle: { from: -8, to: 8 }, duration: 60, yoyo: true, repeat: 4 });
    this.time.delayedCall(450, () => {
      c.setFrame(3).setAngle(0);
      sfx('secret');
      this.tweens.add({ targets: t, alpha: 1, y: t.y - 8, duration: 300 });
    });
    this.time.delayedCall(1700, () => this.scene.restart({ ...this.r, sealed: true }));
  }

  private async next(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.waiting(() => betweenLevels());
    } catch {
      /* the ad never blocks the way on */
    } finally {
      this.busy = false;
    }
    this.go(this.r.levelIndex + 1);
  }

  /** Shows "One moment..." while an ad request runs, and always takes it away again. */
  private async waiting<T>(fn: () => Promise<T>): Promise<T> {
    const t = this.add
      .text(GAME_W / 2, GAME_H - 8, 'One moment...', { ...FONT, color: '#E8DEC4', stroke: '#0E101C', strokeThickness: 3 })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.hud + 20);
    try {
      return await fn();
    } finally {
      t.destroy();
    }
  }

  private go(levelIndex: number): void {
    this.scene.stop('Hud');
    this.scene.stop('Game');
    const run: TrialRun = { streak: 0, gold: 0, shards: 0, revived: false };
    this.scene.start('Game', levelIndex < 0 ? { trial: run } : { levelIndex });
  }

  private async toMap(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.waiting(() => betweenLevels());
    } catch {
      /* the ad never blocks the way on */
    } finally {
      this.busy = false;
    }
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('LevelSelect');
  }
}
