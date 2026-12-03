import { SAVE_KEY } from '../config/constants';
import { LEVELS, WEAPONS } from '../data';

export interface LevelProgress {
  completed: boolean;
  allCoins: boolean;
  secret: boolean;
}

export interface SaveData {
  version: 1;
  unlockedLevels: string[];
  levels: Record<string, LevelProgress>;
  /** Banked coin total across all runs. */
  coins: number;
  unlockedWeapons: string[];
  muted: boolean;
}

const defaults = (): SaveData => ({
  version: 1,
  unlockedLevels: LEVELS.length ? [LEVELS[0].id] : [],
  levels: {},
  coins: 0,
  unlockedWeapons: WEAPONS.filter((w) => w.unlockedByDefault).map((w) => w.id),
  muted: false,
});

/**
 * Persists progress to localStorage. Every storage access is wrapped in try/catch because
 * portals often embed games in iframes where storage can be blocked; in that case we silently
 * fall back to in-memory state for the session.
 */
export class SaveSystem {
  data: SaveData = defaults();

  constructor() {
    this.load();
  }

  load(): void {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      // Merge over defaults so new fields added in future versions get sane values.
      this.data = { ...defaults(), ...parsed, version: 1 };
      // Drop weapon ids that no longer exist in weapons.json (renamed/removed) and make sure
      // default weapons are always present.
      const known = new Set(WEAPONS.map((w) => w.id));
      const owned = this.data.unlockedWeapons.filter((id) => known.has(id));
      for (const w of WEAPONS) if (w.unlockedByDefault && !owned.includes(w.id)) owned.push(w.id);
      this.data.unlockedWeapons = owned;
    } catch {
      this.data = defaults();
    }
  }

  persist(): void {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      /* storage unavailable (private mode / iframe) — keep going in memory */
    }
  }

  isLevelUnlocked(id: string): boolean {
    return this.data.unlockedLevels.includes(id);
  }

  progress(id: string): LevelProgress {
    return this.data.levels[id] ?? { completed: false, allCoins: false, secret: false };
  }

  stars(id: string): number {
    const p = this.progress(id);
    return Number(p.completed) + Number(p.allCoins) + Number(p.secret);
  }

  /** Records a finished level (stars are OR-merged so they are never lost) and unlocks the next. */
  completeLevel(id: string, result: LevelProgress, coinsEarned: number): void {
    const prev = this.progress(id);
    this.data.levels[id] = {
      completed: true,
      allCoins: prev.allCoins || result.allCoins,
      secret: prev.secret || result.secret,
    };
    this.data.coins += coinsEarned;
    const i = LEVELS.findIndex((l) => l.id === id);
    const next = LEVELS[i + 1];
    if (next && !this.data.unlockedLevels.includes(next.id)) this.data.unlockedLevels.push(next.id);
    this.persist();
  }

  addCoins(n: number): void {
    this.data.coins += n;
    this.persist();
  }

  unlockWeapon(id: string): boolean {
    if (this.data.unlockedWeapons.includes(id)) return false;
    this.data.unlockedWeapons.push(id);
    this.persist();
    return true;
  }

  setMuted(m: boolean): void {
    this.data.muted = m;
    this.persist();
  }
}
