import type { AdService } from './AdService';

/** Development stub: logs calls, "plays" rewarded ads for a moment, then grants the reward. */
export class NoopAdService implements AdService {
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

  showInterstitial(): Promise<void> {
    console.debug('[ads] interstitial (noop)');
    return Promise.resolve();
  }

  showRewarded(): Promise<boolean> {
    console.debug('[ads] rewarded (noop) -> simulating a 600ms ad');
    return new Promise((resolve) => setTimeout(() => resolve(this.rewardGranted), 600));
  }
}
