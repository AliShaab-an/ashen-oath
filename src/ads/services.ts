import type { AdService } from './AdService';
import { CrazyGamesAdService } from './CrazyGamesAdService';
import { NoopAdService } from './NoopAdService';

export interface KeyValueStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/** Portal features beyond ads: settings, device info, cloud saves. */
export interface PlatformExtras {
  readonly active: boolean;
  loadingStart(): void;
  loadingStop(): void;
  happytime(): void;
  platformMuted(): boolean;
  onPlatformMute(fn: (muted: boolean) => void): void;
  /** Fires true when an ad actually starts (mute + block input) and false when it ends. */
  onAd(fn: (playing: boolean) => void): void;
  isMobile(): boolean;
  locale(): string;
  store(): KeyValueStore | null;
  rewardedAvailable(): boolean;
}

/**
 * Pick the portal at build time: VITE_PORTAL=crazygames (default) | none.
 * With "none" (or when the SDK can't load) the game runs on the Noop stub, which simulates ads.
 */
const portal = (import.meta.env.VITE_PORTAL as string | undefined) ?? 'crazygames';
const cg = portal === 'crazygames' ? new CrazyGamesAdService() : null;
const noop = new NoopAdService();

export const services: { ads: AdService; platform: PlatformExtras } = {
  ads: cg ?? noop,
  platform: cg ?? noop,
};

/** Called once at boot; afterwards falls back to the stub if the SDK isn't live. */
export async function initServices(): Promise<void> {
  if (!cg) return;
  await cg.init();
  if (!cg.active && import.meta.env.DEV) {
    // Local dev outside CrazyGames: keep simulated ads so the ad buttons can be tested.
    services.ads = noop;
  }
}
