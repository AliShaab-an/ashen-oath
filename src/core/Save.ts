import { services, type KeyValueStore } from '../ads/services';
import { ABILITY_BY_ID, ARMOR_BY_ID, COMPANION_BY_ID, VERSION_BY_ID, type Cost } from '../data/catalog';
import { WEAPON_ORDER, WEAPONS } from '../data';

const KEY = 'ashen-oath.save.v3';
const OLD_KEY = 'ashen-oath.save.v2';

export interface LevelProgress {
  done: boolean;
  /** Indices of the chests opened (ever). */
  chests: number[];
  /** Indices of the secret areas found (ever). */
  secrets: number[];
  bestTime?: number;
}

export interface WeaponLevels {
  damage: number;
  speed: number;
  ammo: number;
}

export interface SaveData {
  version: 3;
  /** Highest level index the player may start (0-based). */
  unlocked: number;
  levels: Record<string, LevelProgress>;
  gold: number;
  /** Ember Shards: the rare currency (secrets, bosses, the Trial, achievements). */
  shards: number;
  /** Owned armors and their level (1-5); the equipped one. */
  armors: Record<string, number>;
  armor: string;
  /** Weapon families found in the world. */
  weapons: string[];
  /** Owned forged versions; the one equipped per family. */
  versions: string[];
  equipped: Record<string, string>;
  /** Family upgrades, shared by all versions of a weapon. */
  weaponLevels: Record<string, WeaponLevels>;
  /** Owned abilities and their level; the two slots (slot 2 must be bought). */
  abilities: Record<string, number>;
  slots: [string | null, string | null];
  slot2: boolean;
  /** Owned companions and their level; the one following Rakan. */
  companions: Record<string, number>;
  companion: string | null;
  /** Trial of the Sands: best streak of rooms. */
  bestStreak: number;
  achievements: string[];
  stats: Record<string, number>;
  music: boolean;
  sfx: boolean;
  seenIntro: boolean;
  /** Story conversations already heard (src/data/story.json ids). */
  story: string[];
  /** Cutscenes already watched (src/data/cutscenes.json ids); the Chronicles menu lists them. */
  cutscenes: string[];
  /** The World 1 shield was sold (end of World 1): block is gone and the parry is stronger. */
  shieldSold: boolean;
  /** The Arabian sword broke defending the light (1-6): the forked sword is the main weapon from then on. */
  khopeshBroken: boolean;
  /** Keepsakes found in the secret areas (ids in story.json `memories`). */
  memories: string[];
  /** The Shrine of the Oath (2-8) renewed the forked sword: +20% damage. */
  oathBlessed: boolean;
}

const DEFAULT: SaveData = {
  version: 3,
  unlocked: 0,
  levels: {},
  gold: 0,
  shards: 0,
  armors: { wanderer: 1 },
  armor: 'wanderer',
  weapons: ['khopesh'],
  versions: ['khopesh', 'maul', 'javelins'],
  equipped: {},
  weaponLevels: {},
  abilities: { ash: 1 },
  slots: ['ash', null],
  slot2: false,
  companions: {},
  companion: null,
  bestStreak: 0,
  achievements: [],
  stats: {},
  music: true,
  sfx: true,
  seenIntro: false,
  story: [],
  cutscenes: [],
  shieldSold: false,
  khopeshBroken: false,
  memories: [],
  oathBlessed: false,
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
 * Always read-then-write, sanitised against bad/old data. v2 saves are migrated once.
 */
class SaveSystem {
  data: SaveData = structuredClone(DEFAULT);
  private store: KeyValueStore = memoryStore;

  load(): void {
    this.store = services.platform.store() ?? localStore();
    try {
      const raw = this.store.getItem(KEY);
      if (raw) this.data = sanitize(JSON.parse(raw) as Partial<SaveData>);
      else {
        const old = this.store.getItem(OLD_KEY);
        if (old) {
          this.data = sanitize(migrateV2(JSON.parse(old) as V2));
          this.save();
        }
      }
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

  level(id: string): LevelProgress {
    return (this.data.levels[id] ??= { done: false, chests: [], secrets: [] });
  }

  hasWeapon(id: string): boolean {
    return this.data.weapons.includes(id);
  }

  hasVersion(id: string): boolean {
    return this.data.versions.includes(id);
  }

  /** Equipped version id for a weapon family (the family id itself = base form). */
  versionOf(weapon: string): string {
    return this.data.equipped[weapon] ?? weapon;
  }

  weaponLevel(weapon: string, k: keyof WeaponLevels): number {
    return this.data.weaponLevels[weapon]?.[k] ?? 0;
  }

  canAfford(c: Cost): boolean {
    return this.data.gold >= (c.gold ?? 0) && this.data.shards >= (c.shards ?? 0);
  }

  /** Pays if possible. */
  pay(c: Cost): boolean {
    if (!this.canAfford(c)) return false;
    this.data.gold -= c.gold ?? 0;
    this.data.shards -= c.shards ?? 0;
    return true;
  }

  stat(k: string, add = 1): number {
    this.data.stats[k] = (this.data.stats[k] ?? 0) + add;
    return this.data.stats[k]!;
  }

  reset(): void {
    const { music, sfx } = this.data;
    this.data = { ...structuredClone(DEFAULT), music, sfx };
    this.save();
  }
}

// ------------------------------------------------------------------ v2 -> v3

interface V2 {
  unlocked?: number;
  stars?: Record<string, boolean[]>;
  bestTime?: Record<string, number>;
  gold?: number;
  upgrades?: Record<string, number>;
  weapons?: string[];
  skins?: string[];
  skin?: string;
  variants?: string[];
  equipped?: Record<string, string>;
  music?: boolean;
  sfx?: boolean;
  seenIntro?: boolean;
}

/** Old stat upgrades and their prices: refunded (decision D2). */
const OLD_UPGRADE_COSTS: Record<string, number[]> = {
  vitality: [60, 140, 260],
  edge: [90, 220],
  windstep: [110],
  ember: [80, 200],
  might: [120],
  quiver: [70, 160],
};
/** Old skin ids (v2 saves) -> armors. */
const OLD_SKINS: Record<string, string> = {
  oathguard: 'wanderer',
  wanderer: 'wanderer',
  sentinel: 'mail',
  ember: 'veteran',
  stalker: 'veteran',
  sunguard: 'trader',
};

/** Armor ids of the first story -> the closest outfit of the new one (Step 3B). */
const OLD_ARMORS: Record<string, string> = {
  oathguard: 'wanderer',
  sentinel: 'mail',
  wraith: 'veteran',
  djinn: 'veteran',
  sunguard: 'trader',
  scout: 'nightrider',
};
/** Companion ids of the first story -> the closest companion of the new one. */
const OLD_COMPANIONS: Record<string, string> = { wisp: 'saluki', scarab: 'fox', sprite: 'fox' };

function migrateV2(o: V2): Partial<SaveData> {
  let refund = 0;
  for (const [id, lvl] of Object.entries(o.upgrades ?? {})) {
    const costs = OLD_UPGRADE_COSTS[id] ?? [];
    for (let i = 0; i < Math.min(lvl, costs.length); i++) refund += costs[i]!;
  }
  const levels: Record<string, LevelProgress> = {};
  for (const [id, s] of Object.entries(o.stars ?? {})) {
    levels[id] = { done: !!s[0], chests: [], secrets: [], bestTime: o.bestTime?.[id] };
  }
  const armors: Record<string, number> = { wanderer: 1 };
  for (const s of o.skins ?? []) if (OLD_SKINS[s]) armors[OLD_SKINS[s]!] = 1;
  return {
    unlocked: o.unlocked,
    levels,
    gold: (o.gold ?? 0) + refund,
    armors,
    armor: OLD_SKINS[o.skin ?? ''] ?? 'wanderer',
    weapons: o.weapons,
    versions: o.variants,
    equipped: o.equipped,
    music: o.music,
    sfx: o.sfx,
    seenIntro: o.seenIntro,
  };
}

// ------------------------------------------------------------------ sanitize

const int = (v: unknown, min = 0, max = 1e9): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : undefined;

function sanitize(d: Partial<SaveData>): SaveData {
  const s = structuredClone(DEFAULT);
  s.unlocked = int(d.unlocked) ?? 0;
  if (d.levels && typeof d.levels === 'object') {
    for (const [k, v] of Object.entries(d.levels)) {
      if (!v || typeof v !== 'object') continue;
      const nums = (a: unknown): number[] => (Array.isArray(a) ? [...new Set(a.filter((n): n is number => typeof n === 'number'))] : []);
      s.levels[k] = { done: !!v.done, chests: nums(v.chests), secrets: nums(v.secrets), bestTime: int(v.bestTime) };
    }
  }
  s.gold = int(d.gold) ?? 0;
  s.shards = int(d.shards) ?? 0;
  if (d.armors && typeof d.armors === 'object') {
    for (const [k, v] of Object.entries(d.armors)) {
      const id = ARMOR_BY_ID[k] ? k : OLD_ARMORS[k];
      if (id && ARMOR_BY_ID[id]) s.armors[id] = Math.max(s.armors[id] ?? 1, int(v, 1, 5) ?? 1);
    }
  }
  const armorId = typeof d.armor === 'string' ? (ARMOR_BY_ID[d.armor] ? d.armor : OLD_ARMORS[d.armor]) : undefined;
  if (armorId && s.armors[armorId]) s.armor = armorId;
  if (Array.isArray(d.weapons)) {
    s.weapons = ['khopesh', ...WEAPON_ORDER.filter((w) => w !== 'khopesh' && d.weapons!.includes(w))];
  }
  if (Array.isArray(d.versions)) for (const v of d.versions) if (typeof v === 'string' && VERSION_BY_ID[v] && !s.versions.includes(v)) s.versions.push(v);
  if (d.equipped && typeof d.equipped === 'object') {
    for (const [w, v] of Object.entries(d.equipped)) {
      if (typeof v === 'string' && VERSION_BY_ID[v]?.weapon === w && s.versions.includes(v)) s.equipped[w] = v;
    }
  }
  if (d.weaponLevels && typeof d.weaponLevels === 'object') {
    for (const [w, v] of Object.entries(d.weaponLevels)) {
      const def = WEAPONS[w];
      if (!def || !v) continue;
      s.weaponLevels[w] = {
        damage: int(v.damage, 0, def.upgrades.damage.costs.length) ?? 0,
        speed: int(v.speed, 0, def.upgrades.speed.costs.length) ?? 0,
        ammo: int(v.ammo, 0, def.upgrades.ammo?.costs.length ?? 0) ?? 0,
      };
    }
  }
  if (d.abilities && typeof d.abilities === 'object') {
    for (const [k, v] of Object.entries(d.abilities)) if (ABILITY_BY_ID[k]) s.abilities[k] = int(v, 1, 5) ?? 1;
  }
  s.slot2 = !!d.slot2;
  if (Array.isArray(d.slots)) {
    const ok = (v: unknown): string | null => (typeof v === 'string' && s.abilities[v] ? v : null);
    s.slots = [ok(d.slots[0]), s.slot2 ? ok(d.slots[1]) : null];
    if (s.slots[0] && s.slots[0] === s.slots[1]) s.slots[1] = null;
  }
  if (d.companions && typeof d.companions === 'object') {
    for (const [k, v] of Object.entries(d.companions)) {
      const id = COMPANION_BY_ID[k] ? k : OLD_COMPANIONS[k];
      if (id && COMPANION_BY_ID[id]) s.companions[id] = Math.max(s.companions[id] ?? 1, int(v, 1, 5) ?? 1);
    }
  }
  const comp = typeof d.companion === 'string' ? (COMPANION_BY_ID[d.companion] ? d.companion : OLD_COMPANIONS[d.companion]) : undefined;
  if (comp && s.companions[comp]) s.companion = comp;
  s.bestStreak = int(d.bestStreak) ?? 0;
  if (Array.isArray(d.achievements)) s.achievements = d.achievements.filter((a): a is string => typeof a === 'string');
  if (d.stats && typeof d.stats === 'object') {
    for (const [k, v] of Object.entries(d.stats)) {
      const n = int(v);
      if (n !== undefined) s.stats[k] = n;
    }
  }
  if (typeof d.music === 'boolean') s.music = d.music;
  if (typeof d.sfx === 'boolean') s.sfx = d.sfx;
  if (typeof d.seenIntro === 'boolean') s.seenIntro = d.seenIntro;
  if (Array.isArray(d.story)) s.story = d.story.filter((a): a is string => typeof a === 'string');
  if (Array.isArray(d.cutscenes)) s.cutscenes = d.cutscenes.filter((a): a is string => typeof a === 'string');
  // saves that already finished World 1 (the shield is sold at its end) have no shield
  s.shieldSold = typeof d.shieldSold === 'boolean' ? d.shieldSold : s.unlocked >= 10;
  s.khopeshBroken = typeof d.khopeshBroken === 'boolean' ? d.khopeshBroken : false;
  if (Array.isArray(d.memories)) s.memories = d.memories.filter((a): a is string => typeof a === 'string');
  s.oathBlessed = typeof d.oathBlessed === 'boolean' ? d.oathBlessed : false;
  // a save that got past the Defence of the Light (1-6) already holds the forked sword, and the Arabian sword is gone
  if (s.unlocked >= 6 && !s.weapons.includes('sayf')) s.weapons.push('sayf');
  if (s.unlocked >= 6 || s.weapons.includes('sayf')) s.khopeshBroken = true;
  return s;
}

export const save = new SaveSystem();
