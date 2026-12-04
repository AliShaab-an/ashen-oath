import enemiesJson from './enemies.json';
import weaponsJson from './weapons.json';

export interface Box {
  /** x: forward from the body centre (mirrored when facing left); y: up from the feet (negative). */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AttackDef {
  anim: string;
  /** pixelfx slash sheet key in FX ('' = none, the sprite's own smear is used). */
  fx: string;
  /** Sprite frame ranges for each phase. */
  frames: { startup: number[]; active: number[]; recovery: number[] };
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  knockback: number;
  /** Upward pop given to the target. */
  launch: number;
  /** Forward step at the start of the active phase. */
  lunge: number;
  impact: 'light' | 'heavy';
  breaksWalls?: boolean;
  /** Breaks a Shieldbearer's guard. */
  guardBreak?: boolean;
  /** Throws a javelin at the start of the active phase instead of a melee hitbox. */
  ranged?: boolean;
  /** Set at runtime from the equipped weapon variant (src/data/shop.ts). */
  effect?: import('./shop').VariantEffect;
  hitbox: Box;
}

export interface WeaponDef {
  name: string;
  /** Frame in the weapon_icons sheet. */
  icon: number;
  /** Thrown weapons: base ammo (upgradable). */
  ammo?: number;
  combo: AttackDef[];
  air: AttackDef;
  /** Down strike: down + attack in the air. Plunges until it lands or hits (then bounces). */
  plunge: AttackDef;
}

export type EnemyKind = 'husk' | 'archer' | 'shield' | 'swarm' | 'boss';

export interface EnemyDef {
  name: string;
  kind: EnemyKind;
  hp: number;
  body: { w: number; h: number };
  patrolSpeed: number;
  chaseSpeed: number;
  sight: number;
  attackRange: number;
  /** The telegraph: held wind-up pose + flash before the attack can hurt. */
  windupMs: number;
  attackMs: number;
  lungeSpeed: number;
  recoverMs: number;
  damage: number;
  arrowSpeed?: number;
  hitbox: Box;
  hitstunMs: number;
  knockbackResist: number;
  coins: number;
}

export const WEAPONS = weaponsJson as Record<string, WeaponDef>;
export const WEAPON_ORDER = ['khopesh', 'maul', 'javelins'];
export const ENEMIES = enemiesJson as Record<string, EnemyDef>;

export function enemyDef(id: string): EnemyDef {
  const d = ENEMIES[id];
  if (!d) throw new Error(`Unknown enemy "${id}" (src/data/enemies.json)`);
  return d;
}

export interface LevelDef {
  id: string;
  name: string;
  map: string;
  /** Background set + tint. */
  bg: 'underground' | 'desert';
  tint: number;
  music: 'tomb' | 'battle' | 'boss' | 'trial';
  /** Short line shown on the level card. */
  intro: string;
}

/** World 1 in play order. Maps live in public/assets/maps (scripts/levels/*). */
export const LEVELS: LevelDef[] = [
  { id: 'tomb1', name: 'The Waking Tomb', map: 'tomb1.json', bg: 'underground', tint: 0xffffff, music: 'tomb', intro: 'Beneath Ur-Saba, the last Oathguard wakes.' },
  { id: 'tomb2', name: 'Halls of the Sleepers', map: 'tomb2.json', bg: 'underground', tint: 0xe8d8ff, music: 'tomb', intro: 'The dead here do not sleep. Mind the floor.' },
  { id: 'tomb3', name: 'The Maul Vault', map: 'tomb3.json', bg: 'underground', tint: 0xffe0c8, music: 'battle', intro: 'A weapon heavy enough to break a king\'s walls.' },
  { id: 'market1', name: 'Collapsed Market', map: 'market1.json', bg: 'desert', tint: 0xd8b8a0, music: 'battle', intro: 'The city square, buried in one night.' },
  { id: 'market2', name: 'Market Depths', map: 'market2.json', bg: 'desert', tint: 0xc8a890, music: 'battle', intro: 'Spears of the Oath. Throw true, take them back.' },
  { id: 'temple1', name: 'Temple of the Drought', map: 'temple1.json', bg: 'underground', tint: 0xffd0a0, music: 'tomb', intro: 'Here the king made his bargain with fire.' },
  { id: 'temple2', name: 'The Sanctum', map: 'temple2.json', bg: 'underground', tint: 0xffb080, music: 'battle', intro: 'The carrion birds remember every name.' },
  { id: 'bridges', name: 'Sandstorm Bridges', map: 'bridges.json', bg: 'desert', tint: 0xff9e70, music: 'battle', intro: 'The wind wants you in the abyss.' },
  { id: 'road', name: "The King's Road", map: 'road.json', bg: 'desert', tint: 0xff8a60, music: 'battle', intro: 'Every soldier of Ur-Saba stands between you and the gate.' },
  { id: 'warden', name: 'The Hollow Warden', map: 'warden.json', bg: 'underground', tint: 0xff7050, music: 'boss', intro: 'Your old commander. Bound to Azhar. Set him free.' },
];

/** Endless wave arena (gold farming). Opens after level 2. */
export const TRIAL: LevelDef = {
  id: 'trial',
  name: 'Trial of Embers',
  map: 'trial.json',
  bg: 'underground',
  tint: 0xff9070,
  music: 'trial',
  intro: 'Endless waves. Every wave you survive pays in gold.',
};
export const TRIAL_UNLOCK = 2;

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  costs: number[];
  /** Requires this weapon to be owned. */
  needs?: string;
}

/** Gold shop. Effects are applied in Player / GameScene via save.upgrade(id). */
export const UPGRADES: UpgradeDef[] = [
  { id: 'vitality', name: 'Vitality', desc: '+20 max health', costs: [60, 140, 260] },
  { id: 'edge', name: 'Sharpened Edge', desc: 'Khopesh +1 damage on the finisher, then on every hit', costs: [90, 220] },
  { id: 'windstep', name: 'Wind Step', desc: 'Longer dash invincibility, faster recharge', costs: [110] },
  { id: 'ember', name: 'Ember Heart', desc: 'Ash meter fills 30% faster', costs: [80, 200] },
  { id: 'might', name: 'Stone Might', desc: 'Stone Maul +1 damage', costs: [120], needs: 'maul' },
  { id: 'quiver', name: 'Deep Quiver', desc: '+1 Oath Javelin, and they re-form faster', costs: [70, 160], needs: 'javelins' },
];
