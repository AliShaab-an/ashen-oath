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
  /** Set at runtime from the equipped weapon version (src/data/catalog.ts). */
  effect?: import('./catalog').VariantEffect;
  hitbox: Box;
}

export interface SpecialDef {
  name: string;
  desc: string;
  cooldownMs: number;
  damage: number;
  radius?: number;
  hits?: number;
  speed?: number;
}

export interface WeaponUpgrade {
  perLevel: number;
  costs: number[];
  regenFasterMs?: number;
}

export interface WeaponDef {
  name: string;
  /** Frame in the weapon_icons sheet. */
  icon: number;
  /** Where the weapon is found (shown in the shop while it is still missing). */
  where?: string;
  /** Thrown weapons: base ammo (upgradable). */
  ammo?: number;
  /** The weapon's own special move (special button, cooldown). */
  special: SpecialDef;
  /** Family upgrades: shared by every forged version of the weapon (decision D1). */
  upgrades: { damage: WeaponUpgrade; speed: WeaponUpgrade; ammo?: WeaponUpgrade };
  /** Forged versions (the first is the base weapon). */
  versions: { id: string; name: string; short?: string; desc: string; effect: import('./catalog').VariantEffect; tint: string; cost: import('./catalog').Cost }[];
  combo: AttackDef[];
  air: AttackDef;
  /** Down strike: down + attack in the air. Plunges until it lands or hits (then bounces). */
  plunge: AttackDef;
}

export type EnemyKind = 'husk' | 'archer' | 'shield' | 'swarm' | 'boss' | 'raider' | 'spear' | 'wallarcher' | 'pourer' | 'brute' | 'hound' | 'gatekeeper' | 'champion' | 'crossbow' | 'turret' | 'duelist';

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
  /** Ranged: launch height above the feet (px) and an optional tint (the cobra's venom is green). */
  shootY?: number;
  shotTint?: string;
  /** Archers: arrows per volley and the gap between them. */
  volley?: number;
  volleyGapMs?: number;
  /** Crossbow bolts: heavy (drawn larger), straight, parryable */
  heavy?: boolean;
  /** How much larger than its rig's own size the foe is drawn (docs/ART_STYLE.md height table); body and reach are already scaled in the data */
  scale?: number;
  hitbox: Box;
  hitstunMs: number;
  knockbackResist: number;
  coins: number;
}

export const WEAPONS = weaponsJson as Record<string, WeaponDef>;
export const WEAPON_ORDER = ['khopesh', 'maul', 'javelins', 'sayf'];
export const ENEMIES = enemiesJson as Record<string, EnemyDef>;

export function enemyDef(id: string): EnemyDef {
  const d = ENEMIES[id];
  if (!d) throw new Error(`Unknown enemy "${id}" (src/data/enemies.json)`);
  return d;
}

export interface LevelDef {
  id: string;
  /** "1-1" ... shown on cards and the level select. */
  num: string;
  name: string;
  map: string;
  /** Background set + tint. */
  bg: 'underground' | 'desert' | 'valley';
  tint: number;
  music: 'tomb' | 'battle' | 'boss' | 'trial' | 'oasis' | 'fortress';
  /** Short line shown on the level card. */
  intro: string;
  /** An outdoor night: a blue veil over the level, lit by lamps and torches. */
  night?: boolean;
  /** Darkness of the night veil (0..1); lamps and torches carve light out of it. */
  veil?: number;
  /** Patrols see far only where Rakan is lit or noisy (2-6, Night Raid). */
  stealth?: boolean;
  /** Terrain theme override (a cistern uses the valley stone under the underground look). */
  theme?: number;
}

/** World 1, The Years of Light: levels 1-1 to 1-10 (mini-boss on 1-3, boss on 1-10). Maps: public/assets/maps (scripts/levels/*). */
export const LEVELS: LevelDef[] = [
  { id: 'camp1', num: '1-1', name: 'The Young Warrior', map: 'camp1.json', bg: 'desert', tint: 0xf0d8b8, music: 'oasis', intro: 'Sefa: The camp woke before the sun, and one young warrior was already awake.' },
  { id: 'march', num: '1-2', name: 'The Road to the Wells', map: 'march.json', bg: 'desert', tint: 0xe8c8a0, music: 'battle', intro: 'Sefa: Two days of sand lay between the camp and the wells.' },
  { id: 'wells', num: '1-3', name: 'The Wells', map: 'wells.json', bg: 'desert', tint: 0xe0b890, music: 'battle', intro: 'Sefa: Both armies wanted the water. Before a blade was drawn, the champions stepped out.' },
  { id: 'hill', num: '1-4', name: 'The March to the Hill', map: 'hill.json', bg: 'desert', tint: 0xdcb890, music: 'battle', intro: 'Sefa: The army set out for the high ground, and the climb began.' },
  { id: 'archers', num: '1-5', name: "The Archers' Post", map: 'archers.json', bg: 'desert', tint: 0xd8b088, music: 'battle', intro: 'Sefa: The post held the Hill\'s eyes. Then the archers lost heart.' },
  { id: 'light', num: '1-6', name: 'Defending the Light', map: 'light.json', bg: 'desert', tint: 0xd0a888, music: 'fortress', intro: 'Sefa: On the crest the light was waiting. They came for it in waves.' },
  { id: 'forked', num: '1-7', name: 'The Forked Blade', map: 'forked.json', bg: 'desert', tint: 0xe0b080, music: 'battle', intro: 'Sefa: With a new blade in his hand, he drove them back, field by field.' },
  { id: 'trench', num: '1-8', name: 'The Trench', map: 'trench.json', bg: 'desert', tint: 0xd8a880, music: 'fortress', intro: 'Sefa: The armies dug in, and the trench between them became the whole war.' },
  { id: 'siege', num: '1-9', name: 'The Night Siege', map: 'siege.json', bg: 'desert', tint: 0x8a96d0, music: 'fortress', night: true, veil: 0.5, intro: 'Sefa: They came at night, with torches and the wind behind them.' },
  { id: 'champion', num: '1-10', name: 'The Champion of the Trench', map: 'champion.json', bg: 'desert', tint: 0xe8a888, music: 'boss', intro: 'Sefa: The enemy sent the one man they were proudest of. Only one answered.' },
];

/**
 * World 2, The Valley of Fortresses: levels 2-1 ... 2-10 (2-10 is the only one inside the citadel).
 * Only built levels are listed; the rest arrive stage by stage (docs/ROADMAP.md, Phase 11).
 */
export const WORLD2: LevelDef[] = [
  { id: 'valley1', num: '2-1', name: 'The Palm Road', map: 'valley1.json', bg: 'valley', tint: 0x9aa8e0, music: 'oasis', night: true, intro: 'Sefa: Beyond the sands lay a green valley, and on every hill a fortress that would not open.' },
  { id: 'valley2', num: '2-2', name: 'The Siege Camp', map: 'valley2.json', bg: 'valley', tint: 0x8e9ad8, music: 'fortress', night: true, intro: 'Sefa: The besiegers\' tents were burning when Rakan came. He held the camp.' },
  { id: 'valley3', num: '2-3', name: 'The First Fort', map: 'valley3.json', bg: 'valley', tint: 0xa0a8e0, music: 'fortress', night: true, intro: 'Sefa: The first fort had archers on every wall. Rakan sent the arrows home.' },
  { id: 'valley4', num: '2-4', name: 'The Cisterns', map: 'valley4.json', bg: 'underground', theme: 3, tint: 0x9ab0d8, music: 'tomb', night: true, veil: 0.6, intro: 'Sefa: Under the fort the old water runs. It was dark down there.' },
  { id: 'valley5', num: '2-5', name: 'The Tower Fort', map: 'valley5.json', bg: 'valley', tint: 0xb0a0d0, music: 'fortress', night: true, intro: 'Sefa: The Gatekeeper held the top of the tower, and the way on.' },
  { id: 'valley6', num: '2-6', name: 'Night Raid', map: 'valley6.json', bg: 'valley', tint: 0x7c88c8, music: 'oasis', night: true, veil: 0.68, stealth: true, intro: 'Sefa: The patrols saw by torchlight. Rakan went where the torches did not reach.' },
  { id: 'valley7', num: '2-7', name: 'Rams and Ramparts', map: 'valley7.json', bg: 'valley', tint: 0xe0b898, music: 'fortress', intro: 'Sefa: The besiegers left a ram. The walls burned everything that came near it.' },
  { id: 'valley8', num: '2-8', name: 'The Shrine of the Oath', map: 'valley8.json', bg: 'valley', tint: 0xb8a8e8, music: 'oasis', night: true, veil: 0.4, intro: 'Sefa: The old Oathguard swore here once. Rakan swore again.' },
  { id: 'valley9', num: '2-9', name: 'The Great Gate', map: 'valley9.json', bg: 'valley', tint: 0xd8a890, music: 'fortress', intro: 'Sefa: The Great Gate could not be broken. So Rakan took hold of it.' },
  { id: 'valley10', num: '2-10', name: 'The Stone-Helm Champion', map: 'valley10.json', bg: 'underground', theme: 3, tint: 0xff9070, music: 'boss', intro: 'Sefa: Inside the citadel stood the pact\'s champion, and a whisper at his ear.' },
];

/** Every playable level in order: World 1 then World 2 (a level index is a position in this list). */
export const ALL_LEVELS: LevelDef[] = [...LEVELS, ...WORLD2];

/** World 1's name (shown on the level select). */
export const WORLD_NAME = 'World 1  -  The Years of Light';

/**
 * Rakan's journey: the war against Shaitan walks from world to world,
 * and the Oathguard follows it. Only complete worlds ship (docs/GAME_DESIGN.md): the rest are
 * shown sealed on the level select, as the road ahead.
 */
export interface WorldDef {
  num: number;
  name: string;
  blurb: string;
  levels: LevelDef[];
  sealed?: boolean;
}
export const WORLDS: WorldDef[] = [
  { num: 1, name: 'The Years of Light', blurb: 'The first war: the wells, the hill, the trench.', levels: LEVELS },
  { num: 2, name: 'The Valley of Fortresses', blurb: 'Shaitan\'s pact holds the fortresses. The gates never open.', levels: WORLD2 },
  { num: 3, name: 'The Crimson Plain', blurb: 'Coming soon. Where the light fades and the war turns.', levels: [], sealed: true },
  { num: 4, name: 'Mirefen, the Drowned Wood', blurb: 'Where Azhar fled. The rain there never stops.', levels: [], sealed: true },
  { num: 5, name: 'The Frostforge Peaks', blurb: 'A forge-city that sold its winter for fire.', levels: [], sealed: true },
  { num: 6, name: 'The Sky Bazaar', blurb: 'Floating markets where names are traded like coin.', levels: [], sealed: true },
  { num: 7, name: 'The Hollow Throne', blurb: 'The heart of the Hollow Flame.', levels: [], sealed: true },
];

/** Trial of the Sands: short rooms picked at random, one life (scripts/levels/trial.py). */
export const TRIAL_ROOMS: LevelDef[] = [
  { id: 'trial', num: 'T', name: 'Ember Arena', map: 'trial.json', bg: 'underground', tint: 0xff9070, music: 'trial', intro: 'Survive the waves.' },
  { id: 'sands1', num: 'T', name: 'Spike Lane', map: 'sands1.json', bg: 'desert', tint: 0xe0b890, music: 'trial', intro: 'Lure them over the spikes.' },
  { id: 'sands2', num: 'T', name: 'Archer Gallery', map: 'sands2.json', bg: 'underground', tint: 0xd8c8ff, music: 'trial', intro: 'Send the arrows home.' },
  { id: 'sands3', num: 'T', name: 'Quicksand Crossing', map: 'sands3.json', bg: 'desert', tint: 0xffc890, music: 'trial', intro: 'The sand swallows the careless.' },
  { id: 'sands4', num: 'T', name: 'Fire Hall', map: 'sands4.json', bg: 'underground', tint: 0xff9a70, music: 'trial', intro: 'Time the flames.' },
  { id: 'sands5', num: 'T', name: 'Shield Wall', map: 'sands5.json', bg: 'desert', tint: 0xd0b0a0, music: 'trial', intro: 'Parry, or break them.' },
  { id: 'sands6', num: 'T', name: 'Collapsing Hall', map: 'sands6.json', bg: 'underground', tint: 0xffd8b0, music: 'trial', intro: 'Mind the ceiling.' },
];
