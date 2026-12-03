import Phaser from 'phaser';
import { COLORS, GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { LEVELS } from '../data';
import { services, withAdBreak } from '../systems/services';
import { createButton, starIcon } from '../ui/Button';

/** One card per entry in levels.json: name, stars, locked state. */
export class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super('LevelSelect');
  }

  create(): void {
    const save = services.save;
    this.cameras.main.setBackgroundColor('#1b2238');
    this.add
      .text(GAME_WIDTH / 2, 20, 'SELECT LEVEL', {
        ...TEXT_STYLE,
        fontSize: '16px',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add.image(GAME_WIDTH - 40, 20, 'coin');
    this.add.text(GAME_WIDTH - 32, 20, String(save.data.coins), TEXT_STYLE).setOrigin(0, 0.5);

    const cols = 4;
    const cw = 80;
    const ch = 60;
    const gap = 10;
    const startX = (GAME_WIDTH - (cols * cw + (cols - 1) * gap)) / 2 + cw / 2;
    LEVELS.forEach((level, i) => {
      const x = startX + (i % cols) * (cw + gap);
      const y = 70 + Math.floor(i / cols) * (ch + gap);
      const unlocked = save.isLevelUnlocked(level.id);
      const card = createButton(this, x, y, cw, ch, '', () =>
        this.scene.start('Game', { levelId: level.id }),
      );
      card.setEnabled(unlocked);
      this.add
        .text(x, y - 16, unlocked ? level.name : 'LOCKED', {
          ...TEXT_STYLE,
          fontSize: '8px',
          align: 'center',
          wordWrap: { width: cw - 8 },
          color: unlocked ? COLORS.text : COLORS.textDim,
        })
        .setOrigin(0.5)
        .setDepth(card.container.depth + 1);
      const stars = save.stars(level.id);
      for (let s = 0; s < 3; s++) {
        starIcon(this, x - 18 + s * 18, y + 14, s < stars).setDepth(card.container.depth + 1);
      }
    });

    createButton(this, 40, 200, 60, 18, 'BACK', () => this.scene.start('MainMenu'));

    // "Blessing of the Oath": rewarded ad -> next level starts with a full ash meter.
    const bless = createButton(this, GAME_WIDTH / 2 + 30, 200, 210, 18, '', () => void grant());
    const label = (): string =>
      services.blessing ? 'BLESSING ACTIVE: ash meter full' : 'BLESSING OF THE OATH (watch ad)';
    bless.setLabel(label());
    bless.setEnabled(!services.blessing);
    const grant = async (): Promise<void> => {
      bless.setEnabled(false);
      const ok = await withAdBreak(() => services.ads.showRewarded());
      if (ok) services.blessing = true;
      bless.setLabel(label());
      bless.setEnabled(!services.blessing);
    };
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('MainMenu'));
  }
}
