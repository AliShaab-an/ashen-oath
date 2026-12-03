import Phaser from 'phaser';
import { GAME_WIDTH } from '../config/constants';
import { services } from '../systems/services';
import { createBackdrop, createButton, createTitle } from '../ui/Button';
import type { GameScene } from './GameScene';

/** Overlay shown while the level is paused (manual pause or tab blur). */
export class PauseScene extends Phaser.Scene {
  private levelId = '';

  constructor() {
    super('Pause');
  }

  init(data: { levelId: string }): void {
    this.levelId = data.levelId;
  }

  create(): void {
    createBackdrop(this);
    createTitle(this, 54, 'PAUSED');
    const x = GAME_WIDTH / 2;
    const resume = (): void => {
      this.scene.stop();
      (this.scene.get('Game') as GameScene).resumeGame();
    };
    createButton(this, x, 90, 120, 22, 'RESUME', resume);
    createButton(this, x, 118, 120, 22, 'RESTART', () =>
      this.leave('Game', { levelId: this.levelId }),
    );
    createButton(this, x, 146, 120, 22, 'LEVEL SELECT', () => this.leave('LevelSelect'));
    const mute = createButton(this, x, 174, 120, 22, '', () => {
      services.audio.setMuted(!services.audio.muted);
      services.save.setMuted(services.audio.muted);
      mute.setLabel(label());
    });
    const label = (): string => (services.audio.muted ? 'SOUND: OFF' : 'SOUND: ON');
    mute.setLabel(label());

    this.input.keyboard?.on('keydown-P', resume);
    this.input.keyboard?.on('keydown-ESC', resume);
  }

  private leave(next: string, data?: object): void {
    this.scene.stop('Game');
    this.scene.start(next, data);
  }
}
