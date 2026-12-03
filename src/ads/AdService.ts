/**
 * Portal-agnostic ad/SDK interface. Implement it for Poki / CrazyGames and swap the instance
 * in src/systems/services.ts. Game code only talks to this interface.
 */
export interface AdService {
  /** Load/initialise the portal SDK. Must resolve even if the SDK fails (game still runs). */
  init(): Promise<void>;
  /** Call when the player actively starts playing (portals use it for analytics/ad timing). */
  gameplayStart(): void;
  /** Call when gameplay stops (pause, death, menus, level complete). */
  gameplayStop(): void;
  /** Show a midgame ad. Resolves when it finishes (or immediately if none). */
  showInterstitial(): Promise<void>;
  /** Show a rewarded ad. Resolves true only if the player earned the reward. */
  showRewarded(): Promise<boolean>;
}
