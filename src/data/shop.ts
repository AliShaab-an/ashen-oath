/**
 * Shop catalogue beyond the stat upgrades: weapon variants (each weapon has a base form plus two
 * forged versions with an ability) and Rakan skins (a recolour + a passive ability).
 * Effects are applied in Player / GameScene through the helpers in src/core/Loadout.ts.
 */

export type Ramp = [hi: string, base: string, shade: string];

export interface SkinDef {
  id: string;
  name: string;
  /** The passive ability, shown in the shop. */
  desc: string;
  cost: number;
  /** Recolours of Rakan's three cloth materials (undefined = keep). */
  cloak?: Ramp;
  scarf?: Ramp;
  leather?: Ramp;
}

/** Rakan's original material ramps (scripts/pixlib.py: dark, red, leather). */
export const RAKAN_RAMPS: Record<'cloak' | 'scarf' | 'leather', Ramp> = {
  cloak: ['#3A4066', '#222642', '#161A30'],
  scarf: ['#E04A34', '#BE281E', '#82180F'],
  leather: ['#8A5A38', '#64402A', '#442A1C'],
};

export const SKINS: SkinDef[] = [
  { id: 'oathguard', name: 'Oathguard', desc: 'The last of the order. No special gift.', cost: 0 },
  {
    id: 'wanderer',
    name: 'Dune Wanderer',
    desc: '+25% gold from every level.',
    cost: 250,
    cloak: ['#D4A868', '#B08048', '#7C5530'],
    scarf: ['#5AB4A8', '#2E7C78', '#1A4650'],
  },
  {
    id: 'stalker',
    name: 'Night Stalker',
    desc: 'Dashes go further, recharge faster and stay invincible longer.',
    cost: 400,
    cloak: ['#34344A', '#1E1E2E', '#121220'],
    scarf: ['#B070D0', '#7A3C9A', '#44205C'],
    leather: ['#4A4458', '#34303E', '#222028'],
  },
  {
    id: 'ember',
    name: 'Ember-Sworn',
    desc: 'Ash meter fills 40% faster. Ash Strike deals +3 damage.',
    cost: 500,
    cloak: ['#5C4A48', '#3A2E32', '#241C22'],
    scarf: ['#FFC060', '#FF6E28', '#BE281E'],
  },
  {
    id: 'sentinel',
    name: 'Bone Sentinel',
    desc: '+20 max health. Hearts from pots heal more.',
    cost: 650,
    cloak: ['#F6EEDB', '#D8CCB0', '#A09070'],
    scarf: ['#4C5472', '#2E3450', '#1C2038'],
    leather: ['#B8A888', '#8C7C60', '#5A4C38'],
  },
  {
    id: 'sunguard',
    name: "Sun King's Guard",
    desc: 'Every 8 kills restores some health.',
    cost: 900,
    cloak: ['#F0C060', '#C98A30', '#8A5A20'],
    scarf: ['#F6EEDB', '#E8DEC4', '#B8A888'],
    leather: ['#82283A', '#5C1828', '#3A0E1A'],
  },
];

export type VariantEffect = 'none' | 'burn' | 'swift' | 'quake' | 'obsidian' | 'blast' | 'storm';

export interface VariantDef {
  id: string;
  weapon: 'khopesh' | 'maul' | 'javelins';
  name: string;
  desc: string;
  cost: number;
  effect: VariantEffect;
  /** Tint for the weapon icon and hit sparks. */
  tint: number;
}

export const VARIANTS: VariantDef[] = [
  { id: 'khopesh', weapon: 'khopesh', name: 'Bronze Khopesh', desc: 'The blade you were buried with.', cost: 0, effect: 'none', tint: 0xffffff },
  { id: 'khopesh_ember', weapon: 'khopesh', name: 'Ember Khopesh', desc: 'Hits set foes ablaze: 1 damage a second for 3 seconds.', cost: 300, effect: 'burn', tint: 0xff8a50 },
  { id: 'khopesh_sirocco', weapon: 'khopesh', name: 'Sirocco Blade', desc: 'Swings 25% faster with longer reach. +1 damage on the finisher.', cost: 600, effect: 'swift', tint: 0x9fe8d8 },
  { id: 'maul', weapon: 'maul', name: 'Stone Maul', desc: 'Breaks guards and cracked walls.', cost: 0, effect: 'none', tint: 0xffffff },
  { id: 'maul_quake', weapon: 'maul', name: 'Quake Maul', desc: 'Ground slams send a shockwave: 2 damage to grounded foes nearby.', cost: 400, effect: 'quake', tint: 0xe0b070 },
  { id: 'maul_obsidian', weapon: 'maul', name: 'Obsidian Maul', desc: '+2 damage. Kills fill the Ash meter twice as fast.', cost: 700, effect: 'obsidian', tint: 0x9080c0 },
  { id: 'javelins', weapon: 'javelins', name: 'Oath Javelins', desc: 'Throw them, then pick them back up.', cost: 0, effect: 'none', tint: 0xffffff },
  { id: 'javelins_ember', weapon: 'javelins', name: 'Ember Javelins', desc: 'Explode on impact: 2 damage to everything close by.', cost: 350, effect: 'blast', tint: 0xff8a50 },
  { id: 'javelins_storm', weapon: 'javelins', name: 'Storm Javelins', desc: 'Fly straight and pierce every foe. +2 javelins.', cost: 650, effect: 'storm', tint: 0x9cc8ff },
];

export const SKIN_BY_ID: Record<string, SkinDef> = Object.fromEntries(SKINS.map((s) => [s.id, s]));
export const VARIANT_BY_ID: Record<string, VariantDef> = Object.fromEntries(VARIANTS.map((v) => [v.id, v]));
