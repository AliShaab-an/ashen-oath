import Phaser from 'phaser';
import { services } from '../ads/services';
import { T } from '../config/tuning';
import { Debug } from '../core/Debug';
import { DEPTH, GAME_H, GAME_W, RENDER, TILE } from '../core/depth';
import { Feel } from '../core/Feel';
import { Input } from '../core/Input';
import { abilityDamage, armorMult, companion, effectOf, ensureSkin, parryStunMult, rakanKey, version } from '../core/Loadout';
import { achieve } from '../core/Achievements';
import { save } from '../core/Save';
import { playAmbience, playMusic, sfx } from '../core/Sfx';
import { decorate, DESERT_PROPS } from './Decor';
import { enemyDef, ALL_LEVELS, LEVELS, TRIAL_ROOMS, WEAPONS, type AttackDef, type LevelDef } from '../data';
import { ABILITY_BY_ID, ECONOMY } from '../data/catalog';
import { Companion, type CompanionWorld } from '../entities/Companion';
import { BACKGROUNDS } from '../data/assets';
import { createEnemy, type Enemy, type EnemyWorld } from '../entities/Enemy';
import { AttackCoordinator, budgetForWorld } from '../combat/coordinator';
import { findSpawnX } from '../combat/rules';
import { Player, type World } from '../entities/Player';
import { wantsTouch } from '../ui/Touch';
import { skinTextures } from '../hd/assets';
import { LionStrike, type CutTarget } from '../core/LionStrike';
import { tuning, worldOf } from '../data/difficulty';
import { EnemyActor, SpriteActor } from '../cutscene/actors';
import type { Champion, DuelChampion } from '../entities/Enemy';
import { CUTSCENES } from '../cutscene/data';
import type { CutsceneUI } from '../cutscene/CutsceneUI';
import { Director, type Cam } from '../cutscene/Director';
import { LevelHost, type LevelBridge } from '../cutscene/LevelHost';
import { PlayerActor } from '../cutscene/PlayerActor';
import { HdLevel } from '../hd/HdLevel';
import {
  Arrow,
  Checkpoint,
  Chest,
  Coin,
  Crumble,
  FallingStone,
  FireJet,
  Fireball,
  Gate,
  HeartPickup,
  Javelin,
  Lever,
  LooseCoin,
  Pot,
  SandPit,
  Shrine,
  SpikeTrap,
  Tablet,
  WindZone,
  torch,
  makeTrapTextures,
  makeChestTexture,
  makeCompanionTextures,
  Npc,
  Memory,
  MEMORY_COUNT,
  MEMORY_IDS,
  WORLD_MEMORIES,
  splinters,
} from '../entities/Props';
import STORY from '../data/story.json';

export type TalkLine = [speaker: string, text: string];

const CRACKED = 4;
/** Rakan sits this far below the screen centre: deep maps show the ground he walks on, not the earth under it. */
const CAM_DY = 44;
/** tilesets/terrain.png (scripts/art/terrain.py): one row per theme, 34 tiles a row. */
const TERRAIN_GID = 1000;
const TERRAIN_COLS = 64;
/** Materials in the ground layer (scripts/levels/rooms.py): 6 wooden one-way plank, 7 rock, 8 masonry, 9 pillar. */
const K_BRICK = 0;
const K_ROCK = 1;
const K_PILLAR = 2;
const K_WOOD = 3;
/** Row of the extras (plank) in terrain.png, after 4 themes x 3 kinds. */
const EXTRA_ROW = 12;
const BACK_COLS = 17;
function terrainTheme(l: LevelDef): number {
  if (l.theme !== undefined) return l.theme;
  if (l.bg === 'valley') return 3;
  if (l.id.startsWith('temple') || l.id === 'sands4' || l.id === 'warden') return 2;
  return l.bg === 'desert' ? 1 : 0;
}

export interface HudState {
  health: number;
  maxHealth: number;
  gold: number;
  shards: number;
  chests: [found: number, total: number];
  secrets: [found: number, total: number];
  /** Trial of the Sands: rooms cleared this run (null in story levels). */
  streak: number | null;
  ash: number;
  weaponIcon: number;
  weaponName: string;
  weaponTint: number;
  /** Arena rooms: current wave (null otherwise). */
  wave: number | null;
  ammo: number | null;
  maxAmmo: number;
  canSwap: boolean;
  boss: { name: string; hp: number; max: number } | null;
  /** 0..1 recharge (1 = ready), rounded so the HUD only redraws on visible change. */
  dash: number;
  parry: number;
  special: number;
  specialName: string;
  /** Ability slots: short label + recharge (Lion's Strike: the Resolve meter). */
  slots: { label: string; charge: number }[];
  veil: boolean;
}

/** A run of the Trial of the Sands, carried from room to room. */
export interface TrialRun {
  streak: number;
  gold: number;
  shards: number;
  revived: boolean;
  last?: string;
}

export interface Results {
  levelIndex: number;
  timeMs: number;
  gold: number;
  shards: number;
  deaths: number;
  /** Gold from the clear bonus (included in gold). */
  bonus: number;
  chests: [found: number, total: number];
  secrets: [found: number, total: number];
  /** Best ever for this level (after this run). */
  best: { chests: number; secrets: number };
  firstClear: boolean;
  /** Trial of the Sands result. */
  trial?: { streak: number; best: number; newBest: boolean };
  /** Rewarded extras already used on this results screen. */
  doubled?: boolean;
  sealed?: boolean;
}

type Prop = { [k: string]: string | number };

const KEY_HINTS: Record<string, [desktop: string, touch: string]> = {
  attack: ['[X]', 'the sword button'],
  jump: ['[Space]', 'the jump button'],
  dash: ['[C]', 'the dash button'],
  parry: ['[V]', 'the shield button'],
  ash: ['[F]', "the Lion's Strike button"],
  down: ['[Down]', 'the down arrow'],
  swap: ['[Q]', 'tap your weapon'],
  special: ['[R]', 'the weapon special button'],
};

/** Inscriptions name buttons as {parry}, {attack}...: shown as keys on desktop, button names on touch. */
function keyHints(text: string): string {
  const touch = services.platform.isMobile() || wantsTouch();
  return text.replace(/\{(\w+)\}/g, (m, k: string) => KEY_HINTS[k]?.[touch ? 1 : 0] ?? m);
}

export class GameScene extends Phaser.Scene implements World, EnemyWorld, CompanionWorld {
  now = 0;
  controls!: Input;
  feel!: Feel;
  player!: Player;
  debug!: Debug;
  levelIndex = 0;
  level!: LevelDef;

  private ground!: Phaser.Tilemaps.TilemapLayer;
  private enemies: Enemy[] = [];
  /** Who may attack now (combat/coordinator.ts); rebuilt per level with the world's budget. */
  coordinator = new AttackCoordinator<Enemy>(budgetForWorld(1));
  private tents: { sprite: Phaser.GameObjects.Image; hp: number; max: number; x: number; light?: boolean }[] = [];
  private ambushPts: { x: number; y: number }[] = [];
  private raidSpawns: { x: number; y: number }[] = [];
  private camp: { zone: Phaser.Geom.Rectangle; waves: number; wave: number; state: 'idle' | 'fight' | 'won'; pending: number; nextAt: number; cut?: string; cutMid?: string } | null = null;
  private ram: { s: Phaser.GameObjects.Sprite; hp: number; max: number; endX: number; done: boolean; heat: number; bar: Phaser.GameObjects.Graphics } | null = null;
  private waters: Phaser.Geom.Rectangle[] = [];
  private locks: { zone: Phaser.Geom.Rectangle; group: string; state: 'idle' | 'locked' | 'done'; foes: Enemy[] }[] = [];
  private throwZone: Phaser.Geom.Rectangle | null = null;
  private bridgeSpan: Phaser.Geom.Rectangle | null = null;
  private lastGateSpark = 0;
  private gg: {
    img: Phaser.GameObjects.Image;
    x: number;
    y: number;
    state: 'sealed' | 'cutscene' | 'carried' | 'thrown' | 'bridge';
    meter: number;
    dwell: number;
    bounceAt: number;
    bounces: number;
    hinted: boolean;
    hintAt: number;
    shakeAt: number;
    flightX: number;
    bar: Phaser.GameObjects.Graphics;
  } | null = null;
  private arrows!: Phaser.Physics.Arcade.Group;
  private javelins!: Phaser.Physics.Arcade.Group;
  private fireballs!: Phaser.Physics.Arcade.Group;
  private looseCoins!: Phaser.Physics.Arcade.Group;
  private crumbles!: Phaser.Physics.Arcade.StaticGroup;
  private gates!: Phaser.Physics.Arcade.StaticGroup;
  private coinsPlaced: Coin[] = [];
  private pots: Pot[] = [];
  private checkpoints: Checkpoint[] = [];
  private tablets: Tablet[] = [];
  private npcs: Npc[] = [];
  /** A conversation is on screen (the hero stands still, buttons do nothing). */
  talking = false;
  private levers: Lever[] = [];
  private shrines: Shrine[] = [];
  private hearts: HeartPickup[] = [];
  private memories: Memory[] = [];
  private traps: SpikeTrap[] = [];
  private trapHits = new Map<unknown, Map<Enemy, number>>();
  private stones: FallingStone[] = [];
  private sands: SandPit[] = [];
  private jets: FireJet[] = [];
  private winds: { z: WindZone; fx: Phaser.GameObjects.Particles.ParticleEmitter }[] = [];
  private spikes: Phaser.Geom.Rectangle[] = [];
  private bg: { s: Phaser.GameObjects.TileSprite; f: number; y0: number }[] = [];
  private chests: Chest[] = [];
  private secretZones: { rect: Phaser.Geom.Rectangle; found: boolean; index: number }[] = [];
  private shards = 0;
  private companion?: Companion;
  private damageTaken = 0;
  private exitZone?: Phaser.Geom.Rectangle;
  private exitLocked = false;
  private exitDoor?: Phaser.GameObjects.Image;
  /** Fake walls: drawn like stone, no collision; they fade while Rakan is inside. */
  private fakeWalls: { rect: Phaser.Geom.Rectangle; tiles: Phaser.GameObjects.Image[] }[] = [];
  private arenaZone?: Phaser.Geom.Rectangle;
  private boss: Enemy | null = null;
  private armGlow!: Phaser.GameObjects.Image;
  private armEmbers!: Phaser.GameObjects.Particles.ParticleEmitter;
  private respawnPoint = { x: 0, y: 0 };
  private lastSafe = { x: 0, y: 0 };
  private frozenUntil = 0;
  private frozen = false;
  private state: 'play' | 'dying' | 'choice' | 'done' = 'play';
  private camLead = 0;
  private shownTablet: Tablet | null = null;
  private hudKey = '';
  private ash = 0;
  private reviveUsed = false;
  private bossActive = false;
  private gold = 0;
  private deaths = 0;
  private kills = 0;
  /** Trial of the Sands run (null in story levels). */
  run: TrialRun | null = null;
  private wavesToClear = 0;
  private wave = 0;
  private waveLive = false;
  private pendingSpawns = 0;
  private spawners: { x: number; y: number }[] = [];

  constructor() {
    super('Game');
  }

  get trial(): boolean {
    return this.run !== null;
  }

  init(data: { levelIndex?: number; blessing?: boolean; trial?: TrialRun }): void {
    this.run = data.trial ? { ...data.trial } : null;
    this.levelIndex = this.run ? -1 : Phaser.Math.Clamp(data.levelIndex ?? 0, 0, ALL_LEVELS.length - 1);
    if (this.run) {
      // a random room, never the same one twice in a row
      const pool = TRIAL_ROOMS.filter((r) => r.id !== this.run!.last);
      this.level = pool[Math.floor(Math.random() * pool.length)]!;
      this.run.last = this.level.id;
    } else this.level = ALL_LEVELS[this.levelIndex]!;
    this.wavesToClear = 0;
    this.exitLocked = false;
    this.chests = [];
    this.fakeWalls = [];
    this.secretZones = [];
    this.shards = 0;
    this.companion = undefined;
    this.damageTaken = 0;
    this.lastHealth = -1;
    this.wave = 0;
    this.waveLive = false;
    this.pendingSpawns = 0;
    this.spawners = [];
    this.now = 0;
    this.enemies = [];
    this.coordinator = new AttackCoordinator<Enemy>(budgetForWorld(worldOf(this.level.num)));
    this.tents = [];
    this.ambushPts = [];
    this.raidSpawns = [];
    this.camp = null;
    this.ram = null;
    this.waters = [];
    this.locks = [];
    this.throwZone = null;
    this.bridgeSpan = null;
    this.gg = null;
    this.coinsPlaced = [];
    this.pots = [];
    this.checkpoints = [];
    this.tablets = [];
    this.npcs = [];
    this.talking = false;
    this.levers = [];
    this.cutZones = [];
    this.enemyActors.clear();
    this.elitesMade = 0;
    this.killTimes = [];
    this.deathSlow = { f: 1, left: 0 };
    this.aimLines = [];
    this.ladders = [];
    this.ladderNear = false;
    this.shrines = [];
    this.hearts = [];
    this.memories = [];
    this.traps = [];
    this.trapHits = new Map();
    this.stones = [];
    this.sands = [];
    this.jets = [];
    this.winds = [];
    this.spikes = [];
    this.bg = [];
    this.fgImgs = [];
    // the darkness belongs to the previous level's display list (destroyed with it)
    this.dark = undefined;
    this.lightImg = undefined;
    this.exitZone = this.arenaZone = undefined;
    this.boss = null;
    this.frozenUntil = 0;
    this.frozen = false;
    this.state = 'play';
    this.camLead = 0;
    this.shownTablet = null;
    this.hudKey = '';
    this.ash = data.blessing ? 100 : 0;
    this.reviveUsed = false;
    this.bossActive = false;
    this.gold = this.deaths = this.kills = 0;
  }

  create(): void {
    this.physics.world.gravity.y = T.gravity;
    this.controls = new Input(this);
    this.feel = new Feel(this);
    ensureSkin(this);
    makeTrapTextures(this);
    makeChestTexture(this);
    makeCompanionTextures(this);
    skinTextures(this.textures); // companions are made here: point them at the HD art
    const prog = this.run ? null : save.level(this.level.id);

    // parallax: the painted backdrop, with the buried skyline of Ur-Saba slotted between its layers
    const baseY = this.level.bg === 'desert' ? 250 : 170;
    void baseY;
    const layers: { key: string; f: number }[] = BACKGROUNDS[this.level.bg].map((l) => ({ key: l.key, f: l.f }));
    if (this.level.bg !== 'valley') {
      layers.splice(2, 0, { key: 'bg_city_far', f: 0.12 });
      layers.splice(4, 0, { key: 'bg_city_near', f: 0.24 });
    }
    for (const l of layers) {
      const s = this.add.tileSprite(0, 0, GAME_W, GAME_H, l.key).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.bg);
      s.setTint(this.level.tint);
      // the picture slides over its own height as the camera climbs the map and never wraps, so the
      // backdrop covers the whole screen at any map height
      const range = Math.max(0, (this.textures.get(l.key).getSourceImage().height as number) - GAME_H);
      this.bg.push({ s, f: l.f, y0: range });
    }

    const map = this.make.tilemap({ key: this.level.id });
    const ts = map.addTilesetImage('tiles', 'tiles');
    if (!ts) throw new Error('tileset "tiles" missing in map');
    // the terrain tileset is not in the map files: add it by hand (gids from TERRAIN_GID)
    const tts = new Phaser.Tilemaps.Tileset('terrain', TERRAIN_GID, TILE, TILE, 0, 0);
    tts.setImage(this.textures.get('terrain'));
    map.tilesets.push(tts);
    const ground = map.createLayer('ground', [ts, tts], 0, 0);
    if (!ground) throw new Error('layer "ground" missing in map');
    this.ground = ground.setDepth(DEPTH.tiles);
    this.terrainRow = terrainTheme(this.level);
    this.mapW = map.width;
    this.mapH = map.height;
    this.lamps = [];
    // materials and false walls are read before the tiles are re-drawn
    this.kinds = new Uint8Array(map.width * map.height);
    ground.forEachTile((t) => {
      this.kinds[t.y * map.width + t.x] = t.index === 6 ? K_WOOD : t.index === 7 ? K_ROCK : t.index === 9 ? K_PILLAR : K_BRICK;
    });
    this.fake = new Set();
    for (const o of map.getObjectLayer('objects')?.objects ?? []) {
      if (o.type !== 'fakewall') continue;
      for (let fx = Math.floor((o.x ?? 0) / TILE); fx < Math.floor(((o.x ?? 0) + (o.width ?? 0)) / TILE); fx++) {
        for (let fy = Math.floor((o.y ?? 0) / TILE); fy < Math.floor(((o.y ?? 0) + (o.height ?? 0)) / TILE); fy++) this.fake.add(fy * map.width + fx);
      }
    }
    this.autotile(0, 0, map.width, map.height);
    this.ground.setCollisionByExclusion([-1, 0]);
    ground.forEachTile((t) => {
      // wooden planks are one-way: solid from above only
      if (this.kinds[t.y * map.width + t.x] === K_WOOD && t.index > 0) {
        t.collideLeft = t.collideRight = t.collideDown = false;
      }
    });
    // the back wall: carved stone behind caves and rooms (levels built from rooms have it)
    if (map.layers.some((l) => l.name === 'back')) {
      const bts = new Phaser.Tilemaps.Tileset('backwall', 2000, TILE, TILE, 0, 0);
      bts.setImage(this.textures.get('backwall'));
      map.tilesets.push(bts);
      const back = map.createLayer('back', [bts], 0, 0);
      if (back) {
        back.setDepth(DEPTH.deco - 8);
        const solidAt = (x: number, y: number): boolean => x < 0 || y < 0 || x >= map.width || y >= map.height || this.kinds[y * map.width + x] !== K_WOOD && !!this.ground.getTileAt(x, y)?.index;
        back.forEachTile((t) => {
          if (t.index <= 0) return;
          t.index = 2000 + this.terrainRow * BACK_COLS + (t.index - 1);
          // ambient shading: stone near the rock is darker
          let d = 4;
          for (let r = 1; r < 4 && d === 4; r++) for (let dy = -r; dy <= r && d === 4; dy++) for (let dx = -r; dx <= r; dx++) if (solidAt(t.x + dx, t.y + dy)) { d = r; break; }
          t.tint = [0xffffff, 0x8a8494, 0xa49eb0, 0xc4bed0, 0xffffff][d]!;
        });
      }
    }
    this.physics.world.setBounds(0, -64, map.widthInPixels, map.heightInPixels + 128);

    this.arrows = this.physics.add.group({ allowGravity: false });
    this.javelins = this.physics.add.group();
    this.fireballs = this.physics.add.group({ allowGravity: false });
    this.looseCoins = this.physics.add.group();
    this.crumbles = this.physics.add.staticGroup();
    this.gates = this.physics.add.staticGroup();

    let spawn = { x: 64, y: 192 };
    for (const o of map.getObjectLayer('objects')?.objects ?? []) {
      const props: Prop = {};
      for (const p of (o.properties ?? []) as { name: string; value: string | number }[]) props[p.name] = p.value;
      const x = o.x ?? 0;
      const y = o.y ?? 0;
      const w = o.width ?? 0;
      const h = o.height ?? 0;
      switch (o.type) {
        case 'player_spawn':
          spawn = { x, y };
          break;
        case 'spawner':
          this.spawners.push({ x, y });
          break;
        case 'raidspawn':
          this.raidSpawns.push({ x, y });
          break;
        case 'tent': {
          const img = this.add.image(x, y, 'deco_valley', 4).setOrigin(0.5, 1).setDepth(DEPTH.props - 1);
          this.tents.push({ sprite: img, hp: 6, max: 6, x });
          break;
        }
        case 'defend':
          this.camp = { zone: new Phaser.Geom.Rectangle(x, y, w, h), waves: Number(props.waves ?? 3), wave: 0, state: 'idle', pending: 0, nextAt: 0, cut: props.cut ? String(props.cut) : undefined, cutMid: props.cutMid ? String(props.cutMid) : undefined };
          break;
        case 'light': {
          // the mentor's light, held against the waves (1-6): it takes the place of the tents, a glow with soft shafts
          const img = this.add.image(x, y - 30, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9a8).setAlpha(0.95).setScale(1.2).setDepth(DEPTH.glow);
          this.tweens.add({ targets: img, scale: { from: 1.1, to: 1.3 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          this.tents.push({ sprite: img, hp: 14, max: 14, x, light: true });
          this.lamps.push({ x, y: y - 30, r: 120 });
          break;
        }
        case 'ambush':
          this.ambushPts.push({ x, y });
          break;
        case 'water':
          this.addWater(x, y, w, h);
          break;
        case 'lockzone':
          this.locks.push({ zone: new Phaser.Geom.Rectangle(x, y, w, h), group: String(props.group ?? 'lock'), state: 'idle', foes: [] });
          break;
        case 'throwzone':
          this.throwZone = new Phaser.Geom.Rectangle(x, y, w, h);
          break;
        case 'gatebridge':
          this.bridgeSpan = new Phaser.Geom.Rectangle(x, y, w, h);
          break;
        case 'greatgate': {
          const img = this.add.image(x, y, 'great_gate').setOrigin(0.5, 1).setDepth(DEPTH.props + 1);
          this.gates.add(img);
          this.gg = { img, x, y, state: 'sealed', meter: 0, dwell: 0, bounceAt: 0, bounces: 0, hinted: false, hintAt: 0, shakeAt: 0, flightX: x, bar: this.add.graphics().setDepth(DEPTH.fx) };
          break;
        }
        case 'ram': {
          const s = this.add.sprite(x, y, 'ram', 0).setOrigin(0.5, 1).setDepth(DEPTH.props + 1);
          this.ram = { s, hp: 10, max: 10, endX: Number(props.to ?? 0) * TILE, done: false, heat: 0, bar: this.add.graphics().setDepth(DEPTH.fx) };
          break;
        }
        case 'coin':
          this.coinsPlaced.push(new Coin(this, x, y - 8));
          break;
        case 'pot':
          this.pots.push(new Pot(this, x, y));
          break;
        case 'checkpoint':
          this.checkpoints.push(new Checkpoint(this, x, y));
          break;
        case 'ladder': {
          // a ladder: a rectangle one tile wide; its picture tiles up the column (the theme's own wood)
          this.ladders.push(new Phaser.Geom.Rectangle(x, y, w, h));
          const key = `hd2___ladder_${this.hdTheme() ?? 'tomb'}`;
          if (this.textures.exists(key)) this.add.tileSprite(x, y, w, h, key).setOrigin(0).setTileScale(1 / RENDER.scale).setDepth(DEPTH.props - 1);
          break;
        }
        case 'cutscene':
          // a trigger for a story scene: plays once when Rakan steps in (auto: at the start of the level)
          this.cutZones.push({ rect: new Phaser.Geom.Rectangle(x, y - h, w || TILE, h || TILE), id: String(props.id), auto: !!props.auto, done: false });
          break;
        case 'prop': {
          // a piece of the desert camp placed by hand (well, tent, banner, palm ...)
          const f = DESERT_PROPS[String(props.what)] ?? 0;
          if (this.textures.exists('deco_desert')) this.add.image(x, y, 'deco_desert', f).setOrigin(0.5, 1).setDepth(DEPTH.props - 2 + Number(props.layer ?? 0));
          break;
        }
        case 'cavebg':
          // the dark earth behind a cave (in front of the far backdrop, behind everything else)
          this.add.rectangle(x, y, w, h, 0x1c130e).setOrigin(0).setDepth(DEPTH.bg + 10);
          this.add.rectangle(x, y, w, h, 0x000000, 0).setOrigin(0).setDepth(DEPTH.bg + 10).setStrokeStyle(2, 0x120a06, 0.6);
          break;
        case 'npc': {
          const talk = String(props.talk ?? '');
          this.npcs.push(new Npc(this, x, y, talk, this.run !== null || save.data.story.includes(talk)));
          break;
        }
        case 'inscription':
          this.tablets.push(new Tablet(this, x, y, String(props.text ?? '')));
          break;
        case 'torch':
          torch(this, x, y);
          this.lamps.push({ x, y: y - 4, r: 84 });
          break;
        case 'spikes':
          this.spikes.push(new Phaser.Geom.Rectangle(x, y - TILE, w, TILE + 8));
          for (let sx = x; sx < x + w; sx += 32) {
            this.add.image(sx + 16, y, 'spikes', 13).setOrigin(0.5, 1).setDepth(DEPTH.props).setCrop(0, 0, Math.min(32, x + w - sx), 32);
          }
          break;
        case 'spiketrap':
          this.traps.push(new SpikeTrap(this, x, y, w, Number(props.offset ?? 0)));
          break;
        case 'stone': {
          // hangs from the ceiling: find the solid tile above
          let cy = y;
          while (cy > 0 && !(ground.getTileAtWorldXY(x, cy - 1)?.collides ?? false)) cy -= TILE;
          this.stones.push(new FallingStone(this, x, y - TILE, cy));
          break;
        }
        case 'sandpit':
          this.sands.push(new SandPit(this, x, y, w, h));
          break;
        case 'firejet':
          this.jets.push(new FireJet(this, x, y, Number(props.height ?? 3) * TILE, Number(props.period ?? 3000), Number(props.offset ?? 0)));
          break;
        case 'crumble':
          for (let cx = x; cx < x + w; cx += TILE) this.crumbles.add(new Crumble(this, cx, y));
          break;
        case 'wind':
          this.addWind(new Phaser.Geom.Rectangle(x, y, w, h), Number(props.force ?? -240), Number(props.period ?? 3600), Number(props.offset ?? 0));
          break;
        case 'lever':
          this.levers.push(new Lever(this, x, y, String(props.group ?? 'a')));
          break;
        case 'gate': {
          const g = new Gate(this, x, y, h, String(props.group ?? 'a'));
          this.gates.add(g);
          if (props.group === 'arena' || props.group === 'camp' || String(props.group).startsWith('lock')) g.open(true);
          break;
        }
        case 'shrine':
          this.shrines.push(new Shrine(this, x, y, String(props.weapon), String(props.weapon) === 'sayf' ? save.data.oathBlessed : save.hasWeapon(String(props.weapon))));
          break;
        case 'heart':
          this.hearts.push(new HeartPickup(this, x, y - 8));
          break;
        case 'memory':
          // a keepsake: only while it has not been found yet
          if (!save.data.memories.includes(String(props.memory))) this.memories.push(new Memory(this, x, y - 12, String(props.memory)));
          break;
        case 'enemy': {
          const id = String(props.enemy);
          const e = createEnemy(this, this, id, x, y, enemyDef(id));
          if (props.tag) e.tag = String(props.tag);
          this.enemies.push(e);
          if (e.isBoss) this.boss = e;
          break;
        }
        case 'star':
        case 'chest': {
          const i = this.chests.length;
          const secret = o.type === 'star' || !!props.secret;
          this.chests.push(new Chest(this, x, y, i, secret, prog?.chests.includes(i) ?? false));
          break;
        }
        case 'fakewall': {
          const tex = this.textures.get('terrain');
          if (!tex.has('fw')) tex.add('fw', 0, 48 * 16, (this.terrainRow * 3 + 1) * 16, 16, 16);
          const tiles: Phaser.GameObjects.Image[] = [];
          for (let tx = x; tx < x + w; tx += TILE) {
            for (let ty = y; ty < y + h; ty += TILE) tiles.push(this.add.image(tx, ty, 'terrain', 'fw').setOrigin(0).setDepth(DEPTH.tiles + 1));
          }
          this.fakeWalls.push({ rect: new Phaser.Geom.Rectangle(x, y, w, h), tiles });
          break;
        }
        case 'secret': {
          const index = this.secretZones.length;
          this.secretZones.push({ rect: new Phaser.Geom.Rectangle(x, y, w, h), found: false, index });
          break;
        }
        case 'arena':
          this.arenaZone = new Phaser.Geom.Rectangle(x, y, w, h);
          break;
        case 'exit':
          this.exitDoor = this.add.image(x, y, 'door').setOrigin(0.5, 1).setDepth(DEPTH.deco);
          this.exitZone = new Phaser.Geom.Rectangle(x - 8, y - 40, 16, 40);
          break;
      }
    }
    // arena rooms (spawners): clear the waves, then the way out opens
    if (this.run && this.spawners.length) {
      this.wavesToClear = Math.min(5, 2 + Math.floor(this.run.streak / 3));
      this.exitLocked = true;
      this.exitDoor?.setTint(0x553333);
    }

    this.player = new Player(this, this, spawn.x, spawn.y);
    if (save.hasWeapon('sayf')) this.player.equip('sayf'); // the forked sword (1-6) is his main weapon from then on
    // start with the best owned weapon that suits the level? keep the khopesh: the combo is the core
    this.respawnPoint = { ...spawn };
    this.lastSafe = { ...spawn };
    this.setupArm();
    const c = companion();
    if (c) this.companion = new Companion(this, this, c.def, c.level);

    const ph = this.physics;
    const plank = (a: unknown, b: unknown): boolean => {
      const t = ('index' in (a as object) ? a : b) as Phaser.Tilemaps.Tile;
      if (this.kinds[t.y * this.mapW + t.x] !== K_WOOD) return true;
      const who = (a === t ? b : a) as Phaser.GameObjects.GameObject;
      const body = who.body as Phaser.Physics.Arcade.Body;
      if (body.bottom > t.pixelY + 9) return false; // already through it
      return !(who === this.player && this.controls.down.down); // down drops through
    };
    this.plankFn = plank;
    ph.add.collider(this.player, this.ground, undefined, plank);
    ph.add.collider(this.player, this.gates);
    ph.add.collider(this.player, this.crumbles, (_p, c) => this.stepOnCrumble(c as Crumble));
    for (const e of this.enemies) {
      ph.add.collider(e, this.ground, undefined, plank);
      ph.add.collider(e, this.gates);
      ph.add.collider(e, this.crumbles);
    }
    ph.add.collider(this.looseCoins, this.ground);
    ph.add.collider(this.looseCoins, this.crumbles);
    // a deflected arrow flies home to its archer through ledges and plinths (it already found its target)
    const solidFor = (a: unknown): boolean => !(a as Arrow).reflected;
    ph.add.collider(this.arrows, this.ground, (a) => (a as Arrow).stick(), (a) => solidFor(a));
    ph.add.collider(this.arrows, this.gates, (a) => (a as Arrow).stick(), (a) => solidFor(a));
    ph.add.collider(this.javelins, this.ground, (j) => this.javelinStick(j as Javelin));
    ph.add.collider(this.javelins, this.gates, (j) => this.javelinStick(j as Javelin));
    ph.add.collider(this.javelins, this.crumbles, (j) => this.javelinStick(j as Javelin));
    ph.add.collider(this.fireballs, this.ground, (f) => this.popFireball(f as Fireball));

    const cam = this.cameras.main;
    this.camSnap = true;
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#0E101C');
    cam.fadeIn(300, 14, 16, 28);

    this.startAmbient();
    playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
    playAmbience(this.level.bg === 'valley' ? 'oasis' : this.level.bg === 'desert' ? 'desert' : 'tomb');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => playAmbience('none'));
    if (this.wavesToClear) this.time.delayedCall(2200, () => this.nextWave());

    this.scene.launch('Hud');
    const busy = new Set<number>();
    for (const o of map.getObjectLayer('objects')?.objects ?? []) {
      if (['chest', 'exit', 'checkpoint', 'inscription', 'shrine', 'lever', 'player_spawn', 'heart', 'npc', 'fakewall', 'memory'].includes(o.type)) {
        const c0 = Math.floor((o.x ?? 0) / TILE);
        const c1 = Math.floor(((o.x ?? 0) + (o.width ?? 0)) / TILE);
        for (let c = c0; c <= c1; c++) busy.add(c);
      }
    }
    this.dust = decorate(this, { ground: this.ground, theme: this.terrainRow, seed: this.level.id, busy, spikes: this.spikes, underground: this.level.bg === 'underground', wood: (x, y) => this.kinds[y * this.mapW + x] === K_WOOD, lights: this.lamps, front: this.fgImgs });
    this.setupLighting();
    this.debug = new Debug(this);
    // the HD ink art (docs/ART_STYLE.md): rigs for the characters; HD terrain, back wall and backdrop
    // where this terrain theme has been converted (the tomb so far, see docs/ART_CONVERSION_PLAN.md)
    this.lion?.reset();
    this.lion = new LionStrike(this);
    this.lionScale = 1;
    this.pushOff = { x: 0, y: 0 };
    this.events.on('lion-crumble', (x: number, y: number) => this.feel.burst('sand', x, y, 7));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setTimeScale(1));
    this.hd = new HdLevel(
      {
        scene: this,
        ground: this.ground,
        cell: (x, y) => ((this.ground.getTileAt(x, y)?.index ?? -1) > 0 ? (this.kinds[y * this.mapW + x] === K_WOOD ? 2 : 1) : 0),
        back: () => this.children.list.find((o): o is Phaser.Tilemaps.TilemapLayer => o instanceof Phaser.Tilemaps.TilemapLayer && o.layer.name === 'back'),
        pixelTerrain: () => [
          this.ground,
          ...this.bg.map((l) => l.s),
          ...this.children.list.filter(
            (o) => (o instanceof Phaser.Tilemaps.TilemapLayer && o.layer.name === 'back') || (o instanceof Phaser.GameObjects.Rectangle && o.depth === DEPTH.bg + 10),
          ),
        ],
        dark: () => this.dark,
        foreground: () => this.fgImgs,
        player: () => this.player,
        rakan: () => ({ weapon: this.player.weaponId, mode: this.player.mode, climbPhase: this.player.climbPhase, carry: this.controls.carry, tint: version(this.player.weaponId).tint }),
        enemies: () => this.enemies,
      },
      this.hdTheme(),
      this.terrainRow === 0 ? 0xffffff : this.level.tint,
    );
    this.hpBars = this.add.graphics().setDepth(DEPTH.fx + 2);
    const kb = this.input.keyboard;
    kb?.on('keydown-BACKTICK', () => this.debug.toggle());
    kb?.on('keydown-P', () => this.pauseGame(false));
    kb?.on('keydown-ESC', () => this.pauseGame(false));
    const onBlur = (): void => this.pauseGame(true);
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, onBlur);
      this.debug.destroy();
      this.scene.stop('Hud');
    });
    services.ads.gameplayStart();
    const title = this.run ? `ROOM ${this.run.streak + 1}` : `${this.level.num}  ${this.level.name}`;
    const sub = this.run ? (this.run.streak ? `${this.run.streak} cleared. One life.` : 'One life. Rooms in a row pay Ember Shards.') : this.level.intro;
    this.time.delayedCall(250, () => this.events.emit('card', title, sub));
    this.emitHud(true);
  }

  // ------------------------------------------------------------------ atmosphere

  private setupArm(): void {
    this.armGlow = this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff6e28).setAlpha(0.35).setScale(0.55).setDepth(DEPTH.player - 1);
    this.armEmbers = this.add.particles(0, 0, 'particles', {
      frame: [3, 3, 5, 4],
      lifespan: { min: 380, max: 750 },
      speedX: { min: -8, max: 8 },
      speedY: { min: -28, max: -10 },
      alpha: { start: 1, end: 0 },
      frequency: 110,
    });
    this.armEmbers.setDepth(DEPTH.player + 1);
  }

  private startAmbient(): void {
    const desert = this.level.bg === 'desert';
    this.add
      .particles(0, 0, 'particles', {
        frame: [0, 0, 1, 6],
        x: { min: 0, max: GAME_W },
        y: { min: 0, max: GAME_H },
        lifespan: { min: 3500, max: 6500 },
        speedX: { min: desert ? 20 : 8, max: desert ? 50 : 26 },
        speedY: { min: 2, max: 10 },
        alpha: { start: 0.6, end: 0 },
        frequency: desert ? 90 : 160,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.fx);
    this.add
      .particles(0, 0, 'particles', {
        frame: [3, 5, 3],
        x: { min: 0, max: GAME_W },
        y: { min: GAME_H * 0.5, max: GAME_H + 4 },
        lifespan: { min: 2500, max: 5000 },
        speedX: { min: -6, max: 10 },
        speedY: { min: -26, max: -10 },
        alpha: { start: 0.8, end: 0 },
        frequency: 500,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.fx);
  }

  private addWind(rect: Phaser.Geom.Rectangle, force: number, period: number, offset: number): void {
    const fx = this.add.particles(0, 0, 'particles', {
      frame: [0, 1, 6],
      x: { min: rect.x, max: rect.right },
      y: { min: rect.y, max: rect.bottom },
      lifespan: 900,
      speedX: { min: force * 0.9, max: force * 1.4 },
      speedY: { min: -6, max: 6 },
      alpha: { start: 0.9, end: 0 },
      frequency: 30,
      emitting: false,
    });
    fx.setDepth(DEPTH.fx);
    this.winds.push({ z: new WindZone(rect, force, period, offset), fx });
  }

  // ------------------------------------------------------------------ World / EnemyWorld API

  freeze(ms: number): void {
    const until = this.time.now + ms;
    if (until <= this.frozenUntil) return;
    this.frozenUntil = until;
    if (!this.frozen) {
      this.frozen = true;
      this.physics.world.pause();
      this.anims.pauseAll();
    }
  }

  /** The screen changed shape: the camera and the backdrop take the new width (no restart). */
  onGameWidth(): void {
    this.cameras.main.setSize(GAME_W * RENDER.scale, GAME_H * RENDER.scale);
    for (const l of this.bg) l.s.setSize(GAME_W, GAME_H);
    this.dark?.setSize(GAME_W, GAME_H);
  }

  private hd!: HdLevel;
  /** Lion's Strike: slow motion, push-in, the cut (src/core/LionStrike.ts) */
  private lion!: LionStrike;
  private lionScale = 1;
  private pushOff = { x: 0, y: 0 };
  /** dark foreground silhouettes (underground levels) */
  private fgImgs: Phaser.GameObjects.Image[] = [];
  private terrainRow = 0;

  /** The HD terrain theme of this level (docs/ART_CONVERSION_PLAN.md lists the ones still to do). */
  private hdTheme(): 'tomb' | 'desert' | 'valley' | 'valley_in' | null {
    const under = this.level.bg === 'underground';
    if (this.terrainRow === 0 && under) return 'tomb';
    if (this.terrainRow === 1 && this.level.bg === 'desert') return 'desert';
    if (this.terrainRow === 3) return under ? 'valley_in' : 'valley';
    return null;
  }
  /** Material kind per cell (0 masonry, 1 rock, 2 pillar, 3 one-way wood). */
  private kinds = new Uint8Array(0);
  private fake = new Set<number>();
  private mapW = 0;
  private mapH = 0;
  private lamps: { x: number; y: number; r: number }[] = [];
  private dark?: Phaser.GameObjects.RenderTexture;
  private lightImg?: Phaser.GameObjects.Image;
  private camFocusY = 0;
  private camPeek = 0;
  private camGroundT = 0;
  private camHold = 0;
  private camSnap = true;

  /** Opens a conversation (HudScene draws it and calls endTalk when the last line is read). */
  private startTalk(n: Npc): void {
    this.beginTalk(n.talk, n);
  }

  private beginTalk(id: string, n?: Npc): void {
    const lines = (STORY.talks as unknown as Record<string, TalkLine[]>)[id];
    if (!lines) {
      n?.markSeen();
      return;
    }
    this.talking = true;
    this.controls.reset();
    this.controls.locked = true;
    this.player.arcade.setVelocityX(0);
    this.events.emit('talk', lines, id);
  }

  endTalk(id: string): void {
    this.talking = false;
    this.controls.locked = false;
    this.controls.reset();
    for (const n of this.npcs) if (n.talk === id) n.markSeen();
    if (id === 'valley10_end') this.time.delayedCall(500, () => this.complete());
    if (!save.data.story.includes(id)) {
      save.data.story.push(id);
      save.save();
    }
  }
  private dust?: Phaser.GameObjects.Particles.ParticleEmitter;

  /**
   * Terrain look: every solid tile (except breakable cracked stone) becomes a tile from
   * tilesets/terrain.png picked by which sides touch air (lit edges, crust on top, shaded
   * undersides), with a darker tint the deeper it sits inside the rock. Collision is untouched.
   */
  private autotile(x0: number, y0: number, x1: number, y1: number): void {
    const L = this.ground;
    const W = L.layer.width;
    const H = L.layer.height;
    const kinds = this.kinds;
    // wooden planks and air do not count as rock; false walls look like rock
    const solid = (x: number, y: number): boolean => {
      if (x < 0 || x >= W || y < 0 || y >= H) return true;
      if (this.fake.has(y * W + x)) return true;
      const t = L.getTileAt(x, y);
      return !!t && t.index > 0 && kinds[y * W + x] !== K_WOOD;
    };
    const pillar = (x: number, y: number): boolean => x >= 0 && x < W && y >= 0 && y < H && kinds[y * W + x] === K_PILLAR && (L.getTileAt(x, y)?.index ?? 0) > 0;
    const base = (kind: number): number => TERRAIN_GID + (this.terrainRow * 3 + kind) * TERRAIN_COLS;
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
        const t = L.getTileAt(x, y);
        if (!t || t.index <= 0 || t.index === CRACKED) continue;
        const kind = kinds[y * W + x]!;
        t.tint = 0xffffff;
        if (kind === K_WOOD) {
          t.index = TERRAIN_GID + EXTRA_ROW * TERRAIN_COLS;
          continue;
        }
        const v = ((x * 7 + y * 13) ^ (x >> 2)) & 3;
        if (kind === K_PILLAR) {
          const st = !pillar(x, y - 1) ? 0 : !pillar(x, y + 1) ? 2 : 1;
          const half = pillar(x - 1, y) && !pillar(x + 1, y) ? 1 : pillar(x + 1, y) && !pillar(x - 1, y) ? 0 : 2;
          t.index = base(2) + (v === 0 ? 12 : 0) + st * 3 + half;
          continue;
        }
        // depth: distance (in tiles) to the nearest air, up to 5: deeper rock is darker (baked into the tiles)
        let d = 5;
        for (let r = 1; r < 5 && d === 5; r++) {
          for (let dy = -r; dy <= r && d === 5; dy++) for (let dx = -r; dx <= r; dx++) if (!solid(x + dx, y + dy)) { d = r; break; }
        }
        const mask = (solid(x, y - 1) ? 0 : 1) | (solid(x + 1, y) ? 0 : 2) | (solid(x, y + 1) ? 0 : 4) | (solid(x - 1, y) ? 0 : 8);
        const col = mask === 0 && d >= 3 ? 48 + (d - 3) * 2 + (v & 1) : mask * 3 + (v % 3);
        t.index = base(kind === K_ROCK ? 1 : 0) + col;
      }
    }
  }

  private ladders: Phaser.Geom.Rectangle[] = [];
  private ladderNear = false;

  /** The ladder whose column is within 7 px of x and that spans y (null if none). */
  ladderAt(x: number, y: number): Phaser.Geom.Rectangle | null {
    for (const l of this.ladders) if (Math.abs(x - l.centerX) <= 7 && y >= l.y && y <= l.bottom) return l;
    return null;
  }

  isSolidAt(x: number, y: number): boolean {
    const t = this.ground.getTileAtWorldXY(x, y);
    if (t && t.collides) return true;
    for (const c of this.crumbles.getChildren() as Crumble[]) {
      if (!c.gone && x >= c.x && x < c.x + TILE && y >= c.y && y < c.y + TILE) return true;
    }
    return false;
  }

  /** Real cover: solid stone that stops sight (one-way planks and false walls do not). */
  blocksSight(x: number, y: number): boolean {
    const t = this.ground.getTileAtWorldXY(x, y);
    if (!t || !t.collides) return false;
    return this.kinds[t.y * this.mapW + t.x] !== K_WOOD && !this.fake.has(t.y * this.mapW + t.x);
  }

  toast(text: string): void {
    this.events.emit('toast', text);
  }

  private lastHealth = -1;

  onPlayerChanged(): void {
    const h = this.player?.health ?? 0;
    if (this.lastHealth >= 0 && h < this.lastHealth) this.damageTaken += this.lastHealth - h;
    this.lastHealth = h;
    this.emitHud();
  }

  spawnArrow(x: number, y: number, tx: number, ty: number, speed: number, damage: number, tint?: string, heavy?: boolean): void {
    const dir = tx >= x ? 1 : -1;
    const maxA = Phaser.Math.DegToRad(35);
    const ang = Phaser.Math.Clamp(Math.atan2(ty - y, Math.abs(tx - x)), -maxA, maxA);
    const vx = Math.cos(ang) * speed * dir;
    const vy = Math.sin(ang) * speed;
    const a = new Arrow(this, x, y, vx, vy, damage);
    if (tint) a.setTint(parseInt(tint.slice(1), 16)).setScale(0.8);
    if (heavy) a.setScale(1.6, 1.3); // a crossbow bolt: heavy and plain to see
    this.arrows.add(a);
    const b = a.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false);
    b.setVelocity(vx, vy);
  }

  spawnFireball(x: number, y: number, vx: number, vy: number, damage: number, grounded: boolean): void {
    const f = new Fireball(this, x, y, vx, vy, damage, grounded);
    this.fireballs.add(f);
    const b = f.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false);
    b.setVelocity(vx, vy);
    this.time.delayedCall(3500, () => f.active && f.destroy());
  }


  // ------------------------------------------------------------------ World 2 set pieces (stage 2)

  /** One-way plank rule shared by every enemy collider (set in create). */
  private plankFn?: (a: unknown, b: unknown) => boolean;

  /** A foe can stand here: floor under its feet, no solid in its body, and no spikes. */
  private validSpawnX(x: number, feetY: number): boolean {
    if (!this.isSolidAt(x, feetY + 4)) return false; // floor (pits and ledges fail)
    if (this.isSolidAt(x, feetY - 8) || this.isSolidAt(x, feetY - 26)) return false; // wall or low ceiling
    if (this.isSolidAt(x - 10, feetY - 12) || this.isSolidAt(x + 10, feetY - 12)) return false; // inside a wall's edge
    return !this.spikes.some((s) => x > s.x - 12 && x < s.right + 12 && feetY > s.y - 8 && feetY < s.bottom + 8);
  }

  spawnEnemy(id: string, x: number, feetY: number, sight?: number): Enemy {
    const def = sight ? { ...enemyDef(id), sight } : enemyDef(id);
    // reinforcements never appear on top of Rakan, inside a wall, over a pit or on spikes: the nearest safe spot
    // on either side is used, and the designer's own position when none is
    const ok = (sx: number): boolean => this.validSpawnX(sx, feetY);
    x = findSpawnX(x, this.player ? this.player.x : null, ok);
    const e = createEnemy(this, this, id, x, feetY, def);
    const ph = this.physics;
    ph.add.collider(e, this.ground, undefined, this.plankFn);
    ph.add.collider(e, this.gates);
    ph.add.collider(e, this.crumbles);
    this.enemies.push(e);
    return e;
  }

  /** Slow wading in shallow water (the cisterns) and a gentle shimmer. */
  private addWater(x: number, y: number, w: number, h: number): void {
    // inked water (docs/ART_STYLE.md): a translucent body that darkens with depth, a wavy ink surface line
    // with a pale highlight under it, and a soft mist on top
    const d = DEPTH.player + 1;
    const body = this.add.graphics().setDepth(d);
    body.fillStyle(0x2f7fb8, 0.3).fillRect(x, y + 2, w, h - 2);
    body.fillStyle(0x1c5a94, 0.22).fillRect(x, y + h * 0.5, w, h * 0.5);
    const surface = this.add.graphics().setDepth(d);
    const wave = (yy: number): Phaser.Math.Vector2[] => {
      const pts: Phaser.Math.Vector2[] = [];
      for (let px = 0; px <= w; px += 4) pts.push(new Phaser.Math.Vector2(x + px, yy + Math.sin((x + px) * 0.35) * 0.9));
      return pts;
    };
    surface.lineStyle(3.2, 0x120e14, 0.9).strokePoints(wave(y + 1), false);
    surface.lineStyle(1.6, 0xa8e4ff, 0.95).strokePoints(wave(y + 1), false);
    const mist = this.add.rectangle(x, y - 3, w, 5, 0xe4f4ff, 0.22).setOrigin(0).setDepth(d);
    this.tweens.add({ targets: [surface, mist], alpha: { from: 0.7, to: 1 }, duration: 700 + (x % 5) * 90, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.waters.push(new Phaser.Geom.Rectangle(x, y, w, h));
  }

  // --- the camp defence (2-2): waves of raiders go for the tents first, then for Rakan

  raidTarget(x: number): { x: number } | null {
    if (this.camp?.state !== 'fight') return null;
    let best: { x: number } | null = null;
    for (const t of this.tents) if (t.hp > 0 && (!best || Math.abs(t.x - x) < Math.abs(best.x - x))) best = { x: t.x };
    return best;
  }

  hitTent(x: number, _damage: number): void {
    const t = this.tents.filter((q) => q.hp > 0).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (!t || Math.abs(t.x - x) > 48) return;
    t.hp--;
    this.feel.burst('embers', t.x, t.sprite.y - 24, 8);
    this.tweens.add({ targets: t.sprite, scaleY: { from: 0.94, to: 1 }, duration: 120 });
    if (t.hp <= 0) {
      t.sprite.setTint(0x2a1a18).setAlpha(0.7);
      this.feel.burst('ash', t.x, t.sprite.y - 20, 12);
      this.toast(t.light ? 'The light flickers!' : 'A tent burns!');
      sfx('wallBreak');
    } else if (t.hp <= 3) t.sprite.setTint(0xff9e70);
  }

  private nextCampWave(): void {
    const c = this.camp;
    if (!c) return;
    c.wave++;
    c.nextAt = 0;
    const R = 'pact_raider';
    const H = 'ember_hound';
    const S = 'spear_guard';
    const J = 'desert_jackal';
    const rosters: string[][] = this.worldNum() === 1 ? [[R, R, R], [R, S, R, J], [R, S, S, R, J], [S, R, S, R, J, R], [S, S, R, J, R, J, R]] : [[R, R, R], [R, R, H, H], [R, S, H, H, R], [S, R, R, H, H, R], [S, S, R, H, H, H, R]];
    const roster = rosters[Math.min(c.wave - 1, rosters.length - 1)]!;
    this.events.emit('card', `WAVE ${c.wave}/${c.waves}`, `${roster.length} ${this.worldNum() === 1 ? 'soldiers' : 'raiders'} come out of the dark`);
    sfx('waveClear');
    const sp = this.raidSpawns;
    if (!sp.length) return;
    c.pending += roster.length;
    // the last wave has come out: a story scene (the sandstorm of 1-9) takes it away
    if (c.wave === c.waves && c.cutMid) this.time.delayedCall(700 + roster.length * 650 + 1800, () => this.playCutscene(c.cutMid!, () => {}));
    roster.forEach((id, i) =>
      this.time.delayedCall(700 + i * 650, () => {
        c.pending--;
        if (this.camp?.state !== 'fight' || this.state === 'done') return;
        const at = sp[i % sp.length]!;
        const e = this.spawnEnemy(id, at.x, at.y, 2000);
        e.raid = true;
        this.feel.burst('embers', at.x, at.y - 10, 8);
      }),
    );
  }

  private updateCamp(): void {
    const c = this.camp;
    if (!c || this.state !== 'play') return;
    const p = this.player;
    if (c.state === 'idle') {
      if (!p.dead && c.zone.contains(p.x, p.y - 8)) {
        c.state = 'fight';
        c.wave = 0;
        for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'camp') g.close();
        this.toast(this.tents.some((t) => t.light) ? 'HOLD THE LIGHT' : 'DEFEND THE CAMP');
        playMusic('fortress');
        this.nextCampWave();
      }
      return;
    }
    if (c.state !== 'fight') return;
    if (c.pending > 0 || this.enemies.some((e) => e.raid && e.alive)) return;
    if (c.wave >= c.waves) {
      c.state = 'won';
      const alive = this.tents.filter((t) => t.hp > 0).length;
      const bonus = 12 * alive + 10;
      this.gold += bonus;
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'camp') g.open();
      sfx('waveClear');
      this.time.delayedCall(250, () => sfx('gold'));
      this.toast(this.tents.some((t) => t.light) ? `THE LIGHT HOLDS   +${bonus} gold` : `THE CAMP HOLDS  ${alive}/${this.tents.length} tents   +${bonus} gold`);
      if (c.cut) this.time.delayedCall(1600, () => this.playCutscene(c.cut!, () => {}));
      playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
      this.emitHud(true);
      return;
    }
    if (c.nextAt === 0) c.nextAt = this.now + 1800;
    else if (this.now >= c.nextAt) this.nextCampWave();
  }

  /** A fresh attempt after a respawn: the camp, the ram and any boss fight start again. */
  private onRespawnWorld2(): void {
    const c = this.camp;
    if (c && c.state === 'fight') {
      for (const e of this.enemies) {
        if (!e.raid) continue;
        e.ai = 'dead';
        e.setActive(false).setVisible(false);
        e.arcade.enable = false;
      }
      this.enemies = this.enemies.filter((e) => !e.raid);
      for (const t of this.tents) {
        t.hp = t.max;
        t.sprite.clearTint().setAlpha(1);
      }
      c.state = 'idle';
      c.wave = 0;
      c.pending = 0;
      c.nextAt = 0;
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'camp') g.open(true);
      playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
    }
    if (this.ram && !this.ram.done) {
      this.ram.hp = this.ram.max;
      this.ram.heat = 0;
    }
    for (const l of this.locks) {
      if (l.state !== 'locked') continue;
      l.state = 'idle';
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === l.group) g.open(true);
      playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
    }

  }

  // --- the battering ram (2-7)

  private updateRam(dt: number): void {
    const r = this.ram;
    if (!r || r.done || this.state !== 'play') return;
    const p = this.player;
    const x = r.s.x;
    let blocked = false;
    let heat = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const k = e.def.kind;
      const dx = e.x - x;
      if (k === 'pourer' && Math.abs(dx) < 150) heat += 0.3;
      else if (k === 'wallarcher' && Math.abs(dx) < 210) heat += 0.12;
      else if (k !== 'pourer' && k !== 'wallarcher' && dx > -10 && dx < 110 && Math.abs(e.y - r.s.y) < 44) blocked = true;
    }
    r.heat += heat * dt;
    if (r.heat >= 1) {
      r.heat = 0;
      r.hp--;
      this.feel.burst('embers', x + 20, r.s.y - 30, 10);
      this.feel.shake(T.shakeLight, 120);
      sfx('wallBreak');
      if (r.hp === 3) this.toast('The ram is burning! Silence the walls!');
      if (r.hp <= 0) {
        this.toast('The ram is lost.');
        this.onPlayerDeath();
        return;
      }
    }
    const near = Math.abs(p.x - x) < 130 && !p.dead;
    const go = near && !blocked;
    if (go) {
      r.s.x += 30 * dt;
      r.s.setFrame(Math.floor(this.now / 170) % 2);
    }
    if (heat > 0) r.s.setTint(0xff9e70);
    else r.s.clearTint();
    // health bar over the ram
    r.bar.clear();
    this.inkBar(r.bar, r.s.x - 22, r.s.y - 50, 44, 5, r.hp / r.max, r.hp <= 3 ? 0xff6e28 : 0xffc060);
    if (r.s.x >= r.endX) {
      r.done = true;
      r.bar.clear();
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'ram') g.open();
      this.feel.shake(T.shakeHeavy, 500);
      this.feel.burst('sand', r.s.x + 40, r.s.y - 20, 30);
      this.feel.burst('embers', r.s.x + 40, r.s.y - 24, 20);
      sfx('wallBreak');
      this.toast('THE GATE BREAKS');
    }
  }

  /** Wading: shallow water slows Rakan a little. */
  private updateWater(): void {
    if (!this.waters.length) return;
    const p = this.player;
    if (!p.grounded || p.dead) return;
    if (this.waters.some((w) => w.contains(p.x, p.y - 4))) p.arcade.setVelocityX(p.arcade.velocity.x * 0.94);
  }

  // ------------------------------------------------------------------ World 2 finale (stages 3 and 4)

  // --- Sayf al-Ahd: Forked Strike

  forkedStrike(x: number, y: number, facing: 1 | -1, damage: number, hitSet: Set<unknown>): void {
    const a: AttackDef = { ...WEAPONS.khopesh!.combo[1]!, damage, knockback: 140, launch: 30, impact: 'heavy', guardBreak: true, effect: effectOf('sayf') };
    const L = 74;
    const upper = new Phaser.Geom.Rectangle(facing > 0 ? x + 2 : x - 2 - L, y - 32, L, 20);
    const lower = new Phaser.Geom.Rectangle(facing > 0 ? x + 2 : x - 2 - (L - 18), y - 9, L - 18, 22);
    const both = Phaser.Geom.Rectangle.Union(upper, lower, new Phaser.Geom.Rectangle());
    // arrows caught by the fork split in two: both halves fly home
    for (const s of [...this.arrows.getChildren()] as Arrow[]) {
      if (!s.active || s.reflected || s.stuck || hitSet.has(s)) continue;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(both, s.getBounds())) continue;
      const twin = new Arrow(this, s.x, s.y, s.vx, s.vy, s.damage);
      this.arrows.add(twin);
      (twin.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setVelocity(s.vx, s.vy);
      hitSet.add(twin);
      this.deflect(twin, facing);
      const tb = twin.body as Phaser.Physics.Arcade.Body;
      const v = tb.velocity.clone().rotate(facing * -0.42);
      tb.setVelocity(v.x, v.y);
      twin.setRotation(Math.atan2(v.y, v.x));
    }
    this.feel.fx('slash1', x + facing * 10, y - 4, facing);
    this.feel.fx('slashair', x + facing * 10, y + 8, facing);
    this.feel.burst('embers', x + facing * 30, y - 8, 10);
    sfx('swingHeavy');
    this.playerAttack(upper, a, facing, hitSet);
    this.playerAttack(lower, a, facing, hitSet);
  }

  // --- trial halls (2-8): the gates close until every foe of the hall has fallen

  private updateLocks(): void {
    if (!this.locks.length || this.state !== 'play') return;
    const p = this.player;
    for (const l of this.locks) {
      if (l.state === 'idle') {
        if (p.dead || !l.zone.contains(p.x, p.y - 8)) continue;
        l.foes = this.enemies.filter((e) => e.alive && l.zone.contains(e.home.x, e.home.y - 8));
        if (!l.foes.length) {
          l.state = 'done';
          continue;
        }
        l.state = 'locked';
        for (const g of this.gates.getChildren() as Gate[]) if (g.group === l.group) g.close();
        this.toast('THE TRIAL BEGINS');
        playMusic('fortress');
      } else if (l.state === 'locked' && l.foes.every((e) => !e.alive)) {
        l.state = 'done';
        for (const g of this.gates.getChildren() as Gate[]) if (g.group === l.group) g.open();
        sfx('waveClear');
        this.toast('TRIAL PASSED');
        playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
      }
    }
  }

  // --- the Great Gate (2-9)

  private gateBounce(rect: Phaser.Geom.Rectangle): void {
    const g = this.gg;
    if (!g || g.state !== 'sealed') return;
    const r = g.img.getBounds();
    if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, r) || this.now - g.bounceAt < 350) return;
    g.bounceAt = this.now;
    g.bounces++;
    const px = Phaser.Math.Clamp(this.player.x, r.x, r.right);
    this.feel.fx('spark', px, this.player.y - 18, this.player.facing === 1 ? -1 : 1);
    this.feel.burst('embers', px, this.player.y - 18, 8);
    this.feel.shake(T.shakeLight, 120);
    sfx('block');
    if (g.bounces % 3 === 1) this.toast('It does not even scratch. The pact holds it shut.');
  }

  private updateGreatGate(dt: number): void {
    const g = this.gg;
    if (!g || this.state !== 'play') return;
    const p = this.player;
    const inp = this.controls;
    if (g.state === 'sealed') {
      const near = !p.dead && p.grounded && p.x > g.x - 90 && p.x < g.x - 22 && Math.abs(p.y - g.y) < 34;
      if (near && !this.talking && !this.cutDirector) {
        g.state = 'cutscene';
        this.playCutscene('gate_pull', () => (g.state = 'carried'));
      }
      return;
    }
    if (g.state === 'carried') {
      g.img.setPosition(p.x + p.facing * 13, p.y - 22).setFlipX(p.facing < 0);
      if (inp.presses > 0) {
        inp.presses = 0;
        if (this.throwZone && this.throwZone.contains(p.x, p.y - 4)) this.throwGate();
        else if (this.now - g.hintAt > 1800) {
          g.hintAt = this.now;
          this.toast('Not yet. Carry it to the barricade, then throw.');
        }
      }
      return;
    }
    if (g.state === 'thrown') this.updateThrown(dt);
  }

  /** The gate comes off its hinges (the effects play in the cutscene; this is the change to the game). */
  private tearGate(): void {
    const g = this.gg!;
    g.state = 'carried';
    g.bar.clear();
    this.gates.remove(g.img);
    const body = g.img.body as Phaser.Physics.Arcade.StaticBody | null;
    if (body) body.enable = false;
    g.img.setOrigin(0.5, 0.5).setScale(0.55).setDepth(DEPTH.player + 1);
    this.controls.carry = 'carry';
    this.controls.presses = 0;
    services.platform.happytime();
    this.events.emit('card', 'The Great Gate', 'Slower while carrying. It blocks arrows and oil from the front.');
  }

  // ------------------------------------------------------------------ cutscenes inside the level

  private cutDirector: Director | null = null;
  /** the camera while a cutscene runs (null = the follow camera) */
  private cutCam: Cam | null = null;
  private cutSlow = 1;

  /**
   * Plays one of src/data/cutscenes.json in the level: the hero and the props are the real ones. Seen
   * ones are not shown again (only their changes to the game happen). Skippable.
   */
  playCutscene(id: string, onDone: () => void): void {
    const def = CUTSCENES[id];
    if (!def) {
      onDone();
      return;
    }
    if (save.data.cutscenes.includes(id)) {
      for (const st of def.steps) if (st.essential && st.do === 'call') this.cutCall(String(st.name));
      onDone();
      return;
    }
    const p = this.player;
    this.controls.reset();
    this.controls.locked = true;
    p.arcade.setVelocityX(0);
    const god = p.godMode;
    p.godMode = true;
    services.ads.gameplayStop();
    this.scene.setVisible(false, 'Hud');
    this.scene.launch('CutsceneUI');
    const ui = this.scene.get('CutsceneUI') as CutsceneUI;
    const bridge: LevelBridge = {
      scene: this,
      named: (n) => (n === 'rakan' ? this.playerActor : n === 'gate' && this.gg ? this.gateActor() : n === 'champion' && this.boss ? this.enemyActor(this.boss) : this.enemies.find((e) => e.tag === n && e.alive) ? this.enemyActor(this.enemies.find((e) => e.tag === n)!, n) : undefined),
      setCam: (c) => (this.cutCam = c),
      currentCam: () => {
        const cam = this.cameras.main;
        const z = cam.zoom / RENDER.scale;
        return { x: cam.scrollX + GAME_W / (2 * z), y: cam.scrollY + GAME_H / (2 * z), zoom: z };
      },
      setSlow: (f) => (this.cutSlow = f),
      burst: (k, x, y, n) => this.feel.burst(k, x, y, n),
      shake: (a, ms) => this.feel.shake(a / 1000 / (1.3 * Math.max(1, this.cutCam?.zoom ?? 1)), ms), // camera shake grows with the zoom: keep it from baring the screen edge
      flash: (ms, r, g, b) => this.cameras.main.flash(ms, r, g, b),
      call: (n) => this.cutCall(n),
    };
    const begin = (): void => {
      this.cutDirector = new Director(new LevelHost(bridge, ui), def, () => {
        this.cutDirector = null;
        this.cutCam = null;
        this.cutSlow = 1;
        p.scriptAxis = null;
        p.godMode = god;
        this.controls.locked = false;
        this.controls.reset();
        this.scene.setVisible(true, 'Hud');
        this.scene.stop('CutsceneUI');
        save.data.cutscenes.push(id);
        save.save();
        services.ads.gameplayStart();
        onDone();
      });
    };
    if (ui.ready) begin();
    else ui.events.once('ready', begin);
  }

  private cutZones: { rect: Phaser.Geom.Rectangle; id: string; auto: boolean; done: boolean }[] = [];
  private enemyActors = new Map<Enemy, EnemyActor>();
  private enemyActor(e: Enemy, id = 'champion'): EnemyActor {
    let a = this.enemyActors.get(e);
    if (!a) this.enemyActors.set(e, (a = new EnemyActor(id, e)));
    return a;
  }

  /** 1-5: soldiers come out of the dunes BEHIND Rakan (at the 'ambush' points left of him). */
  private ambush(): void {
    const px = this.player.x;
    const behind = this.ambushPts.filter((q) => q.x < px - 120).sort((a, b) => b.x - a.x).slice(0, 4);
    const kinds = ['pact_raider', 'spear_guard', 'pact_raider', 'desert_jackal'];
    if (!behind.length) return;
    this.toast('THEY ARE BEHIND YOU!');
    sfx('alert');
    behind.forEach((q, i) =>
      this.time.delayedCall(500 + i * 600, () => {
        if (this.state === 'done') return;
        this.spawnEnemy(kinds[i % kinds.length]!, q.x, q.y, 2400);
        this.feel.burst('sand', q.x, q.y - 8, 10);
      }),
    );
  }

  /** 1-9: the sandstorm scatters the attackers: every foe still standing crumbles to sand. */
  private scatter(): void {
    for (const e of this.enemies) {
      if (!e.alive || e.isBoss) continue;
      e.cutDown = true;
      e.takeHit(999, this.player.x, 0, 0);
    }
  }

  /** 1-10: the shield is sold (his strength no longer needs it): a wider, longer parry for the rest of the game. */
  private sellShield(): void {
    if (save.data.shieldSold) return;
    save.data.shieldSold = true;
    this.gold += 150;
    save.save();
    this.events.emit('card', 'The shield is sold', 'Your parry is stronger now: a wider window and a longer stun.  +150 gold');
    this.emitHud(true);
  }

  /** 1-6: the Arabian sword broke; the forked sword becomes his main weapon. */
  private giveForked(): void {
    if (!save.hasWeapon('sayf')) {
      save.data.weapons.push('sayf');
      save.save();
    }
    save.data.khopeshBroken = true; // the Arabian sword is gone for good
    save.save();
    this.player.equip('sayf');
    this.events.emit('card', 'The Forked Sword', 'Twin arcs. Special: Forked Strike {special}. Switch weapons: Q'.replace('{special}', keyHints('{special}')));
  }

  /** Story scenes placed in the level (object 'cutscene'): start when Rakan steps into the zone. */
  private updateCutZones(): void {
    if (!this.cutZones.length || this.cutDirector || this.talking || this.player.dead) return;
    const p = this.player.arcade;
    const pr = new Phaser.Geom.Rectangle(p.x, p.y, p.width, p.height);
    for (const z of this.cutZones) {
      if (z.done || !(z.auto ? this.now > 3300 && this.player.grounded : Phaser.Geom.Intersects.RectangleToRectangle(pr, z.rect))) continue;
      z.done = true;
      this.playCutscene(z.id, () => {});
      return;
    }
  }

  private playerActorObj?: PlayerActor;
  private get playerActor(): PlayerActor {
    return (this.playerActorObj ??= new PlayerActor(this.player, this.controls));
  }
  private gateActorObj?: SpriteActor;
  private gateActor(): SpriteActor {
    return (this.gateActorObj ??= new SpriteActor(this, 'gate', { kind: 'sprite' }, this.gg!.img));
  }

  /** The game-changing hooks a cutscene script can call. */
  private cutCall(name: string): void {
    if (name === 'gateTear' && this.gg && this.gg.state !== 'carried') this.tearGate();
    else if (name === 'duelStart') (this.boss as DuelChampion | Champion | null)?.begin?.();
    else if (name === 'postAbandoned') {
      // the archers have left their post: they are gone
      for (const e of this.enemies) {
        if (!e.tag.startsWith('post') || !e.alive) continue;
        e.ai = 'dead';
        e.scripted = false;
        e.setActive(false).setVisible(false);
        e.arcade.enable = false;
      }
      this.enemies = this.enemies.filter((e) => e.active);
    } else if (name === 'ambush') this.ambush();
    else if (name === 'giveForked') this.giveForked();
    else if (name === 'scatter') this.scatter();
    else if (name === 'sellShield') this.sellShield();
  }

  private throwGate(): void {
    const g = this.gg!;
    const p = this.player;
    if (!this.bridgeSpan) return;
    g.state = 'thrown';
    this.controls.carry = 'none';
    g.flightX = g.img.x;
    sfx('throw');
    this.feel.shake(T.shakeLight * 2, 160);
    p.arcade.setVelocityX(-70);
    this.toast('');
  }

  private updateThrown(dt: number): void {
    const g = this.gg!;
    const span = this.bridgeSpan!;
    const landX = span.centerX;
    g.flightX = Math.min(landX, g.flightX + 330 * dt);
    g.img.setX(g.flightX).setAngle(g.img.angle + 420 * dt);
    const rect = new Phaser.Geom.Rectangle(g.flightX - 18, g.img.y - 34, 36, 70);
    for (const e of this.enemies) {
      if (!e.alive || e.isBoss) continue;
      const b = e.arcade;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
      e.takeHit(99, g.flightX - 20, 0, 0, true);
      this.feel.burst('ash', e.x, e.y - 12, 10);
      this.feel.burst('sand', e.x, e.y - 6, 8);
      this.feel.shake(T.shakeLight * 2, 100);
    }
    this.breakWalls(rect, false);
    this.feel.burst('dust', g.flightX, g.img.y + 26, 1);
    if (g.flightX >= landX) this.landGate();
  }

  private landGate(): void {
    const g = this.gg!;
    const span = this.bridgeSpan!;
    g.state = 'bridge';
    const len = span.width + 20;
    g.img.setAngle(90).setScale(16 / 64, len / 112).setPosition(span.centerX, span.y + 8).setDepth(DEPTH.props);
    const plat = this.add.rectangle(span.centerX, span.y + 5, len, 10, 0x000000, 0);
    this.gates.add(plat);
    this.feel.shake(T.shakeHeavy, 500);
    this.feel.burst('sand', span.centerX, span.y, 30);
    this.feel.burst('embers', span.centerX, span.y - 6, 18);
    sfx('wallBreak');
    this.toast('THE GATE SPANS THE TRENCH. Cross into the citadel.');
  }

  shieldBlocks(e: Enemy): boolean {
    if (this.controls.carry !== 'carry') return false;
    const p = this.player;
    if ((e.x - p.x) * p.facing <= 0 || Math.abs(e.x - p.x) > 110) return false;
    this.gateSpark();
    return true;
  }

  private gateBlocks(bounds: Phaser.Geom.Rectangle, dir: number): boolean {
    if (this.controls.carry !== 'carry') return false;
    const p = this.player;
    if (dir * p.facing >= 0) return false;
    const r = new Phaser.Geom.Rectangle(p.facing > 0 ? p.x + 2 : p.x - 22, p.y - 50, 20, 54);
    if (!Phaser.Geom.Intersects.RectangleToRectangle(r, bounds)) return false;
    this.gateSpark();
    return true;
  }

  private gateSpark(): void {
    if (this.now - this.lastGateSpark < 110) return;
    this.lastGateSpark = this.now;
    const p = this.player;
    this.feel.fx('spark', p.x + p.facing * 16, p.y - 20, p.facing === 1 ? -1 : 1);
    sfx('block');
  }

  beginBossTalk(id: string): void {
    this.beginTalk(id);
  }

  isTalking(): boolean {
    return this.talking;
  }

  /** A Siege Brute's charge hits cracked stone: it all collapses. */
  smash(x: number, y: number): void {
    this.breakWalls(new Phaser.Geom.Rectangle(x - 8, y - 12, 16, 24), false);
  }

  markDanger(x: number, y: number, ms: number): void {
    const m = this.add.image(x, y - 2, 'glow').setTint(0xbe281e).setBlendMode(Phaser.BlendModes.ADD).setScale(0.7, 0.25).setDepth(DEPTH.fx);
    this.tweens.add({ targets: m, alpha: { from: 0.3, to: 0.9 }, duration: 110, yoyo: true, repeat: Math.floor(ms / 220), onComplete: () => m.destroy() });
  }

  throwJavelin(x: number, y: number, facing: 1 | -1, a: AttackDef): void {
    const j = new Javelin(this, x, y, facing, a.damage, this.now);
    this.javelins.add(j);
    const b = j.body as Phaser.Physics.Arcade.Body;
    b.setGravityY(-880);
    b.setVelocity(facing * 340, -20);
    j.effect = a.effect ?? 'none';
    if (j.effect !== 'none') j.setTint(version('javelins').tint);
    if (j.effect === 'storm') {
      // a straight line that pierces everything
      b.setGravityY(-T.gravity);
      b.setVelocity(facing * 400, 0);
      j.pierce = 99;
    }
  }

  /** Javelin hits a wall / floor. Ember Javelins explode and reform in the quiver. */
  private javelinStick(j: Javelin): void {
    this.gateBounce(j.getBounds());
    if (j.special) {
      j.stick();
      return;
    }
    if (j.effect === 'blast' && !j.stuck) {
      this.explode(j.x + j.dir * 4, j.y);
      this.player.addAmmo(1);
      j.destroy();
      return;
    }
    j.stick();
  }

  private explode(x: number, y: number): void {
    const r = 30;
    this.feel.fx('spark', x, y + 8, 1);
    this.feel.burst('embers', x, y, 18);
    this.feel.burst('dust', x, y, 6);
    this.feel.shake(T.shakeLight * 1.6, 140);
    const g = this.add.image(x, y, 'glow').setTint(0xff6e28).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.glow).setScale(0.4);
    this.tweens.add({ targets: g, scale: 1.2, alpha: 0, duration: 260, onComplete: () => g.destroy() });
    sfx('boom');
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const b = e.arcade;
      if (Phaser.Math.Distance.Between(x, y, b.center.x, b.center.y) > r + b.width / 2) continue;
      const hp = e.hp;
      e.takeHit(2, x, 120, 120, true);
      if (e.hp < hp) this.addAsh(T.ashPerHit);
    }
    for (const p of this.pots) if (!p.broken && Phaser.Math.Distance.Between(x, y, p.x, p.y) < r) this.breakPot(p);
    for (const l of this.levers) if (!l.pulled && Phaser.Math.Distance.Between(x, y, l.x, l.y - 8) < r) this.pullLever(l);
  }

  /** Quake Maul: a shockwave rolls along the floor both ways. */
  shockwave(x: number, y: number, facing: 1 | -1): void {
    const reach = 80;
    for (let i = 1; i <= 4; i++) {
      this.time.delayedCall(i * 35, () => {
        this.feel.burst('dust', x + i * 20, y, 3);
        this.feel.burst('dust', x - i * 20, y, 3);
        this.feel.burst('sand', x + facing * i * 20, y - 2, 2);
      });
    }
    this.feel.shake(T.shakeHeavy, 200);
    sfx('quake');
    for (const e of this.enemies) {
      if (!e.alive || !e.arcade.blocked.down) continue;
      const b = e.arcade;
      if (Math.abs(b.center.x - x) > reach || Math.abs(b.bottom - y) > 20) continue;
      const hp = e.hp;
      e.takeHit(2, x, 100, 200, true);
      if (e.hp < hp) this.addAsh(T.ashPerHit);
      this.feel.burst('sand', b.center.x, b.bottom - 4, 6);
    }
  }

  private updateBurns(): void {
    for (const e of this.enemies) {
      if (!e.burning) continue;
      if (Math.random() < 0.25) this.feel.burst('embers', e.x + Phaser.Math.Between(-5, 5), e.y - Phaser.Math.Between(4, 20), 1);
      const hp = e.hp;
      e.burnTick(this.now);
      if (e.hp < hp) sfx('burn');
    }
  }

  private stand = 0;

  /** Resolve also fills while Rakan holds his ground: still, on the floor, with a foe close by. */
  private standGround(dt: number): void {
    const p = this.player;
    const still = !p.dead && p.arcade.blocked.down && Math.abs(p.arcade.velocity.x) < 8 && (p.mode === 'move' || p.mode === 'attack' || p.mode === 'parry');
    const near = still && this.enemies.some((e) => e.alive && Math.abs(e.x - p.x) < 90 && Math.abs(e.y - p.y) < 50);
    if (!near) {
      this.stand = 0;
      return;
    }
    this.stand += dt;
    if (this.stand > 0.5) this.addAsh(T.resolveStandPerSec * dt);
  }

  ashReady(): boolean {
    return this.ash >= 100;
  }

  private combo = 0;
  private comboUntil = 0;

  /** Hit-combo: hits within 1.6 s of each other chain up; every 10 hits pays a little gold + Ash. */
  onEnemyHit(): void {
    this.combo = this.now < this.comboUntil ? this.combo + 1 : 1;
    this.comboUntil = this.now + 1600;
    if (this.combo >= 3) this.events.emit('combo', this.combo);
    if (this.combo % 10 === 0) {
      const bonus = this.combo / 2;
      this.gold += bonus;
      this.addAsh(10);
      this.feel.number(this.player.x, this.player.y - 46, bonus, '#FFC060');
      sfx('tally');
    }
  }

  private addAsh(n: number): void {
    if (this.ash >= 100) return;
    this.ash = Math.min(100, this.ash + n * armorMult('resolve'));
    if (this.ash >= 100) {
      sfx('ashReady');
      this.toast(services.platform.isMobile() || wantsTouch() ? "LION'S STRIKE READY" : "LION'S STRIKE READY  [F]");
    }
    this.emitHud();
  }

  lionBegin(): void {
    this.lion.begin();
  }

  /**
   * Lion's Strike: one white cut across the screen at Rakan's height. Every regular foe in reach is cut
   * in two (across; tall or armored foes down the middle) and crumbles to sand; bosses take heavy
   * damage and a big stagger. Arrows in the way are cut too. No blood.
   */
  ashStrike(x: number, y: number): void {
    const def = ABILITY_BY_ID.ash!;
    const cam = this.cameras.main;
    const targets: CutTarget[] = [];
    const doomed: Enemy[] = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const b = e.arcade;
      const onScreen = b.center.x > cam.scrollX - 8 && b.center.x < cam.scrollX + GAME_W + 8;
      if (!onScreen || Math.abs(b.center.y - y) > 56) continue;
      if (e.isBoss) {
        e.takeHit(abilityDamage(def) * 2.5, x, 320, 220, true);
        if (e.alive) e.stun(900);
        this.feel.burst('sand', b.center.x, b.center.y, 10);
        continue;
      }
      const visual = this.hd.visualOf(e) ?? e;
      targets.push({
        x: b.center.x,
        y: b.center.y,
        w: Math.max(e.def.body.w, 26),
        h: Math.max(e.def.body.h, 26),
        visual,
        vertical: e.def.body.h >= 34 || e.def.kind === 'shield' || e.def.kind === 'spear' || e.def.kind === 'brute',
      });
      doomed.push(e);
    }
    this.lion.strike((y - cam.scrollY) * 1, targets);
    for (const e of doomed) {
      e.cutDown = true;
      e.takeHit(e.hp, x, 0, 0, true);
      e.setVisible(false);
      e.arcade.enable = false;
    }
    this.ash = 0; // the kills above must not refill it
    this.feel.shake(T.shakeHeavy, 260);
    sfx('ash');
    const r = 140;
    for (const g of [this.arrows, this.fireballs]) {
      for (const s of g.getChildren() as Phaser.GameObjects.Image[]) {
        if (Math.abs(s.y - y) < 40 && s.x > cam.scrollX - 8 && s.x < cam.scrollX + GAME_W + 8) s.destroy();
      }
    }
    for (const p of this.pots) if (!p.broken && Math.abs(p.y - y) < 40 && Math.abs(p.x - x) < r) this.breakPot(p);
    this.breakWalls(new Phaser.Geom.Rectangle(x - 50, y - 40, 100, 80), true);
    this.emitHud(true);
  }

  playerAttack(rect: Phaser.Geom.Rectangle, a: AttackDef, facing: 1 | -1, hitSet: Set<unknown>): number {
    this.gateBounce(rect);
    let hits = 0;
    let killed = false;
    let crit = false;
    for (const e of this.enemies) {
      if (!e.alive || hitSet.has(e)) continue;
      const b = e.arcade;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
      hitSet.add(e);
      hits++;
      const hx = Phaser.Math.Clamp(e.x - facing * 4, rect.x, rect.right);
      const hy = Math.max(rect.y, b.y + 6);
      const hp = e.hp;
      const bonus = e.bonusDamage(a.damage);
      if (bonus.crit) {
        crit = true;
        this.critFx(hx, hy + 4);
      }
      if (e.takeHit(bonus.damage, this.player.x, a.knockback * (bonus.crit ? 1.5 : 1), a.launch, a.guardBreak || bonus.crit)) killed = true;
      if (e.hp < hp) this.addAsh(T.ashPerHit);
      if (a.effect === 'burn' && e.alive) e.ignite(this.now);
      this.feel.fx('spark', hx, hy + 10, facing);
      this.feel.burst('embers', hx, hy + 4, a.impact === 'heavy' ? 10 : 5);
    }
    if (hits > 0) {
      if (crit) {
        this.feel.hitStop(T.hitStopHeavy + 40);
        this.feel.shake(T.shakeHeavy * 1.2, 200);
        sfx('crit');
      } else {
        this.feel.impact(killed ? 'kill' : a.impact);
        sfx(a.impact === 'heavy' ? 'hitHeavy' : 'hit');
      }
    }
    // bodies on the ground fly when struck
    for (const e of this.enemies) {
      if (!e.corpse || hitSet.has(e)) continue;
      const b = e.arcade;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
      hitSet.add(e);
      e.knockCorpse(this.player.x);
      sfx('hit');
    }
    for (const p of this.pots) {
      if (p.broken || hitSet.has(p) || !Phaser.Geom.Intersects.RectangleToRectangle(rect, p.bounds())) continue;
      hitSet.add(p);
      this.breakPot(p);
    }
    for (const l of this.levers) {
      if (!l.pulled && Phaser.Geom.Intersects.RectangleToRectangle(rect, l.bounds())) this.pullLever(l);
    }
    // a well-timed swing knocks arrows and fireballs back at the enemies
    for (const g of [this.arrows, this.fireballs]) {
      for (const s of g.getChildren() as (Arrow | Fireball)[]) {
        if (!s.active || s.reflected || (s instanceof Arrow && s.stuck) || hitSet.has(s)) continue;
        if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, s.getBounds())) continue;
        hitSet.add(s);
        this.deflect(s, facing);
      }
    }
    if (a.breaksWalls) this.breakWalls(rect, false);
    return hits;
  }

  // ------------------------------------------------------------------ chests

  private openChest(c: Chest): void {
    if (!c.open()) return;
    splinters(this, this.ground, c.x, c.y - 7, c.palette, 16);
    this.feel.hitStop(40);
    const rich = c.secret;
    const [lo, hi] = rich ? ECONOMY.secretChestGold : ECONOMY.chestGold;
    const n = Phaser.Math.Between(lo, hi) + (rich ? 0 : Math.max(0, this.levelIndex) * ECONOMY.chestGoldPerLevel);
    // a fountain of coins (each LooseCoin is 1 gold)
    for (let i = 0; i < Math.min(n, 30); i++) {
      this.time.delayedCall(i * 18, () => this.looseCoins.add(new LooseCoin(this, c.x, c.y - 10, this.now)));
    }
    if (n > 30) this.gold += n - 30;
    this.feel.burst('embers', c.x, c.y - 8, rich ? 24 : 12);
    this.feel.burst('dust', c.x, c.y - 2, 6);
    this.feel.shake(T.shakeLight, 100);
    sfx('pot');
    this.time.delayedCall(120, () => sfx('gold'));
    if (rich && !c.wasOpened) {
      this.shards += ECONOMY.secretShards;
      this.shardFx(c.x, c.y - 16, ECONOMY.secretShards);
    }
    save.stat('chests');
    this.emitHud(true);
  }

  /** An Ember Shard flies up from (x, y). */
  private shardFx(x: number, y: number, n: number): void {
    const t = this.add
      .text(x, y, `+${n} EMBER SHARD${n > 1 ? 'S' : ''}`, { fontFamily: 'monospace', fontSize: '8px', fontStyle: 'bold', color: '#FF9EC0', stroke: '#0E101C', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(DEPTH.fx + 3);
    this.tweens.add({ targets: t, y: y - 26, alpha: { from: 1, to: 0 }, duration: 1400, ease: 'Cubic.out', onComplete: () => t.destroy() });
    const gem = this.add.image(x, y + 6, 'glow').setTint(0xff6ea8).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx).setScale(0.5);
    this.tweens.add({ targets: gem, scale: 1.3, alpha: 0, duration: 500, onComplete: () => gem.destroy() });
    sfx('ashReady');
  }

  // ------------------------------------------------------------------ weapon specials

  spinSlash(x: number, y: number, damage: number, radius: number, effect: string, hitSet: Set<unknown>): number {
    const rect = new Phaser.Geom.Rectangle(x - radius, y - radius * 0.75, radius * 2, radius * 1.3);
    const a = { ...WEAPONS.khopesh!.combo[2]!, damage, knockback: effect === 'swift' ? -120 : 150, launch: 80, impact: 'heavy' as const, effect: effect as AttackDef['effect'], guardBreak: true };
    this.feel.fx('slash1', x, y + 14, 1);
    this.feel.fx('slash1', x, y + 14, -1);
    this.feel.burst('embers', x, y, 10);
    const ring = this.add.circle(x, y, radius, 0xff6e28, 0).setStrokeStyle(2, effect === 'burn' ? 0xff8a50 : 0xffe0a0, 0.8).setDepth(DEPTH.fx);
    this.tweens.add({ targets: ring, scale: 1.3, alpha: 0, duration: 200, onComplete: () => ring.destroy() });
    sfx('swingHeavy');
    return this.playerAttack(rect, a, this.player.facing, hitSet);
  }

  groundSlam(x: number, y: number, damage: number, radius: number, effect: string): void {
    this.gateBounce(new Phaser.Geom.Rectangle(x - radius, y - 70, radius * 2, 80));
    this.feel.hitStop(T.hitStopHeavy);
    this.feel.shake(T.shakeHeavy * 1.5, 320);
    sfx('quake');
    for (let i = 1; i <= 6; i++) {
      this.time.delayedCall(i * 30, () => {
        const d = (radius / 6) * i;
        this.feel.burst('dust', x + d, y, 4);
        this.feel.burst('dust', x - d, y, 4);
        this.feel.burst(effect === 'obsidian' ? 'ash' : 'sand', x + d, y - 2, 2);
        this.feel.burst(effect === 'obsidian' ? 'ash' : 'sand', x - d, y - 2, 2);
      });
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const b = e.arcade;
      if (Math.abs(b.center.x - x) > radius || Math.abs(b.bottom - y) > 40) continue;
      const hp = e.hp;
      const bonus = e.bonusDamage(damage);
      if (bonus.crit) this.critFx(b.center.x, b.center.y);
      e.takeHit(bonus.damage, x, 160, 260, true);
      if (e.hp < hp) this.addAsh(T.ashPerHit);
    }
    for (const pot of this.pots) if (!pot.broken && Math.abs(pot.x - x) < radius && Math.abs(pot.y - y) < 30) this.breakPot(pot);
    this.breakWalls(new Phaser.Geom.Rectangle(x - radius * 0.5, y - 48, radius, 56), true);
  }

  piercingThrow(x: number, y: number, facing: 1 | -1, damage: number, speed: number, effect: string): void {
    const angles = effect === 'storm' ? [-0.14, 0, 0.14] : [0];
    for (const ang of angles) {
      const j = new Javelin(this, x, y, facing, damage, this.now);
      this.javelins.add(j);
      const b = j.body as Phaser.Physics.Arcade.Body;
      b.setAllowGravity(false);
      b.setVelocity(Math.cos(ang) * speed * facing, Math.sin(ang) * speed);
      j.special = true;
      j.pierce = 99;
      j.effect = effect === 'blast' ? 'blast' : 'none';
      j.setTint(0xffc060).setBlendMode(Phaser.BlendModes.ADD);
    }
    this.feel.burst('embers', x, y, 8);
  }

  // ------------------------------------------------------------------ abilities

  /** Spear Volley: a burst of throwing spears that fan out a little. Uses no ammo and is not picked up again. */
  spearVolley(x: number, y: number, facing: 1 | -1, damage: number, speed: number): void {
    for (const ang of [-0.13, 0, 0.13]) {
      const j = new Javelin(this, x, y, facing, damage, this.now);
      this.javelins.add(j);
      const b = j.body as Phaser.Physics.Arcade.Body;
      b.setAllowGravity(false);
      b.setVelocity(Math.cos(ang) * speed * facing, Math.sin(ang) * speed);
      j.special = true;
      j.pierce = 1;
    }
    this.feel.burst('dust', x, y, 6);
    sfx('throw');
  }

  /** War Cry: a shout that staggers every foe near Rakan (bosses for half as long) and knocks arrows away. */
  warCry(x: number, y: number, radius: number, stunMs: number): void {
    const ring = this.add.circle(x, y, 8, 0xfff0c0, 0.16).setStrokeStyle(2, 0xfff0c0, 0.9).setDepth(DEPTH.fx);
    this.tweens.add({ targets: ring, scale: radius / 8, alpha: 0, duration: 380, ease: 'Cubic.out', onComplete: () => ring.destroy() });
    this.feel.shake(T.shakeHeavy * 0.6, 220);
    sfx('screech');
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const b = e.arcade;
      if (Phaser.Math.Distance.Between(x, y, b.center.x, b.center.y) > radius + b.width / 2) continue;
      e.stun(e.isBoss ? stunMs * 0.5 : stunMs);
    }
    for (const g of [this.arrows, this.fireballs]) {
      for (const s of g.getChildren() as (Arrow | Fireball)[]) {
        if (Phaser.Math.Distance.Between(x, y, s.x, s.y) < radius + 20) this.deflect(s, s.x > x ? 1 : -1);
      }
    }
  }

  // ------------------------------------------------------------------ companions

  /** Night raid: patrols see far only where Rakan is lit or noisy (attacking, dashing). */
  sightMult(): number {
    if (!this.level.stealth) return 1;
    const p = this.player;
    if (p.mode === 'attack' || p.mode === 'dash' || p.mode === 'special' || p.mode === 'plunge' || p.mode === 'ash') return 1;
    for (const l of this.lamps) if (Math.hypot(l.x - p.x, l.y - 16 - p.y) < l.r * 0.75) return 1;
    return 0.42;
  }

  liveEnemies(): Enemy[] {
    return this.enemies.filter((e) => e.alive);
  }

  companionHit(e: Enemy, damage: number, fromX: number): void {
    if (!e.alive) return;
    const hp = e.hp;
    const bonus = e.bonusDamage(damage);
    if (bonus.crit) this.critFx(e.x, e.y - 14);
    e.takeHit(bonus.damage, fromX, 80, 60, false);
    if (e.hp < hp) this.addAsh(T.ashPerHit * 0.5);
    this.feel.flash(e, 50, 0xffc060);
    sfx('hit');
  }

  burst(kind: 'dust' | 'embers' | 'sand', x: number, y: number, n: number): void {
    this.feel.burst(kind, x, y, n);
  }

  /** Sends a projectile back (parry or swing). Falling embers just burst. */
  private deflect(s: Arrow | Fireball, facing: 1 | -1): void {
    this.feel.fx('spark', s.x, s.y + 8, facing);
    this.feel.burst('embers', s.x, s.y, 6);
    this.feel.hitStop(45);
    sfx('deflect');
    const b = s.body as Phaser.Physics.Arcade.Body;
    if (s instanceof Fireball && Math.abs(b.velocity.y) > Math.abs(b.velocity.x)) {
      s.destroy();
      return;
    }
    if (s instanceof Arrow) s.reflect(T.deflectSpeedMult, facing, this.deflectTarget(s, facing));
    else s.reflect(T.deflectSpeedMult, facing); // ground fire rolls straight back
  }

  /** Nearest living enemy ahead (in the way Rakan faces) for a deflected arrow to fly back at. */
  private deflectTarget(s: Phaser.GameObjects.Image, facing: 1 | -1): { x: number; y: number } | undefined {
    let best: Enemy | undefined;
    let bestD = 260;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = (e.x - s.x) * facing;
      const c = e.arcade.center;
      if (dx < 8 || Math.abs(c.y - s.y) > dx * 0.8 + 20) continue;
      const d = Math.hypot(c.x - s.x, c.y - s.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best ? { x: best.arcade.center.x, y: best.arcade.center.y } : undefined;
  }

  /** The guard caught an enemy attack: stun it, reward the timing. */
  onParry(e: Enemy): void {
    const p = this.player;
    if (!p.parrying) return;
    p.parrySuccess(e.x);
    e.stun((e.isBoss ? T.parryBossStunMs : T.parryStunMs) * parryStunMult());
    this.countParry();
    this.parryFx((p.x + e.x) / 2, p.y - 16, p.facing);
    this.addAsh(T.ashPerHit * 2);
  }

  private parryProjectile(s: Arrow | Fireball): void {
    const p = this.player;
    p.parrySuccess(s.x);
    this.countParry();
    this.parryFx(s.x, s.y, p.facing);
    this.deflect(s, p.facing);
    this.addAsh(T.ashPerHit);
  }

  private countParry(): void {
    const n = save.stat('parries');
    achieve(this, 'parry');
    if (n >= 50) achieve(this, 'parry50');
  }

  private parryFx(x: number, y: number, facing: 1 | -1): void {
    this.feel.fx('spark', x, y + 8, facing);
    this.feel.burst('glint', x, y, 14);
    this.feel.hitStop(T.hitStopParry);
    this.feel.shake(T.shakeLight * 2, 140);
    const ring = this.add.image(x, y, 'glow').setTint(0xffe0a0).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx).setScale(0.3);
    this.tweens.add({ targets: ring, scale: 1.4, alpha: 0, duration: 240, onComplete: () => ring.destroy() });
    sfx('parry');
  }

  /** Critical hit on a parried foe: big spark + "CRIT". */
  private critFx(x: number, y: number): void {
    this.feel.burst('embers', x, y, 18);
    const t = this.add
      .text(x, y - 10, 'CRIT', { fontFamily: 'monospace', fontSize: '8px', fontStyle: 'bold', color: '#FFC060', stroke: '#0E101C', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(DEPTH.fx + 2);
    this.tweens.add({ targets: t, y: y - 24, alpha: 0, duration: 650, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  /** Down strike hits the floor. */
  /** Down strike bounced off a foe. */
  plungeBounced(): void {
    if (save.stat('plunges') >= 10) achieve(this, 'plunge');
  }

  plungeLanded(x: number, y: number, a: AttackDef): void {
    this.feel.burst('dust', x - 6, y, 6);
    this.feel.burst('dust', x + 6, y, 6);
    this.feel.shake(a.breaksWalls ? T.shakeHeavy : T.shakeLight * 1.5, 140);
    sfx('plungeLand');
    if (a.effect === 'quake') this.shockwave(x, y, this.player.facing);
  }

  /** Reflected projectile vs enemies. Returns true if it hit one. */
  private reflectedHit(s: Arrow | Fireball): boolean {
    const r = s.getBounds();
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const b = e.arcade;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(r, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
      const hp = e.hp;
      const bonus = e.bonusDamage(T.deflectDamage);
      if (bonus.crit) this.critFx(s.x, s.y);
      const bv = (s.body as Phaser.Physics.Arcade.Body).velocity.x;
      const killed = e.takeHit(bonus.damage, s.x - Math.sign(bv) * 10, 140, 60, true);
      if (e.hp < hp) this.addAsh(T.ashPerHit);
      this.feel.fx('spark', s.x, s.y + 8, bv < 0 ? -1 : 1);
      this.feel.burst('embers', s.x, s.y, 10);
      this.feel.impact(killed ? 'kill' : 'heavy');
      sfx(bonus.crit ? 'crit' : 'hitHeavy');
      s.destroy();
      return true;
    }
    return false;
  }

  private breakPot(p: Pot): void {
    p.broken = true;
    if (p.wood) splinters(this, this.ground, p.x, p.y - 7, [0x7a4a28, 0x9a6236, 0x4e2e18], 12);
    else {
      this.feel.burst('shards', p.x, p.y - 6, 10);
      splinters(this, this.ground, p.x, p.y - 6, [0xb08048, 0xd4a868, 0xbe281e], 7);
    }
    this.feel.burst('dust', p.x, p.y - 2, 4);
    this.feel.shake(T.shakeLight, 80);
    sfx('pot');
    const n = Phaser.Math.Between(ECONOMY.potGold[0], ECONOMY.potGold[1]);
    for (let i = 0; i < n; i++) this.looseCoins.add(new LooseCoin(this, p.x, p.y - 8, this.now));
    if (this.player.health < this.player.maxHealth && Math.random() < 0.18) this.hearts.push(new HeartPickup(this, p.x, p.y - 10));
    // pots also hold a spare javelin
    if (save.hasWeapon('javelins') && this.player.addAmmo(1)) this.feel.number(p.x, p.y - 22, 1, '#9cc8ff');
    p.destroy();
  }

  private pullLever(l: Lever): void {
    if (!l.pull()) return;
    sfx('switch');
    this.feel.burst('embers', l.x, l.y - 10, 8);
    let opened = 0;
    for (const g of this.gates.getChildren() as Gate[]) {
      if (g.group === l.group) {
        g.open();
        opened++;
      }
    }
    if (opened) {
      sfx('gate');
      this.toast('A gate grinds open.');
      this.feel.shake(T.shakeLight * 2, 300);
    }
  }

  /** Brittle cracked stone: the whole connected crack collapses. */
  private breakWalls(rect: Phaser.Geom.Rectangle, quiet: boolean): void {
    const start = this.ground.getTilesWithinWorldXY(rect.x, rect.y, rect.width, rect.height).filter((t) => t.index === CRACKED);
    if (start.length === 0) return;
    const queue = [...start];
    const seen = new Set<string>();
    while (queue.length) {
      const t = queue.pop()!;
      const k = `${t.x},${t.y}`;
      if (seen.has(k)) continue;
      seen.add(k);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const n = this.ground.getTileAt(t.x + dx, t.y + dy);
        if (n && n.index === CRACKED) queue.push(n);
      }
      const cx = t.getCenterX();
      const cy = t.getCenterY();
      this.ground.removeTileAt(t.x, t.y);
      this.autotile(t.x - 3, t.y - 3, t.x + 4, t.y + 4);
      this.feel.burst('sand', cx, cy, 8);
      this.feel.burst('dust', cx, cy, 4);
    }
    if (!quiet) {
      this.feel.hitStop(T.hitStopHeavy);
      this.feel.shake(T.shakeHeavy * 1.3, 260);
    }
    sfx('wallBreak');
  }

  private stepOnCrumble(c: Crumble): void {
    const pb = this.player.arcade;
    if (c.gone || c.triggeredAt >= 0 || !pb.blocked.down || pb.bottom > c.y + 2) return;
    c.triggeredAt = this.now;
    c.setFrame(1);
    sfx('crumble');
    this.tweens.add({ targets: c, x: c.x + 1, duration: 40, yoyo: true, repeat: 5 });
  }

  private updateCrumbles(): void {
    for (const c of this.crumbles.getChildren() as Crumble[]) {
      if (c.triggeredAt < 0) continue;
      const t = this.now - c.triggeredAt;
      if (!c.gone && t > 480) {
        c.gone = true;
        (c.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        this.feel.burst('sand', c.x + 8, c.y + 8, 6);
        this.tweens.add({ targets: c, y: c.y + 40, alpha: 0, duration: 350, ease: 'Quad.in' });
      } else if (c.gone && t > 3000) {
        const sx = Math.round(c.x / TILE) * TILE;
        const sy = Math.round((c.y - 40) / TILE) * TILE;
        c.setPosition(sx, sy).setAlpha(1).setFrame(0);
        (c.body as Phaser.Physics.Arcade.StaticBody).enable = true;
        (c.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
        c.gone = false;
        c.triggeredAt = -1;
      }
    }
  }

  private popFireball(f: Fireball): void {
    if (f.grounded) return; // ground waves slide along the floor
    this.feel.burst('embers', f.x, f.y, 10);
    this.feel.burst('dust', f.x, f.y, 4);
    f.destroy();
  }

  // ------------------------------------------------------------------ Trial of Embers

  /** Enemy mix for a wave: new kinds join as the waves climb; every 5th wave is a big one. */
  private waveRoster(n: number): string[] {
    const pool = ['sand_husk'];
    const d = (this.run?.streak ?? 0) + n;
    if (d >= 2) pool.push('cursed_archer');
    if (d >= 3) pool.push('dune_scorpion');
    if (d >= 4) pool.push('shieldbearer');
    if (d >= 3) pool.push('desert_jackal');
    if (d >= 4) pool.push('sand_cobra');
    if (d >= 5) pool.push('carrion_swarm', 'tomb_bat');
    const depth = (this.run?.streak ?? 0) + n;
    const count = Math.min(10, 2 + Math.ceil(depth * 0.6));
    const out: string[] = [];
    for (let i = 0; i < count; i++) out.push(pool[Math.floor(Math.random() * pool.length)]!);
    return out;
  }

  private nextWave(): void {
    if (this.state !== 'play' && this.state !== 'dying' && this.state !== 'choice') return;
    this.wave++;
    this.waveLive = true;
    const roster = this.waveRoster(this.wave);
    this.pendingSpawns = roster.length;
    this.events.emit('card', `WAVE ${this.wave}/${this.wavesToClear}`, `${roster.length} foes rise from the sand`);
    sfx('waveStart');
    this.feel.shake(T.shakeLight * 1.5, 300);
    this.player.refillAmmo();
    // spawn in small groups so a wave keeps coming at you
    roster.forEach((id, i) => this.time.delayedCall(900 + i * 650, () => this.spawnFromSand(id)));
    this.emitHud(true);
  }

  private spawnFromSand(id: string): void {
    if (this.state === 'done' || this.spawners.length === 0) return;
    // never spawn right on top of the player
    const far = this.spawners.filter((s) => Math.abs(s.x - this.player.x) > 90);
    const pick = (far.length ? far : this.spawners)[Math.floor(Math.random() * (far.length || this.spawners.length))]!;
    const flyer = enemyDef(id).kind === 'swarm';
    const y = flyer ? pick.y - 60 : pick.y;
    // telegraph: a glowing sand vortex for 0.7 s before the foe appears (always fair)
    const glow = this.add.image(pick.x, pick.y - 6, 'glow').setTint(0xff6e28).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx).setScale(0.2, 0.1);
    this.tweens.add({ targets: glow, scaleX: 0.9, scaleY: 0.35, alpha: { from: 0.4, to: 0.9 }, duration: 700, onComplete: () => glow.destroy() });
    this.feel.burst('sand', pick.x, pick.y - 2, 8);
    sfx('spawn');
    this.time.delayedCall(700, () => {
      this.pendingSpawns--;
      if (this.state === 'done') return;
      // trial foes always know where you are
      const def = { ...enemyDef(id), sight: 2000 };
      const e = createEnemy(this, this, id, pick.x, y, def);
      const ph = this.physics;
      ph.add.collider(e, this.ground);
      ph.add.collider(e, this.gates);
      ph.add.collider(e, this.crumbles);
      this.enemies.push(e);
      this.feel.burst('sand', pick.x, pick.y - 6, 14);
      this.feel.burst('embers', pick.x, pick.y - 10, 8);
    });
  }

  private updateTrial(): void {
    if (!this.waveLive || this.pendingSpawns > 0 || this.state !== 'play') return;
    if (this.enemies.some((e) => e.alive)) return;
    this.waveLive = false;
    const bonus = 10 + this.wave * 5;
    this.gold += bonus;
    sfx('waveClear');
    this.time.delayedCall(250, () => sfx('gold'));
    // drop the corpses from the update loops
    this.enemies = this.enemies.filter((e) => e.alive || e.visible);
    if (this.wave >= this.wavesToClear) {
      // arena cleared: the way out opens
      this.exitLocked = false;
      this.exitDoor?.clearTint();
      if (this.exitDoor) this.feel.burst('embers', this.exitDoor.x, this.exitDoor.y - 20, 20);
      this.toast(`ARENA CLEARED   +${bonus} gold   The way out is open.`);
      this.hearts.push(new HeartPickup(this, this.player.x + (this.player.x < 336 ? 40 : -40), this.player.y - 30));
      sfx('gate');
      this.emitHud(true);
      return;
    }
    this.toast(`WAVE ${this.wave} CLEARED   +${bonus} gold`);
    this.emitHud(true);
    this.time.delayedCall(2200, () => this.nextWave());
  }

  // ------------------------------------------------------------------ difficulty, elites, deaths

  private elitesMade = 0;
  private killTimes: number[] = [];
  private deathSlow = { f: 1, left: 0 };
  private aimLines: { x1: number; y1: number; x2: number; y2: number; locked: boolean }[] = [];

  worldNum(): number {
    return worldOf(this.level.num);
  }

  /** Is this foe an elite? A seeded roll (the same foes every visit), capped per level (difficulty.json). */
  rollElite(id: string, x: number): boolean {
    const t = tuning(worldOf(this.level.num));
    if (t.elite <= 0 || this.elitesMade >= t.eliteMax) return false;
    let h = 2166136261;
    for (const ch of `${this.level.id}:${id}:${Math.round(x)}`) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    if (((h >>> 0) % 1000) / 1000 >= t.elite) return false;
    this.elitesMade++;
    return true;
  }

  aimLine(x1: number, y1: number, x2: number, y2: number, locked: boolean): void {
    this.aimLines.push({ x1, y1, x2, y2, locked });
  }

  debris(e: Enemy, dir: 1 | -1): void {
    this.hd.debris(e, dir);
  }

  hitSlow(factor: number, ms: number): void {
    this.deathSlow = { f: factor, left: ms };
  }

  onEnemyKilled(e: Enemy): void {
    // the last foe of a fight falls in a moment of slow motion
    this.killTimes = this.killTimes.filter((t) => this.now - t < 4500);
    this.killTimes.push(this.now);
    if (!e.isBoss && !e.cutDown && this.killTimes.length >= 3 && !this.enemies.some((o) => o !== e && o.alive && !o.isBoss && (o.alert || o.ai === 'chase' || o.ai === 'windup' || o.ai === 'attack') && Math.abs(o.x - e.x) < 360)) this.hitSlow(0.3, 340);
    const extra = this.companion && Math.random() < this.companion.findChance ? 3 : 0;
    for (let i = 0; i < e.def.coins + extra; i++) this.looseCoins.add(new LooseCoin(this, e.x, e.y - 12, this.now));
    if (save.stat('kills') >= 200) achieve(this, 'kills200');
    this.feel.burst('embers', e.x, e.y - 14, 12);
    const obsidian = this.player.weaponId === 'maul' && effectOf('maul') === 'obsidian';
    this.addAsh(T.ashPerKill * (obsidian ? 2 : 1));
    this.kills++;
    if (e.lastHitByTrap) achieve(this, 'lure');
    if (e.isBoss) this.onBossDefeated(e);
  }

  onBoss(e: Enemy, event: 'start' | 'phase2' | 'hit'): void {
    if (event === 'start') {
      this.bossActive = true;
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.close();
      playMusic('boss');
      this.toast(e.def.name.toUpperCase());
    } else if (event === 'phase2') {
      this.toast('The ember burns in his eyes!');
      this.cameras.main.flash(200, 190, 40, 30);
    }
    this.emitHud(true);
  }

  private onBossDefeated(e: Enemy): void {
    this.bossActive = false;
    if (e.def.kind === 'champion' && e.id !== 'trench_champion') {
      const first = !save.level(this.level.id).done;
      const n = first ? ECONOMY.bossShards : ECONOMY.bossReplayShards;
      this.shards += n;
      this.time.delayedCall(600, () => this.shardFx(this.player.x, this.player.y - 30, n));
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.open();
      playMusic('oasis');
      services.platform.happytime();
      this.feel.burst('embers', e.x, e.y - 24, 50);
      this.feel.burst('ash', e.x, e.y - 20, 20);
      this.cameras.main.flash(260, 255, 120, 60);
      sfx('roar');
      this.toast('The ember leaves the Champion.');
      this.time.delayedCall(2200, () => {
        sfx('alert');
        this.beginTalk('valley10_end');
      });
      return;
    }
    if (e.id === 'trench_champion') {
      // the champion of the trench falls: the ending (the shield is sold, Sefa closes the chapter), then the world is complete
      const first = !save.level(this.level.id).done;
      const n = first ? ECONOMY.bossShards : ECONOMY.bossReplayShards;
      this.shards += n;
      this.time.delayedCall(600, () => this.shardFx(this.player.x, this.player.y - 30, n));
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.open();
      playMusic('oasis');
      services.platform.happytime();
      this.feel.burst('sand', e.x, e.y - 24, 50);
      this.cameras.main.flash(260, 255, 235, 190);
      sfx('roar');
      achieve(this, 'warden');
      this.toast('The champion crumbles to sand.');
      this.time.delayedCall(2600, () => this.playCutscene('shield_sale', () => this.complete()));
      return;
    }
    if (e.def.kind === 'duelist') {
      // the duel is won: the whisper breaks, the way on opens
      const first = !save.level(this.level.id).done;
      if (first) {
        this.shards += 1;
        this.time.delayedCall(600, () => this.shardFx(this.player.x, this.player.y - 30, 1));
      }
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.open();
      playMusic(this.level.music === 'boss' ? 'battle' : this.level.music);
      services.platform.happytime();
      this.feel.burst('sand', e.x, e.y - 20, 30);
      this.toast('The champion crumbles to sand. The way on is open.');
      return;
    }
    if (e.def.kind === 'gatekeeper') {
      // a mini-boss: the way on opens, the level goes on
      const first = !save.level(this.level.id).done;
      const n = first ? 1 : 0;
      this.shards += n;
      if (n) this.time.delayedCall(600, () => this.shardFx(this.player.x, this.player.y - 30, n));
      for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.open();
      playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
      services.platform.happytime();
      this.toast('The Gatekeeper falls. The way on is open.');
      return;
    }
    const first = !save.level(this.level.id).done;
    const n = first ? ECONOMY.bossShards : ECONOMY.bossReplayShards;
    this.shards += n;
    this.time.delayedCall(600, () => this.shardFx(this.player.x, this.player.y - 30, n));
    achieve(this, 'warden');
    for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.open();
    playMusic('tomb');
    services.platform.happytime();
    this.toast('The Warden is free.');
    this.time.delayedCall(2600, () => this.complete());
  }

  onPlayerDeath(): void {
    this.lion.reset();
    if (this.state !== 'play') return;
    this.state = 'dying';
    this.deaths++;
    services.ads.gameplayStop();
    this.feel.burst('embers', this.player.x, this.player.y - 14, 24);
    this.feel.shake(T.shakeHeavy, 260);
    // Rise Again (rewarded): story = back at the checkpoint without losing gold; trial = keep the run going
    const atRisk = this.goldLoss() >= 25; // small losses: respawn at once (quick respawn)
    const offer = !this.reviveUsed && !(this.run?.revived ?? false) && services.platform.rewardedAvailable() && (this.trial || atRisk || this.bossActive);
    this.time.delayedCall(Math.max(100, T.respawnMs - 300), () => {
      if (offer) {
        this.state = 'choice';
        this.events.emit('death-choice');
      } else this.returnToStele();
    });
  }

  /** Gold dropped when falling without Rise Again. */
  goldLoss(): number {
    return this.run ? 0 : Math.floor((this.gold * ECONOMY.deathGoldLossPct) / 100);
  }

  /** Death screen choice: back to the checkpoint (instant). Costs a share of the gold found. */
  returnToStele(keepGold = false): void {
    if (this.trial) {
      this.endTrial();
      return;
    }
    const loss = keepGold ? 0 : this.goldLoss();
    if (loss > 0) {
      this.gold -= loss;
      this.time.delayedCall(400, () => this.toast(`-${loss} gold`));
    }
    this.cameras.main.fadeOut(150, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.player.respawn(this.respawnPoint.x, this.respawnPoint.y);
      this.player.refillAmmo();
      for (const e of this.enemies) if (!e.isBoss) e.reset();
      if (this.boss?.alive && this.bossActive) {
        // a fresh attempt at the boss: full HP again, arena reopens
        this.boss.hp = this.boss.def.hp;
        this.boss.reset();
        this.bossActive = false;
        for (const g of this.gates.getChildren() as Gate[]) if (g.group === 'arena') g.open(true);
        playMusic(this.level.music === 'boss' ? 'tomb' : this.level.music);
      }
      this.onRespawnWorld2();
      for (const a of [...this.arrows.getChildren(), ...this.fireballs.getChildren()]) a.destroy();
      this.lastSafe = { ...this.respawnPoint };
      this.companion?.home();
      this.cameras.main.fadeIn(150, 14, 16, 28);
      this.state = 'play';
      services.ads.gameplayStart();
      this.emitHud(true);
    });
  }

  /** Death screen choice: Rise Again (rewarded ad). Story: checkpoint, no gold lost, full Resolve.
   *  Trial: the run goes on from the room's start (once per run). */
  async riseAgain(): Promise<void> {
    if (this.reviveUsed) return;
    let ok: boolean;
    try {
      ok = await services.ads.showRewarded();
    } catch {
      ok = false;
    }
    if (!ok) {
      this.toast('No ad available.');
      this.returnToStele();
      return;
    }
    this.reviveUsed = true;
    if (this.run) this.run.revived = true;
    this.ash = 100;
    if (!this.run) {
      this.returnToStele(true);
      this.time.delayedCall(200, () => {
        this.feel.burst('embers', this.player.x, this.player.y - 14, 30);
        this.cameras.main.flash(160, 255, 110, 40);
        sfx('ash');
      });
      return;
    }
    this.player.respawn(this.respawnPoint.x, this.respawnPoint.y);
    this.onRespawnWorld2();
    this.companion?.home();
    this.feel.burst('embers', this.player.x, this.player.y - 14, 30);
    this.cameras.main.flash(160, 255, 110, 40);
    sfx('ash');
    this.state = 'play';
    services.ads.gameplayStart();
    this.emitHud(true);
  }

  // ------------------------------------------------------------------ frame loop

  override update(_t: number, delta: number): void {
    if (this.frozen) {
      if (this.time.now < this.frozenUntil) return;
      this.frozen = false;
      this.physics.world.resume();
      this.anims.resumeAll();
    }
    this.lion.update(delta);
    this.cutDirector?.update(delta);
    let ds = 1;
    if (this.deathSlow.left > 0) {
      this.deathSlow.left -= delta;
      ds = this.deathSlow.left > 220 ? this.deathSlow.f : this.deathSlow.f + (1 - this.deathSlow.f) * (1 - this.deathSlow.left / 220);
    }
    const slow = this.lion.slow * this.cutSlow * ds;
    this.setTimeScale(slow);
    delta *= slow;
    const dt = Math.min(delta, 50) / 1000;
    this.now += delta;
    this.physics.world.gravity.y = T.gravity;
    this.controls.update(this.now);

    this.player.tick(dt);
    this.standGround(dt);
    if (this.ladders.length) {
      // the touch UP button shows while a ladder is within reach
      const near = !this.player.dead && this.ladderAt(this.player.arcade.center.x, this.player.arcade.bottom - 6) !== null;
      if (near !== this.ladderNear) {
        this.ladderNear = near;
        this.events.emit('ladder', near);
      }
    }
    this.companion?.tick(dt);
    for (const e of this.enemies) {
      e.tick();
      e.fadeCorpse(this.now);
    }
    this.drawEnemyBars();
    this.updateBurns();
    if (this.wavesToClear) this.updateTrial();
    this.updateProjectiles();
    this.updateCoins();
    this.updateCamp();
    this.updateLocks();
    this.updateGreatGate(dt);
    if (this.state === 'play') this.updateCutZones();
    this.updateRam(dt);
    this.updateWater();
    this.updateCrumbles();
    if (this.state === 'play') this.updateWorldChecks(dt);
    this.updateCamera(dt);
    this.updateArm();
    this.hd.update(dt);
    this.debug.draw(this.player, this.enemies);
    this.emitHud();
  }

  private hpBars!: Phaser.GameObjects.Graphics;

  /** Health bars over hurt / alert enemies (the boss has its own bar in the HUD). */
  /** A small inked meter (docs/ART_STYLE.md section 10): ink rim, rounded dark trough, flat fill. */
  private inkBar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, f: number, color: number): void {
    g.fillStyle(0x120e14, 0.95).fillRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2);
    g.fillStyle(0x2a1a22, 1).fillRoundedRect(x, y, w, h, h / 2);
    const fw = Math.max(0, Math.min(1, f)) * w;
    if (fw > 1) g.fillStyle(color, 1).fillRoundedRect(x, y, fw, h, h / 2);
  }

  private drawEnemyBars(): void {
    const g = this.hpBars;
    g.clear();
    const cam = this.cameras.main;
    // crossbow aim lines: red, following Rakan until just before the shot, then frozen and bright
    for (const l of this.aimLines) {
      // the same direction the bolt will take (spawnArrow keeps shots within 35 degrees of level)
      const dir = l.x2 >= l.x1 ? 1 : -1;
      const ang = Phaser.Math.Clamp(Math.atan2(l.y2 - l.y1, Math.abs(l.x2 - l.x1)), -Phaser.Math.DegToRad(35), Phaser.Math.DegToRad(35));
      const len = Math.min(260, Math.hypot(l.x2 - l.x1, l.y2 - l.y1) + 30);
      const ex = l.x1 + Math.cos(ang) * len * dir;
      const ey = l.y1 + Math.sin(ang) * len;
      g.lineStyle(2.6, 0x120e14, 0.55).lineBetween(l.x1, l.y1, ex, ey);
      g.lineStyle(1.7, l.locked ? 0xff3a2a : 0xe0503a, l.locked ? 1 : 0.85).lineBetween(l.x1, l.y1, ex, ey);
    }
    this.aimLines = [];
    for (const e of this.enemies) {
      if (!e.alive || !e.visible || !e.elite || e.x < cam.scrollX - 20 || e.x > cam.scrollX + GAME_W + 20) continue;
      // the elite's marker over the head: an inked gold SQUARE for the armored Veteran, a DIAMOND for the Duelist (shape, not just colour)
      const mx = e.x;
      const my = e.arcade.top - (e.hp < e.def.hp || e.isAlert() ? 17 : 8);
      if (e.archetype === 'veteran') {
        g.fillStyle(0x120e14, 1).fillRect(mx - 4.6, my - 4.6, 9.2, 9.2);
        g.fillStyle(0xf2c440, 1).fillRect(mx - 3.2, my - 3.2, 6.4, 6.4);
        g.fillStyle(0xfff4d0, 1).fillRect(mx - 0.7, my - 2, 1.4, 1.4);
        continue;
      }
      g.fillStyle(0x120e14, 1).fillPoints([new Phaser.Math.Vector2(mx, my - 5.4), new Phaser.Math.Vector2(mx + 4.6, my), new Phaser.Math.Vector2(mx, my + 5.4), new Phaser.Math.Vector2(mx - 4.6, my)], true);
      g.fillStyle(0xf2c440, 1).fillPoints([new Phaser.Math.Vector2(mx, my - 3.6), new Phaser.Math.Vector2(mx + 3, my), new Phaser.Math.Vector2(mx, my + 3.6), new Phaser.Math.Vector2(mx - 3, my)], true);
      g.fillStyle(0xfff4d0, 1).fillRect(mx - 0.7, my - 2, 1.4, 1.4);
    }
    for (const e of this.enemies) {
      if (!e.alive || e.isBoss || !e.visible) continue;
      const hurt = e.hp < e.def.hp;
      if (!hurt && !e.isAlert()) continue;
      if (e.x < cam.scrollX - 20 || e.x > cam.scrollX + GAME_W + 20) continue;
      const w = Phaser.Math.Clamp(Math.round(e.def.hp * 0.45), 14, 26);
      const x = Math.round(e.x - w / 2);
      const y = Math.round(e.arcade.top - 9);
      const f = Math.max(0, e.hp / e.def.hp);
      // inked like the HUD meters: ink rim, rounded dark trough, a flat fill with one shade
      const fw = Math.max(2, w * f);
      g.fillStyle(0x120e14, 0.95).fillRoundedRect(x - 1.5, y - 1.5, w + 3, 6, 3);
      g.fillStyle(0x3a1a20, 1).fillRoundedRect(x, y, w, 3, 1.5);
      g.fillStyle(f > 0.5 ? 0xd8402c : f > 0.25 ? 0xff8a30 : 0xffd060, 1).fillRoundedRect(x, y, fw, 3, 1.5);
      g.fillStyle(f > 0.5 ? 0x9a2418 : f > 0.25 ? 0xc05a18 : 0xc89a30, 1).fillRect(x + 1, y + 2, fw - 2, 1);
    }
  }

  private playerRect(): Phaser.Geom.Rectangle {
    const pb = this.player.arcade;
    return new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height);
  }

  private updateProjectiles(): void {
    const p = this.player;
    const pr = this.playerRect();
    const cam = this.cameras.main;
    // the guard reaches a little in front of Rakan, so arrows are caught before they land
    const guard = new Phaser.Geom.Rectangle(pr.x - 6, pr.y - 4, pr.width + 12, pr.height + 4);
    for (const a of this.arrows.getChildren() as Arrow[]) {
      if (!a.active || a.stuck) continue;
      if (a.reflected) {
        if (!this.reflectedHit(a) && (a.x < cam.scrollX - 64 || a.x > cam.scrollX + GAME_W + 64)) a.destroy();
        continue;
      }
      if (this.gateBlocks(a.getBounds(), a.dir)) {
        a.destroy();
        continue;
      }
      if (this.now < p.veilUntil && Phaser.Geom.Intersects.RectangleToRectangle(guard, a.getBounds())) this.deflect(a, a.dir > 0 ? -1 : 1);
      else if (p.parrying && Phaser.Geom.Intersects.RectangleToRectangle(guard, a.getBounds())) this.parryProjectile(a);
      else if (Phaser.Geom.Intersects.RectangleToRectangle(pr, a.getBounds()) && p.hurt(a.damage, a.x - a.dir * 10)) a.destroy();
      else if (a.x < cam.scrollX - 64 || a.x > cam.scrollX + GAME_W + 64) a.destroy();
    }
    for (const f of this.fireballs.getChildren() as Fireball[]) {
      if (!f.active) continue;
      if (f.reflected) {
        this.reflectedHit(f);
        continue;
      }
      const fb = new Phaser.Geom.Rectangle(f.x - 4, f.y - 4, 8, 8);
      if (this.gateBlocks(fb, f.x > p.x ? -1 : 1)) {
        this.popFireball(f);
        continue;
      }
      if (this.now < p.veilUntil && Phaser.Geom.Intersects.RectangleToRectangle(guard, fb)) this.deflect(f, f.x > p.x ? 1 : -1);
      else if (p.parrying && Phaser.Geom.Intersects.RectangleToRectangle(guard, fb)) this.parryProjectile(f);
      else if (Phaser.Geom.Intersects.RectangleToRectangle(pr, fb) && p.hurt(f.damage, f.x)) f.destroy();
    }
    for (const j of this.javelins.getChildren() as Javelin[]) {
      if (!j.active) continue;
      if (!j.stuck && j.effect === 'blast') {
        for (const pot of this.pots) if (j.active && !pot.broken && Phaser.Geom.Intersects.RectangleToRectangle(j.getBounds(), pot.bounds())) this.javelinStick(j);
        if (!j.active) continue;
      }
      j.orient();
      const jb = j.getBounds();
      if (!j.stuck) {
        for (const e of this.enemies) {
          if (!e.alive || j.hitSet.has(e)) continue;
          const b = e.arcade;
          if (!Phaser.Geom.Intersects.RectangleToRectangle(jb, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
          j.hitSet.add(e);
          const hp = e.hp;
          const bonus = e.bonusDamage(j.damage);
          if (bonus.crit) {
            this.critFx(j.x, j.y);
            sfx('crit');
          }
          const killed = e.takeHit(bonus.damage, j.x - j.dir * 10, 140, 40, bonus.crit);
          if (e.hp < hp) this.addAsh(T.ashPerHit);
          this.feel.fx('spark', j.x, j.y + 8, j.dir);
          this.feel.impact(killed ? 'kill' : 'light');
          sfx('hit');
          if (j.effect === 'blast' && !j.special) {
            this.explode(j.x, j.y);
            p.addAmmo(1);
            j.destroy();
            break;
          }
          if (j.pierce-- <= 0) {
            j.stick();
            (j.body as Phaser.Physics.Arcade.Body).setAllowGravity(true);
            (j.body as Phaser.Physics.Arcade.Body).moves = true;
            j.stuck = false;
            (j.body as Phaser.Physics.Arcade.Body).setVelocity(-j.dir * 40, -80);
            j.pierce = -99;
          }
        }
        if (!j.active) continue; // an Ember Javelin exploded on a foe
        for (const l of this.levers) if (!l.pulled && Phaser.Geom.Intersects.RectangleToRectangle(jb, l.bounds())) this.pullLever(l);
        for (const pot of this.pots) if (!pot.broken && Phaser.Geom.Intersects.RectangleToRectangle(jb, pot.bounds())) this.breakPot(pot);
      }
      if (j.special) {
        // ember javelin (special): gone when it leaves the screen or hits a wall
        if (j.stuck || j.x < cam.scrollX - 64 || j.x > cam.scrollX + GAME_W + 64) {
          if (j.effect === 'blast') this.explode(j.x, j.y);
          j.destroy();
        }
        continue;
      }
      // walk over a thrown javelin to take it back
      if ((j.stuck || this.now - j.bornAt > 400) && Phaser.Geom.Intersects.RectangleToRectangle(pr, jb) && p.addAmmo(1)) {
        sfx('pickup');
        j.destroy();
        continue;
      }
      const far = j.x < cam.scrollX - 96 || j.x > cam.scrollX + GAME_W + 96;
      if (j.y > this.physics.world.bounds.bottom - 8 || (far && !j.stuck)) {
        p.addAmmo(1);
        j.destroy();
      }
    }
  }

  private updateCoins(): void {
    const p = this.player;
    const px = p.x;
    const py = p.y - 14;
    for (const c of this.coinsPlaced) {
      if (c.active && Math.abs(c.x - px) < 11 && Math.abs(c.y - py) < 18) {
        c.destroy();
        this.gold += ECONOMY.coinValue;
        this.collectFx(c.x, c.y);
      }
    }
    for (const c of this.looseCoins.getChildren() as LooseCoin[]) {
      if (!c.active) continue;
      const d = Phaser.Math.Distance.Between(c.x, c.y, px, py);
      if (this.now - c.bornAt > 250 && d < Math.max(56, this.companion?.magnetRadius ?? 0) && !p.dead) {
        (c.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
        this.physics.moveTo(c, px, py, 260);
      }
      if (this.now - c.bornAt > 150 && d < 12) {
        c.destroy();
        this.gold++;
        this.collectFx(c.x, c.y);
      }
    }
    for (const m of this.memories) {
      if (!m.active || Math.abs(m.x - px) > 14 || Math.abs(m.y - py) > 24) continue;
      m.destroy();
      if (!save.data.memories.includes(m.memory)) {
        save.data.memories.push(m.memory);
        save.save();
      }
      this.feel.burst('embers', m.x, m.y, 14);
      this.cameras.main.flash(120, 200, 160, 255);
      sfx('secret');
      const caption = (STORY.memories as Record<string, string>)[m.memory] ?? '';
      const ids = WORLD_MEMORIES.find((w) => w.includes(m.memory)) ?? MEMORY_IDS;
      const found = ids.filter((i) => save.data.memories.includes(i)).length;
      this.events.emit('inscription', `Memory ${found}/${MEMORY_COUNT}
${caption}`);
      this.time.delayedCall(5200, () => {
        if (this.shownTablet === null) this.events.emit('inscription', null);
      });
    }
    for (const h of this.hearts) {
      if (h.active && Math.abs(h.x - px) < 11 && Math.abs(h.y - py) < 18 && p.heal(T.heartHeal)) {
        this.feel.burst('embers', h.x, h.y, 8);
        sfx('heal');
        h.destroy();
      }
    }
  }

  private collectFx(x: number, y: number): void {
    this.feel.fx('collect', x, y + 8);
    sfx('coin');
  }

  private updateWorldChecks(dt: number): void {
    const p = this.player;
    const pb = p.arcade;
    const pr = this.playerRect();

    for (const n of this.npcs) {
      n.face(p.x);
      if (p.dead || this.talking || !n.near(p.x, p.y)) continue;
      if (!n.seen) this.startTalk(n);
      else if (this.now > n.barkAt) {
        n.barkAt = this.now + 9000;
        const bark = STORY.barks[Math.floor(Math.random() * STORY.barks.length)] ?? '';
        const t = this.add
          .text(n.x, n.feetY - 52, bark, { fontFamily: 'monospace', fontSize: '8px', color: '#E8D8FF', stroke: '#0E101C', strokeThickness: 3, align: 'center', wordWrap: { width: 140 } })
          .setOrigin(0.5, 1)
          .setDepth(DEPTH.fx + 4);
        this.tweens.add({ targets: t, y: t.y - 6, alpha: { from: 1, to: 0 }, delay: 2200, duration: 600, onComplete: () => t.destroy() });
      }
    }

    for (const s of this.spikes) {
      if (!p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, s)) {
        this.feel.burst('embers', p.x, pb.bottom, 10);
        p.fellIntoSpikes(this.lastSafe.x, this.lastSafe.y);
        this.cameras.main.flash(80, 190, 40, 30);
      }
      for (const e of this.enemies) {
        if (e.alive && !e.isBoss && Phaser.Geom.Intersects.RectangleToRectangle(e.getBounds(), s)) {
          e.lastHitByTrap = true;
          e.die();
        }
      }
    }
    // fell off the world (no pit floor): treat like spikes
    if (!p.dead && pb.top > this.physics.world.bounds.bottom - 70) p.fellIntoSpikes(this.lastSafe.x, this.lastSafe.y);
    for (const t of this.traps) {
      t.update(this.now);
      if (t.state !== 'up') continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(pr, t.rect)) p.hurt(T.trapDamage, p.x - p.facing * 4);
      this.trapEnemies(t.rect, T.trapEnemyDamage, t);
    }
    this.updateTraps(pr);
    for (const w of this.winds) {
      const on = w.z.update(this.now);
      w.fx.emitting = on;
      if (on && Phaser.Geom.Intersects.RectangleToRectangle(pr, w.z.rect) && p.mode !== 'dead') p.push(w.z.force * dt * (p.grounded ? 2.2 : 3));
    }
    if (p.grounded && p.mode === 'move') {
      const near = this.spikes.some((s) => p.x > s.x - 24 && p.x < s.right + 24);
      const onCrumble = (this.crumbles.getChildren() as Crumble[]).some((c) => p.x > c.x - 8 && p.x < c.x + 24 && Math.abs(pb.bottom - c.y) < 4);
      const sandy = this.sands.some((s) => p.x > s.rect.x - 20 && p.x < s.rect.right + 20);
      if (!near && !onCrumble && !sandy) this.lastSafe = { x: p.x, y: pb.bottom };
    }
    for (const c of this.checkpoints) {
      if (Math.abs(c.x - p.x) < 12 && Math.abs(c.y - pb.bottom) < 24 && c.light()) {
        this.respawnPoint = { x: c.x, y: c.y };
        p.health = p.maxHealth;
        p.refillAmmo();
        this.feel.burst('embers', c.x, c.y - 18, 18);
        sfx('checkpoint');
        this.toast('The oath remembers you.');
        this.emitHud(true);
      }
    }
    for (const s of this.shrines) {
      if (!s.taken && Math.abs(s.x - p.x) < 14 && Math.abs(s.y - pb.bottom) < 30) {
        s.taken = true;
        s.setFrame(1);
        if (s.weapon === 'sayf') {
          // the Shrine of the Oath (2-8) renews the oath: the forked sword he already carries grows stronger
          save.data.oathBlessed = true;
          save.save();
        }
        if (!save.hasWeapon(s.weapon)) {
          save.data.weapons.push(s.weapon);
          save.save();
        }
        p.equip(s.weapon);
        if (s.weapon === 'javelins') p.refillAmmo();
        this.feel.burst('embers', s.x, s.y - 16, 30);
        this.cameras.main.flash(150, 255, 200, 140);
        sfx('secret');
        services.platform.happytime();
        this.events.emit(
          'card',
          s.weapon === 'sayf' ? 'The Oath Renewed' : (WEAPONS[s.weapon]?.name ?? s.weapon),
          s.weapon === 'sayf' ? 'The Forked Sword is stronger: +20% damage.' : s.weapon === 'maul' ? 'Smash guards and stone.  Switch weapons: Q' : 'Throw: X.  Walk over thrown javelins to take them back.  Switch: Q',
        );
        if (s.weapon === 'sayf' && !save.data.story.includes('valley8_taken')) this.time.delayedCall(1400, () => this.beginTalk('valley8_taken'));
      }
    }
    let near: Tablet | null = null;
    for (const t of this.tablets) if (Math.abs(t.x - p.x) < 22 && Math.abs(t.y - p.y) < 40) near = t;
    if (near !== this.shownTablet) {
      this.shownTablet = near;
      this.events.emit('inscription', near ? keyHints(near.text) : null);
    }
    for (const f of this.fakeWalls) {
      const inside = Phaser.Geom.Intersects.RectangleToRectangle(pr, f.rect);
      const a = f.tiles[0]?.alpha ?? 1;
      const want = inside ? 0.25 : 1;
      if (Math.abs(a - want) > 0.01) for (const t of f.tiles) t.setAlpha(a + (want - a) * 0.25);
      // a hint: now and then a trickle of sand falls from the fake stone
      if (Math.random() < 0.012) this.feel.burst('sand', f.rect.x + Math.random() * f.rect.width, f.rect.bottom, 2);
    }
    for (const z of this.secretZones) {
      if (z.found || !Phaser.Geom.Intersects.RectangleToRectangle(pr, z.rect)) continue;
      z.found = true;
      sfx('secret');
      this.cameras.main.flash(120, 255, 200, 120);
      const n = this.secretZones.filter((q) => q.found).length;
      this.toast(`SECRET FOUND  ${n}/${this.secretZones.length}`);
      achieve(this, 'secret');
      this.emitHud(true);
    }
    for (const c of this.chests) {
      if (!c.opened && !p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, c.bounds())) this.openChest(c);
    }
    if (this.arenaZone && this.boss?.alive && !this.bossActive && Phaser.Geom.Intersects.RectangleToRectangle(pr, this.arenaZone)) {
      // the Warden wakes when you step into the arena
      this.boss.setActive(true);
    }
    if (this.exitZone && !this.exitLocked && Phaser.Geom.Intersects.RectangleToRectangle(pr, this.exitZone) && !this.boss?.alive) this.complete();
  }

  /** Traps hurt enemies too (each trap hits each enemy at most every 0.6 s). */
  private trapEnemies(rect: Phaser.Geom.Rectangle, damage: number, src: unknown, burn = false): void {
    for (const e of this.enemies) {
      if (!e.alive || e.isBoss) continue;
      const b = e.arcade;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
      let hits = this.trapHits.get(src);
      if (!hits) this.trapHits.set(src, (hits = new Map<Enemy, number>()));
      if (this.now - (hits.get(e) ?? -1e9) < 600) continue;
      hits.set(e, this.now);
      e.takeHit(damage, rect.centerX, 90, 160, true);
      e.lastHitByTrap = true;
      if (burn && e.alive) e.ignite(this.now);
      this.feel.burst('embers', b.center.x, b.center.y, 8);
      sfx('hit');
    }
  }

  private updateTraps(pr: Phaser.Geom.Rectangle): void {
    const p = this.player;
    // falling stones: anyone underneath sets them off
    for (const st of this.stones) {
      if (st.phase === 'idle') {
        const zone = st.triggerZone(160);
        let below = false;
        for (let yy = zone.y; yy < zone.bottom; yy += TILE) if (this.isSolidAt(st.x, yy)) { zone.height = yy - zone.y; break; }
        if (!p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, zone)) below = true;
        for (const e of this.enemies) if (e.alive && Phaser.Geom.Intersects.RectangleToRectangle(e.getBounds(), zone)) below = true;
        if (below) {
          st.phase = 'shake';
          st.stateAt = this.now;
          this.feel.burst('dust', st.x, st.y, 4);
          this.tweens.add({ targets: st, angle: { from: -6, to: 6 }, duration: 60, yoyo: true, repeat: 3 });
        }
      } else if (st.phase === 'shake' && this.now - st.stateAt > 420) {
        st.phase = 'fall';
        st.vy = 0;
        st.setAngle(0);
        st.release();
      } else if (st.phase === 'fall') {
        st.vy = Math.min(520, st.vy + 1100 * (1 / 60));
        st.y += st.vy / 60;
        const r = st.bounds();
        if (!p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, r)) p.hurt(T.stoneDamage, st.x);
        this.trapEnemies(r, T.stoneEnemyDamage, st);
        if (this.isSolidAt(st.x, r.bottom + 1) || st.y > this.physics.world.bounds.bottom) {
          st.phase = 'gone';
          st.stateAt = this.now;
          st.setAlpha(0);
          this.feel.burst('shards', st.x, r.bottom - 4, 12);
          this.feel.burst('dust', st.x, r.bottom, 8);
          this.feel.shake(T.shakeLight * 2, 160);
          sfx('stone');
          this.trapHits.delete(st);
        }
      } else if (st.phase === 'gone' && this.now - st.stateAt > 3500) st.reset();
    }
    // quicksand
    p.inSand = false;
    for (const sp of this.sands) {
      if (!p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, sp.rect)) {
        p.inSand = true;
        if (Math.random() < 0.2) this.feel.burst('sand', p.x, sp.rect.y, 1);
        if (pr.top > sp.rect.y + 3) {
          // swallowed: hurt and back to safe ground
          sfx('sink');
          p.fellIntoSpikes(this.lastSafe.x, this.lastSafe.y);
        }
      }
      for (const e of this.enemies) {
        if (!e.alive || e.isBoss || !e.arcade.allowGravity) continue;
        const b = e.arcade;
        if (!Phaser.Geom.Intersects.RectangleToRectangle(new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height), sp.rect)) continue;
        b.setVelocityX(b.velocity.x * 0.5);
        if (b.velocity.y > 18) b.setVelocityY(18);
        if (b.top > sp.rect.y + 2) {
          sfx('sink');
          this.feel.burst('sand', b.center.x, sp.rect.y, 10);
          e.lastHitByTrap = true;
          e.die();
        }
      }
    }
    // fire jets
    const cam = this.cameras.main;
    for (const j of this.jets) {
      if (j.update(this.now) && j.x > cam.scrollX - 32 && j.x < cam.scrollX + GAME_W + 32) sfx('flame');
      if (j.state !== 'fire') continue;
      if (!p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, j.rect)) p.hurt(T.trapDamage, j.x);
      this.trapEnemies(j.rect, T.trapEnemyDamage, j, true);
    }
    // enemies that fell out of the world are gone
    for (const e of this.enemies) if (e.alive && e.y > this.physics.world.bounds.bottom - 40) e.die();
  }

  /** Slow motion (Lion's Strike): everything on the scene's clock runs at `s` times the speed. */
  private setTimeScale(s: number): void {
    if (s === this.lionScale) return;
    this.lionScale = s;
    this.physics.world.timeScale = 1 / s;
    this.tweens.timeScale = s;
    this.anims.globalTimeScale = s;
    this.time.timeScale = s;
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    cam.scrollX -= this.pushOff.x; // undo last frame's push-in offset
    cam.scrollY -= this.pushOff.y;
    const p = this.player;
    const inp = this.controls.down;
    // look ahead in the facing direction
    this.camLead += (-p.facing * T.cameraLead - this.camLead) * Math.min(1, dt * 3);
    const grounded = p.grounded;
    this.camGroundT = grounded ? this.camGroundT + dt : 0;
    if (this.camSnap) {
      this.camFocusY = p.y;
      this.camPeek = 0;
    }
    // vertical dead zone: small jumps do not move the camera; leaving the zone drags it along,
    // and standing still settles the view on the floor
    const dy = p.y - this.camFocusY;
    const DZ = 26;
    if (Math.abs(dy) > DZ) this.camFocusY += (dy - Math.sign(dy) * DZ) * Math.min(1, dt * 9);
    else if (this.camGroundT > 0.15) this.camFocusY += dy * Math.min(1, dt * 3);
    // peek: hold up / down while standing still
    const idle = grounded && Math.abs(p.arcade.velocity.x) < 6 && !this.talking;
    this.camHold = idle && (inp.up || inp.down) ? this.camHold + dt : 0;
    const wantPeek = this.camHold > 0.3 ? (inp.down ? 58 : -54) : 0;
    this.camPeek += (wantPeek - this.camPeek) * Math.min(1, dt * 6);
    // dropping down a shaft: look below
    const vy = p.arcade.velocity.y;
    const fall = vy > 240 ? Math.min(44, (vy - 240) * 0.35) : 0;
    const tx = p.x - this.camLead - GAME_W / 2;
    const ty = this.camFocusY - CAM_DY + this.camPeek + fall - GAME_H / 2;
    const cc = this.cutCam;
    const k = this.camSnap || Math.abs(tx - cam.scrollX) > 420 || Math.abs(ty - cam.scrollY) > 300 ? 1 : Math.min(1, dt * 9);
    cam.scrollX += (tx - cam.scrollX) * k;
    cam.scrollY += (ty - cam.scrollY) * k;
    this.camSnap = false;
    if (cc) {
      // a cutscene directs the camera: centre its point at its zoom (the map edges still hold)
      cam.scrollX = Phaser.Math.Clamp(cc.x - GAME_W / (2 * cc.zoom), 0, Math.max(0, this.mapW * TILE - GAME_W / cc.zoom));
      cam.scrollY = Phaser.Math.Clamp(cc.y - GAME_H / (2 * cc.zoom), 0, Math.max(0, this.mapH * TILE - GAME_H / cc.zoom));
    }
    // camera bounds by hand: every camera is zoomed from its top-left (src/hd/render.ts), which
    // Phaser's own bounds do not support
    if (!cc) {
      cam.scrollX = Phaser.Math.Clamp(cam.scrollX, 0, Math.max(0, this.mapW * TILE - GAME_W));
      cam.scrollY = Phaser.Math.Clamp(cam.scrollY, 0, Math.max(0, this.mapH * TILE - GAME_H));
    }
    const prog = Phaser.Math.Clamp(cam.scrollY / Math.max(1, this.mapH * TILE - GAME_H), 0, 1);
    for (const l of this.bg) {
      l.s.tilePositionX = cam.scrollX * l.f;
      l.s.tilePositionY = Math.round(l.y0 * prog);
    }
    this.dust?.setPosition(cam.scrollX, cam.scrollY);
    // Lion's Strike push-in: zoom about Rakan (the offset is undone at the top of the next frame)
    const z = cc ? cc.zoom : this.lion.push;
    cam.setZoom(RENDER.scale * z);
    if (cc) this.pushOff.x = this.pushOff.y = 0;
    else if (z !== 1) {
      this.pushOff.x = (p.x - cam.scrollX) * (1 - 1 / z);
      this.pushOff.y = (p.y - 14 - cam.scrollY) * (1 - 1 / z);
    } else this.pushOff.x = this.pushOff.y = 0;
    cam.scrollX += this.pushOff.x;
    cam.scrollY += this.pushOff.y;
    this.updateLighting();
  }

  /** Underground levels are dark; Rakan, torches and braziers carry pools of light. Plus dark foreground silhouettes. */
  private setupLighting(): void {
    if (this.level.bg !== 'underground' && !this.level.night) return;
    if (!this.textures.exists('lightmask')) {
      const c = this.textures.createCanvas('lightmask', 128, 128);
      if (c) {
        const ctx = c.getContext();
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.45, 'rgba(255,255,255,0.7)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        c.refresh();
      }
    }
    this.dark = this.add.renderTexture(0, 0, GAME_W, GAME_H).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fx + 3);
    this.lightImg = this.make.image({ key: 'lightmask', add: false }).setOrigin(0.5);
    if (this.level.bg !== 'underground') return; // a night outdoors: a blue veil and lamp light, no cave silhouettes
    // foreground: dark silhouettes in front of the play field, moving a little faster than the camera
    const makeFg = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    makeFg('fg_col', 30, GAME_H, (g) => {
      g.fillRect(4, 0, 22, GAME_H);
      g.fillRect(0, 0, 30, 10);
      g.fillRect(0, GAME_H - 12, 30, 12);
    });
    makeFg('fg_cloth', 34, 130, (g) => {
      g.fillRect(0, 0, 34, 6);
      g.fillTriangle(3, 6, 31, 6, 17, 124);
      g.fillTriangle(0, 6, 14, 6, 4, 90);
    });
    makeFg('fg_chain', 8, 120, (g) => {
      for (let y = 0; y < 120; y += 10) g.fillRect(y % 20 ? 1 : 2, y, y % 20 ? 6 : 4, 8);
    });
    makeFg('fg_rock', 70, 46, (g) => {
      g.fillEllipse(35, 40, 66, 44);
      g.fillTriangle(10, 40, 24, 8, 36, 40);
    });
    const rnd = new Phaser.Math.RandomDataGenerator([this.level.id, 'fg']);
    const kinds = ['fg_col', 'fg_cloth', 'fg_chain', 'fg_rock', 'fg_cloth'];
    for (let cx = 300; cx < this.mapW * TILE; cx += rnd.between(480, 760)) {
      const key = rnd.pick(kinds);
      const sx = rnd.between(10, GAME_W - 30);
      const img = this.add.image(sx + 1.15 * cx, key === 'fg_col' || key === 'fg_rock' ? GAME_H : 0, key).setOrigin(0.5, key === 'fg_col' || key === 'fg_rock' ? 1 : 0);
      img.setScrollFactor(1.15, 0).setTint(0x08050e).setAlpha(0.88).setDepth(DEPTH.fx - 4);
      this.fgImgs.push(img);
      if (key === 'fg_cloth') this.tweens.add({ targets: img, angle: { from: -2, to: 2 }, duration: rnd.between(2400, 3600), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  private updateLighting(): void {
    const rt = this.dark;
    const img = this.lightImg;
    if (!rt || !img) return;
    const cam = this.cameras.main;
    const depth = Phaser.Math.Clamp(this.player.y / (this.mapH * TILE), 0, 1);
    rt.clear();
    if (this.level.veil !== undefined) rt.fill(0x060a1e, this.level.veil);
    else if (this.level.night) rt.fill(0x080c26, 0.46);
    else rt.fill(0x07050e, 0.5 + depth * 0.32);
    const flick = 1 + Math.sin(this.now / 140) * 0.03;
    const carve = (wx: number, wy: number, r: number): void => {
      const sx = wx - cam.scrollX;
      const sy = wy - cam.scrollY;
      if (sx < -r || sx > GAME_W + r || sy < -r || sy > GAME_H + r) return;
      img.setScale((r * 2) / 128);
      rt.erase(img, sx, sy);
    };
    carve(this.player.x, this.player.y - 18, (this.level.night ? 96 : 118) * flick);
    for (const l of this.lamps) carve(l.x, l.y, l.r * flick);
  }

  private updateArm(): void {
    const p = this.player;
    const x = p.x + p.facing * 8;
    const y = p.y - 19;
    const full = this.ash >= 100;
    // the old curse no longer glows on his arm: the glow and embers show only when the Resolve meter is full (Lion's Strike is ready)
    this.armGlow.setPosition(x, y).setVisible(!p.dead && full);
    this.armGlow.setAlpha(0.5 + Math.sin(this.now / 90) * 0.08).setScale(0.8);
    this.armEmbers.setPosition(x, y);
    this.armEmbers.frequency = 45;
    this.armEmbers.emitting = !p.dead && p.visible && full;
  }

  // ------------------------------------------------------------------ HUD / flow

  emitHud(force = false): void {
    const p = this.player;
    const w = p?.weapon;
    const s: HudState = {
      health: p?.health ?? T.maxHealth,
      maxHealth: p?.maxHealth ?? T.maxHealth,
      gold: this.gold + (this.run?.gold ?? 0),
      shards: this.shards + (this.run?.shards ?? 0),
      chests: [this.chests.filter((c) => c.opened).length, this.chests.length],
      secrets: [this.secretZones.filter((z) => z.found).length, this.secretZones.length],
      streak: this.run ? this.run.streak : null,
      ash: Math.floor(this.ash),
      weaponIcon: w?.icon ?? 0,
      weaponName: p ? version(p.weaponId).name : '',
      weaponTint: p ? version(p.weaponId).tint : 0xffffff,
      wave: this.wavesToClear ? this.wave : null,
      ammo: w?.ammo ? p.ammo : null,
      maxAmmo: p?.maxAmmo ?? 0,
      canSwap: save.data.weapons.length > 1,
      boss: this.boss && this.bossActive ? { name: this.boss.def.name, hp: Math.max(0, this.boss.hp), max: this.boss.def.hp } : null,
      dash: p ? Math.round(p.dashCharge() * 20) / 20 : 1,
      parry: p ? Math.round(p.parryCharge() * 20) / 20 : 1,
      special: p ? Math.round(p.specialCharge() * 20) / 20 : 1,
      specialName: w?.special?.name ?? '',
      slots: ([0, 1] as const).map((i) => {
        const id = save.data.slots[i];
        const a = id ? ABILITY_BY_ID[id] : undefined;
        if (!a) return { label: '', charge: 0 };
        return { label: a.name, charge: a.usesAsh ? Math.min(1, Math.floor(this.ash) / 100) : p ? Math.round(p.abilityCharge(i) * 20) / 20 : 1 };
      }),
      veil: !!p && this.now < p.veilUntil,
    };
    const key = JSON.stringify(s);
    if (!force && key === this.hudKey) return;
    this.hudKey = key;
    this.events.emit('hud', s);
  }

  private complete(): void {
    if (this.state === 'done') return;
    if (this.run) {
      this.roomCleared();
      return;
    }
    this.state = 'done';
    this.player.mode = 'dead';
    this.player.arcade.setVelocity(0, 0);
    this.player.play(rakanKey('rakan_idle'));
    sfx('win');
    services.ads.gameplayStop();
    const prog = save.level(this.level.id);
    const firstClear = !prog.done;
    const chestsRun = this.chests.filter((c) => c.opened).map((c) => c.index);
    const secretsRun = this.secretZones.filter((z) => z.found).map((z) => z.index);
    const perfect = chestsRun.length === this.chests.length && secretsRun.length === this.secretZones.length;
    const bonus =
      ECONOMY.clearBonusBase + this.levelIndex * ECONOMY.clearBonusPerLevel + (firstClear ? ECONOMY.firstClearBonus : 0) + (perfect ? ECONOMY.perfectBonus : 0);
    this.gold = Math.round((this.gold + bonus) * armorMult('gold'));
    prog.done = true;
    prog.chests = [...new Set([...prog.chests, ...chestsRun])];
    prog.secrets = [...new Set([...prog.secrets, ...secretsRun])];
    prog.bestTime = Math.min(prog.bestTime ?? Infinity, Math.floor(this.now));
    save.data.unlocked = Math.max(save.data.unlocked, Math.min(ALL_LEVELS.length - 1, this.levelIndex + 1));
    save.data.gold += this.gold;
    save.data.shards += this.shards;
    if (this.damageTaken === 0) achieve(this, 'flawless');
    if (perfect) achieve(this, 'perfect');
    if (LEVELS.every((l) => (save.data.levels[l.id]?.secrets.length ?? 0) >= 2)) achieve(this, 'allsecrets');
    save.save();
    const r: Results = {
      levelIndex: this.levelIndex,
      timeMs: this.now,
      gold: this.gold,
      shards: this.shards,
      deaths: this.deaths,
      bonus,
      chests: [chestsRun.length, this.chests.length],
      secrets: [secretsRun.length, this.secretZones.length],
      best: { chests: prog.chests.length, secrets: prog.secrets.length },
      firstClear,
    };
    this.time.delayedCall(700, () => {
      if (this.levelIndex === ALL_LEVELS.length - 1 && !save.data.cutscenes.includes('interlude')) {
        // the end of World 2: the Interlude (the light fades over the camp), then the results screen
        this.scene.stop('Hud');
        this.scene.start('Cutscene', { id: 'interlude', next: { scene: 'Results', data: r } });
        return;
      }
      this.scene.launch('Results', r);
      this.scene.pause();
    });
  }

  /** Trial of the Sands: a room is cleared. Bank the rewards, then straight into the next room. */
  private roomCleared(): void {
    const run = this.run!;
    this.state = 'done';
    run.streak++;
    const shards = ECONOMY.trialRoomShards + (run.streak % ECONOMY.trialStreakBonusEvery === 0 ? 1 : 0);
    const gold = Math.round(this.gold * armorMult('gold'));
    run.gold += gold;
    run.shards += shards + this.shards;
    save.data.gold += gold;
    save.data.shards += shards + this.shards;
    if (run.streak > save.data.bestStreak) save.data.bestStreak = run.streak;
    if (run.streak >= 5) achieve(this, 'streak5');
    save.save();
    sfx('waveClear');
    this.shardFx(this.player.x, this.player.y - 30, shards);
    this.events.emit('card', `ROOM ${run.streak} CLEARED`, `+${gold} gold   +${shards} shard${shards > 1 ? 's' : ''}`);
    this.player.arcade.setVelocity(0, 0);
    this.cameras.main.fadeOut(900, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.stop('Hud');
      this.scene.restart({ trial: run });
    });
  }

  /** The run ends when Rakan falls (and is not revived): the rewards are already banked. */
  private endTrial(): void {
    const run = this.run!;
    this.state = 'done';
    this.waveLive = false;
    services.ads.gameplayStop();
    const best = save.data.bestStreak;
    const newBest = run.streak > 0 && run.streak >= best;
    save.save();
    sfx(newBest ? 'win' : 'checkpoint');
    const r: Results = {
      levelIndex: -1,
      timeMs: this.now,
      gold: run.gold,
      shards: run.shards,
      deaths: 1,
      bonus: 0,
      chests: [0, 0],
      secrets: [0, 0],
      best: { chests: 0, secrets: 0 },
      firstClear: false,
      trial: { streak: run.streak, best, newBest },
    };
    this.time.delayedCall(900, () => {
      this.scene.launch('Results', r);
      this.scene.pause();
    });
  }

  pauseGame(fromBlur: boolean): void {
    if (this.state !== 'play' || !this.scene.isActive()) return;
    this.controls.reset();
    // CrazyGames: gameplayStop on every break, but NOT on focus change.
    if (!fromBlur) services.ads.gameplayStop();
    this.events.emit('paused', true, fromBlur);
    this.scene.pause();
  }

  resumeGame(fromBlur: boolean): void {
    this.scene.resume();
    this.events.emit('paused', false, fromBlur);
    if (!fromBlur) services.ads.gameplayStart();
  }

  quitToMap(): void {
    services.ads.gameplayStop();
    playMusic('menu');
    this.scene.stop('Hud');
    this.scene.start('LevelSelect');
  }
}
