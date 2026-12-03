import Phaser from 'phaser';
import { initServices, services } from '../systems/services';

/** Creates long-lived services (save, audio, ads) then hands off to Preload. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    initServices(this.game);
    // Never block the game on the ad SDK: start regardless of init success.
    services.ads
      .init()
      .catch((e) => console.warn('[ads] init failed', e))
      .finally(() => this.scene.start('Preload'));
  }
}
