import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { services } from '../systems/services';
import { createButton } from '../ui/Button';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#1b2238');
    this.add.image(0, 0, 'bg_sky').setOrigin(0);
    this.add.image(0, 0, 'bg_clouds').setOrigin(0);
    this.add.image(0, 0, 'bg_dunes3').setOrigin(0);
    this.add.image(0, 0, 'bg_dunes2').setOrigin(0);
    this.add.image(0, 0, 'bg_dunes1').setOrigin(0);
    this.add
      .text(GAME_WIDTH / 2, 56, 'ASHEN OATH', {
        ...TEXT_STYLE,
        fontSize: '28px',
        fontStyle: 'bold',
        stroke: '#3a1a0a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 82, 'Rakan, last of the Oathguard', { ...TEXT_STYLE, color: '#9aa3b5' })
      .setOrigin(0.5);

    createButton(this, GAME_WIDTH / 2, 124, 110, 24, 'PLAY', () => this.scene.start('LevelSelect'));
    const mute = createButton(this, GAME_WIDTH / 2, 154, 110, 20, '', () => {
      services.audio.setMuted(!services.audio.muted);
      services.save.setMuted(services.audio.muted);
      mute.setLabel(label());
    });
    const label = (): string => (services.audio.muted ? 'SOUND: OFF' : 'SOUND: ON');
    mute.setLabel(label());

    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 12,
        'Arrows/WASD move  Space jump  J attack  K switch  L ash strike  P pause',
        {
          ...TEXT_STYLE,
          fontSize: '8px',
          color: '#9aa3b5',
        },
      )
      .setOrigin(0.5);

    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('LevelSelect'));
  }
}
