import type { AdService } from './AdService';
import { fallbackIsMobile } from './CrazyGamesAdService';
import type { KeyValueStore, PlatformExtras } from './services';

/** Development stub: logs calls, "plays" ads for a moment, grants rewards. */
export class NoopAdService implements AdService, PlatformExtras {
  readonly active = false;
  private adListeners: ((p: boolean) => void)[] = [];
  /** Flip to false to test the "ad failed / skipped" paths. */
  constructor(private readonly rewardGranted = true) {}

  init(): Promise<void> {
    console.debug('[ads] init (noop)');
    return Promise.resolve();
  }
  gameplayStart(): void {
    console.debug('[ads] gameplayStart');
  }
  gameplayStop(): void {
    console.debug('[ads] gameplayStop');
  }
  private fake(ms: number): Promise<void> {
    this.adListeners.forEach((f) => f(true));
    return new Promise((r) =>
      setTimeout(() => {
        this.adListeners.forEach((f) => f(false));
        r();
      }, ms),
    );
  }
  async showInterstitial(): Promise<void> {
    console.debug('[ads] midgame (noop)');
    await this.fake(300);
  }
  async showRewarded(): Promise<boolean> {
    console.debug('[ads] rewarded (noop)');
    await this.fake(600);
    return this.rewardGranted;
  }
  loadingStart(): void {}
  loadingStop(): void {}
  happytime(): void {}
  platformMuted(): boolean {
    return false;
  }
  onPlatformMute(): void {}
  onAd(fn: (p: boolean) => void): void {
    this.adListeners.push(fn);
  }
  isMobile(): boolean {
    return fallbackIsMobile();
  }
  locale(): string {
    return navigator.language ?? 'en';
  }
  store(): KeyValueStore | null {
    return null;
  }
  rewardedAvailable(): boolean {
    return true;
  }
}
