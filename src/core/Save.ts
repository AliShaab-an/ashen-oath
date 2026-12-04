import { services, type KeyValueStore } from '../ads/services';
import { SKIN_BY_ID, VARIANT_BY_ID } from '../data/shop';

const KEY = 'ashen-oath.save.v2';

export interface SaveData {
  /** Highest level index the player may start (0-based). */
  unlocked: number;
  /** Per level: [finished, all coins, secret]. */
  stars: Record<string, [boolean, boolean, boolean]>;
  bestTime: Record<string, number>;
  gold: number;
  upgrades: Record<string, number>;
  weapons: string[];
  /** Owned skins / equipped skin (src/data/shop.ts). */
  skins: string[];
  skin: string;
  /** Owned weapon variants and the one equipped per weapon. */
  variants: string[];
  equipped: Record<string, string>;
  music: boolean;
  sfx: boolean;
  /** Best wave reached in the Trial of Embers. */
  bestWave: number;
  /** Story intro seen. */
  seenIntro: boolean;
}

const DEFAULT: SaveData = {
  unlocked: 0,
  stars: {},
  bestTime: {},
  gold: 0,
  upgrades: {},
  weapons: ['khopesh'],
  skins: ['oathguard'],
  skin: 'oathguard',
  variants: ['khopesh', 'maul', 'javelins'],
  equipped: {},
  music: true,
  sfx: true,
  seenIntro: false,
  bestWave: 0,
};

/** In-memory fallback (private mode, blocked storage). */
const memory: Record<string, string> = {};
const memoryStore: KeyValueStore = { getItem: (k) => memory[k] ?? null, setItem: (k, v) => void (memory[k] = v) };

function localStore(): KeyValueStore {
  try {
    const t = '__ao_test';
    localStorage.setItem(t, '1');
    localStorage.removeItem(t);
    return { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) };
  } catch {
    return memoryStore;
  }
}

/**
 * Progress save. On CrazyGames it uses the SDK Data module (synced to the player's account, as
 * required for Full Launch); elsewhere localStorage (try/catch) with an in-memory fallback.
 * Always read-then-write, sanitised against bad/old data.
 */
class SaveSystem {
  data: SaveData = structuredClone(DEFAULT);
  private store: KeyValueStore = memoryStore;

  load(): void {
    this.store = services.platform.store() ?? localStore();
    try {
      const raw = this.store.getItem(KEY);
      if (raw) this.data = sanitize(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      this.data = structuredClone(DEFAULT);
    }
  }

  save(): void {
    try {
      this.store.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or blocked: keep playing */
    }
  }

  totalStars(): number {
    return Object.values(this.data.stars).reduce((n, s) => n + s.filter(Boolean).length, 0);
  }

  upgrade(id: string): number {
    return this.data.upgrades[id] ?? 0;
  }

  hasWeapon(id: string): boolean {
    return this.data.weapons.includes(id);
  }

  hasSkin(id: string): boolean {
    return this.data.skins.includes(id);
  }

  hasVariant(id: string): boolean {
    return this.data.variants.includes(id);
  }

  /** Equipped variant id for a weapon (the weapon id itself = base form). */
  variantOf(weapon: string): string {
    return this.data.equipped[weapon] ?? weapon;
  }

  reset(): void {
    const { music, sfx } = this.data;
    this.data = { ...structuredClone(DEFAULT), music, sfx };
    this.save();
  }
}

function sanitize(d: Partial<SaveData>): SaveData {
  const s = structuredClone(DEFAULT);
  if (typeof d.unlocked === 'number' && d.unlocked >= 0) s.unlocked = Math.floor(d.unlocked);
  if (d.stars && typeof d.stars === 'object') {
    for (const [k, v] of Object.entries(d.stars)) {
      if (Array.isArray(v) && v.length === 3) s.stars[k] = [!!v[0], !!v[1], !!v[2]];
    }
  }
  if (d.bestTime && typeof d.bestTime === 'object') {
    for (const [k, v] of Object.entries(d.bestTime)) if (typeof v === 'number') s.bestTime[k] = v;
  }
  if (typeof d.gold === 'number' && d.gold >= 0) s.gold = Math.floor(d.gold);
  if (d.upgrades && typeof d.upgrades === 'object') {
    for (const [k, v] of Object.entries(d.upgrades)) if (typeof v === 'number') s.upgrades[k] = Math.max(0, Math.floor(v));
  }
  if (Array.isArray(d.weapons)) {
    const known = ['khopesh', 'maul', 'javelins'];
    s.weapons = ['khopesh', ...d.weapons.filter((w): w is string => typeof w === 'string' && known.includes(w) && w !== 'khopesh')];
  }
  if (Array.isArray(d.skins)) {
    s.skins = ['oathguard', ...d.skins.filter((k): k is string => typeof k === 'string' && k in SKIN_BY_ID && k !== 'oathguard')];
  }
  if (typeof d.skin === 'string' && s.skins.includes(d.skin)) s.skin = d.skin;
  if (Array.isArray(d.variants)) {
    for (const v of d.variants) if (typeof v === 'string' && v in VARIANT_BY_ID && !s.variants.includes(v)) s.variants.push(v);
  }
  if (d.equipped && typeof d.equipped === 'object') {
    for (const [w, v] of Object.entries(d.equipped)) {
      if (typeof v === 'string' && VARIANT_BY_ID[v]?.weapon === w && s.variants.includes(v)) s.equipped[w] = v;
    }
  }
  if (typeof d.music === 'boolean') s.music = d.music;
  if (typeof d.sfx === 'boolean') s.sfx = d.sfx;
  if (typeof d.seenIntro === 'boolean') s.seenIntro = d.seenIntro;
  if (typeof d.bestWave === 'number' && d.bestWave >= 0) s.bestWave = Math.floor(d.bestWave);
  return s;
}

export const save = new SaveSystem();
