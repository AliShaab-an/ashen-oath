import { ADS } from '../data/catalog';
import { services } from './services';

let lastAt = -1e12;
let levelsSince = 0;

/**
 * Interstitials only between levels, never mid-level, and not after every level: at most one
 * every `interstitialEveryLevels` levels and `interstitialMinGapMs` apart (src/data/ads.json).
 * The portal SDK applies its own cap on top.
 */
export async function betweenLevels(): Promise<void> {
  levelsSince++;
  const now = performance.now();
  if (levelsSince < ADS.interstitialEveryLevels || now - lastAt < ADS.interstitialMinGapMs) return;
  levelsSince = 0;
  lastAt = now;
  await services.ads.showInterstitial();
}
