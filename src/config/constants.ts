/** Global tuning constants. Gameplay numbers live here; content lives in src/data. */

/** 16:9 base resolution. 384x216 scales by exact integers to 768x432, 1152x648, 1920x1080... */
export const GAME_WIDTH = 384;
export const GAME_HEIGHT = 216;
export const TILE_SIZE = 16;

export const WORLD_GRAVITY = 900;

/** Tile index (in the 'tiles' tileset) that the Stone Maul can break. */
export const CRACKED_WALL_TILE = 4;

/** Ash meter + Ash Strike (large area burst). */
export const ASH = {
  max: 100,
  radius: 64,
  damage: 4,
  knockback: 260,
  staggerMs: 500,
} as const;

export const PLAYER = {
  maxHealth: 5,
  reviveHealth: 3,
  runSpeed: 112,
  groundAccel: 1300,
  airAccel: 900,
  groundFriction: 1500,
  airFriction: 350,
  jumpVelocity: -300,
  /** Extra mid-air jumps (1 = double jump). */
  airJumps: 1,
  airJumpVelocity: -265,
  /** Multiplier applied to upward speed when jump is released early (variable height). */
  jumpCutFactor: 0.42,
  maxFallSpeed: 420,
  coyoteMs: 90,
  jumpBufferMs: 110,
  attackBufferMs: 140,
  invincibleMs: 1000,
  hurtStunMs: 220,
  knockbackX: 150,
  knockbackY: -150,
  /** Falling into a pit costs this much health. */
  pitDamage: 1,
} as const;

export const COLORS = {
  player: 0x4cc9f0,
  text: '#ffffff',
  textDim: '#9aa3b5',
  panel: 0x1b2238,
  button: 0x34406b,
  buttonHover: 0x4b5a96,
  buttonDisabled: 0x2a2f42,
  gold: 0xffd23f,
  ember: 0xff7a3c,
} as const;

export const DEPTH = {
  background: -10,
  tiles: 0,
  pickups: 5,
  enemies: 10,
  projectiles: 15,
  player: 20,
  fx: 30,
  secretCover: 40,
  ui: 100,
} as const;

export const TEXT_STYLE = {
  fontFamily: 'monospace',
  fontSize: '10px',
  color: COLORS.text,
} as const;

/** localStorage key (bump the suffix if the save format ever breaks). */
export const SAVE_KEY = 'firstgame.save.v1';
