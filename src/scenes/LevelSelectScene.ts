import Phaser from 'phaser';
import { services } from '../ads/services';
import { FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { playMusic, sfx } from '../core/Sfx';
import { LEVELS, TRIAL_UNLOCK } from '../data';
import { Menu } from '../ui/Menu';
import { menuBackdrop } from './MenuScene';

/** World 1 map: 10 levels with their stars, plus the "Blessing of the Oath" rewarded ad. */
export class LevelSelectScene extends Phaser.Scene {
  private blessing = false;

  constructor() {
    super('LevelSelect');
  }

  create(): void {
    menuBackdrop(this);
    playMusic('menu');
    this.add.text(GAME_W / 2, 14, 'WORLD 1  -  UR-SABA', { ...FONT, fontSize: '12px', color: '#FF6E28' }).setOrigin(0.5);
    this.add.text(GAME_W / 2, 28, `${save.totalStars()}/${LEVELS.length * 3} stars    ${save.data.gold} gold`, { ...FONT, color: '#B08048' }).setOrigin(0.5);
    this.build();
  }

  private build(): void {
    const specs = LEVELS.map((l, i) => {
      const s = save.data.stars[l.id] ?? [false, false, false];
      const locked = i > save.data.unlocked;
      return {
        label: locked ? `${i + 1}.  ???` : `${i + 1}. ${l.name}`,
        sub: locked ? 'locked' : s.map((b) => (b ? '*' : '.')).join(' '),
        enabled: !locked,
        width: 170,
        onPick: () => this.start(i),
      };
    });
    new Menu(this, GAME_W / 2, 50, specs, { columns: 2, gap: 3 });
    const canBless = services.platform.rewardedAvailable();
    const trialOpen = save.data.unlocked >= TRIAL_UNLOCK;
    const row = [
      { label: 'Back', onPick: () => this.scene.start('Menu'), width: 120 },
      {
        label: 'Trial of Embers',
        sub: trialOpen ? (save.data.bestWave ? `endless waves - best ${save.data.bestWave}` : 'endless waves, farm gold') : `clear level ${TRIAL_UNLOCK} first`,
        enabled: trialOpen,
        width: 120,
        onPick: () => this.startTrial(),
      },
      ...(canBless
        ? [
            {
              label: this.blessing ? 'Blessing active' : 'Oath Blessing',
              sub: this.blessing ? 'next level: full ash' : 'ad: start with full ash',
              accent: true,
              enabled: !this.blessing,
              width: 120,
              onPick: () => void this.bless(),
            },
          ]
        : []),
    ];
    new Menu(this, GAME_W / 2, GAME_H - 16, row, { horizontal: true, gap: 4 });
  }

  private async bless(): Promise<void> {
    const ok = await services.ads.showRewarded();
    if (ok) {
      this.blessing = true;
      sfx('ashReady');
    }
    this.scene.restart();
  }

  private startTrial(): void {
    const blessing = this.blessing;
    this.blessing = false;
    this.cameras.main.fadeOut(180, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { trial: true, blessing }));
  }

  private start(i: number): void {
    const blessing = this.blessing;
    this.blessing = false;
    this.cameras.main.fadeOut(180, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { levelIndex: i, blessing }));
  }
}
