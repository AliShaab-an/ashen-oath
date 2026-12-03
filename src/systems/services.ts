import Phaser from 'phaser';
import type { AdService } from '../ads/AdService';
import { NoopAdService } from '../ads/NoopAdService';
import { AudioManager } from './AudioManager';
import { SaveSystem } from './SaveSystem';
import type { GameScene } from '../scenes/GameScene';

/**
 * Tiny service locator for things that outlive scenes.
 * To use a portal SDK, replace `new NoopAdService()` below with e.g. `new PokiAdService()`.
 */
export const services = {
  save: new SaveSystem(),
  ads: new NoopAdService() as AdService,
  audio: undefined as unknown as AudioManager,
  /** Set by the "Blessing of the Oath" ad; consumed when the next level starts. */
  blessing: false,
};

/** Called once from BootScene. */
export function initServices(game: Phaser.Game): void {
  services.audio = new AudioManager(game, services.save.data.muted);

  // Tab/window loses focus: mute audio and pause an active level.
  const onHide = (): void => {
    services.audio.hold('hidden', true);
    const gs = game.scene.getScene('Game') as GameScene | null;
    if (gs?.scene.isActive()) gs.pauseGame();
  };
  const onShow = (): void => services.audio.hold('hidden', false);
  game.events.on(Phaser.Core.Events.HIDDEN, onHide);
  game.events.on(Phaser.Core.Events.BLUR, onHide);
  game.events.on(Phaser.Core.Events.VISIBLE, onShow);
  game.events.on(Phaser.Core.Events.FOCUS, onShow);
}

/** Runs an ad call with game audio muted for its duration. */
export async function withAdBreak<T>(fn: () => Promise<T>): Promise<T> {
  services.audio.hold('ad', true);
  try {
    return await fn();
  } finally {
    services.audio.hold('ad', false);
  }
}
