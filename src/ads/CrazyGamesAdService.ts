import type { AdService } from './AdService';
import type { PlatformExtras, KeyValueStore } from './services';

/** Minimal typing of the CrazyGames HTML5 SDK v3 (https://docs.crazygames.com/sdk/html5-v3/intro). */
interface CGAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (e: unknown) => void;
}
interface CGSdk {
  init(): Promise<void>;
  environment: 'local' | 'crazygames' | 'disabled';
  ad: { requestAd(type: 'midgame' | 'rewarded', cb: CGAdCallbacks): void };
  game: {
    gameplayStart(): void;
    gameplayStop(): void;
    loadingStart(): void;
    loadingStop(): void;
    happytime(): void;
    settings?: { muteAudio?: boolean };
    addSettingsChangeListener?(fn: (s: { muteAudio?: boolean }) => void): void;
  };
  data?: {
    getItem(k: string): string | null;
    setItem(k: string, v: string): void;
    removeItem(k: string): void;
  };
  user?: { systemInfo?: { locale?: string; device?: { type?: string } } };
}
declare global {
  interface Window {
    CrazyGames?: { SDK: CGSdk };
  }
}

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('SDK script failed to load'));
    document.head.appendChild(s);
  });
}

/**
 * CrazyGames adapter. Rules from the CrazyGames docs that this enforces:
 *  - gameplayStart on level start / resume / revive; gameplayStop on every break (NOT on blur);
 *  - audio muted only while an ad actually plays; game input blocked until adFinished/adError;
 *  - a rewarded ad that errors grants NO reward;
 *  - progress saved through the SDK Data module; platform muteAudio overrides our audio.
 */
export class CrazyGamesAdService implements AdService, PlatformExtras {
  private sdk: CGSdk | null = null;
  private playing = false;
  private muteListeners: ((m: boolean) => void)[] = [];
  private adListeners: ((playing: boolean) => void)[] = [];

  async init(): Promise<void> {
    try {
      if (!window.CrazyGames) await loadScript(SDK_URL);
      const sdk = window.CrazyGames?.SDK;
      if (!sdk) return;
      await sdk.init();
      if (sdk.environment === 'disabled') return;
      this.sdk = sdk;
      sdk.game.addSettingsChangeListener?.((s) => this.muteListeners.forEach((f) => f(!!s.muteAudio)));
    } catch (e) {
      console.warn('[crazygames] SDK unavailable, running without it', e);
    }
  }

  get active(): boolean {
    return this.sdk !== null;
  }

  gameplayStart(): void {
    if (this.playing) return;
    this.playing = true;
    this.sdk?.game.gameplayStart();
  }

  gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.sdk?.game.gameplayStop();
  }

  loadingStart(): void {
    this.sdk?.game.loadingStart();
  }

  loadingStop(): void {
    this.sdk?.game.loadingStop();
  }

  happytime(): void {
    this.sdk?.game.happytime();
  }

  private request(type: 'midgame' | 'rewarded'): Promise<boolean> {
    const sdk = this.sdk;
    if (!sdk) return Promise.resolve(type === 'rewarded' ? false : true);
    return new Promise((resolve) => {
      let started = false;
      const end = (ok: boolean): void => {
        if (started) this.adListeners.forEach((f) => f(false));
        resolve(ok);
      };
      sdk.ad.requestAd(type, {
        adStarted: () => {
          started = true;
          this.adListeners.forEach((f) => f(true));
        },
        adFinished: () => end(true),
        adError: () => end(false),
      });
    });
  }

  async showInterstitial(): Promise<void> {
    await this.request('midgame');
  }

  showRewarded(): Promise<boolean> {
    return this.request('rewarded');
  }

  platformMuted(): boolean {
    return !!this.sdk?.game.settings?.muteAudio;
  }

  onPlatformMute(fn: (muted: boolean) => void): void {
    this.muteListeners.push(fn);
  }

  onAd(fn: (playing: boolean) => void): void {
    this.adListeners.push(fn);
  }

  isMobile(): boolean {
    const t = this.sdk?.user?.systemInfo?.device?.type;
    if (t) return t === 'mobile' || t === 'tablet';
    return fallbackIsMobile();
  }

  locale(): string {
    return this.sdk?.user?.systemInfo?.locale ?? navigator.language ?? 'en';
  }

  store(): KeyValueStore | null {
    const d = this.sdk?.data;
    return d ? { getItem: (k) => d.getItem(k), setItem: (k, v) => d.setItem(k, v) } : null;
  }

  rewardedAvailable(): boolean {
    return true;
  }
}

/** Without the SDK: system info from the user agent (CrazyGames asks not to rely on touch detection). */
export function fallbackIsMobile(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || new URLSearchParams(location.search).has('touch');
}
