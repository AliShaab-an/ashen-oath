import Phaser from 'phaser';
import {
  ASH,
  COLORS,
  CRACKED_WALL_TILE,
  DEPTH,
  GAME_HEIGHT,
  GAME_WIDTH,
  PLAYER,
  WORLD_GRAVITY,
} from '../config/constants';
import { getEnemy, getLevel, hexColor, mapKey } from '../data';
import { BACKGROUND_LAYERS } from '../data/assets';
import {
  Chest,
  Checkpoint,
  Coin,
  Gate,
  JavelinPickup,
  LevelExit,
  Switch,
} from '../entities/Pickups';
import { Player } from '../entities/Player';
import { Projectile, type ProjectileConfig } from '../entities/Projectile';
import type { Enemy } from '../entities/enemies/Enemy';
import { createEnemy } from '../entities/enemies/registry';
import { InputSystem } from '../systems/InputSystem';
import { Juice } from '../systems/Juice';
import { services } from '../systems/services';
import type { WeaponDef } from '../weapons/types';

export interface GameSceneData {
  levelId: string;
}

/** Everything the HUD needs; emitted on the 'hud' scene event. */
export interface HudState {
  health: number;
  maxHealth: number;
  coins: number;
  mapCoins: number;
  totalMapCoins: number;
  weaponName: string;
  weaponColor: number;
  secretFound: boolean;
  ash: number;
  ashMax: number;
  ammo?: { count: number; max: number };
}

type RunState = 'playing' | 'dead' | 'won';
type Props = Record<string, unknown>;

/** Reads Tiled custom properties (array form from JSON maps) into a plain object. */
function readProps(raw: unknown): Props {
  const out: Props = {};
  if (Array.isArray(raw)) {
    for (const p of raw as { name: string; value: unknown }[]) out[p.name] = p.value;
  } else if (raw && typeof raw === 'object') Object.assign(out, raw);
  return out;
}

/**
 * The level scene: builds the Tiled map, spawns entities from the object layer, wires physics
 * and owns run state (gold, ash, stars, checkpoints, win/lose). The HUD + touch controls live
 * in UIScene which runs in parallel.
 *
 * All entities are positioned by their FEET (sprite origin = bottom).
 */
export class GameScene extends Phaser.Scene {
  /** Gameplay clock in ms. Advances only while not paused / frozen by hit-stop. */
  gameTime = 0;
  player!: Player;
  inputSystem!: InputSystem;
  juice!: Juice;
  ground!: Phaser.Tilemaps.TilemapLayer;
  levelId = '';

  private enemies!: Phaser.GameObjects.Group;
  private playerShots!: Phaser.GameObjects.Group;
  private enemyShots!: Phaser.GameObjects.Group;
  private javelinPickups!: Phaser.GameObjects.Group;
  private gates!: Phaser.GameObjects.Group;
  private parallax: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  private secretCover?: Phaser.Tilemaps.TilemapLayer;
  private secretZone?: Phaser.Geom.Rectangle;

  private coins = 0;
  private mapCoins = 0;
  private totalMapCoins = 0;
  private secretFound = false;
  private ash = 0;
  private runState: RunState = 'playing';
  private paused = false;
  private reviveUsed = false;
  private frozenUntil = 0;
  private respawnX = 0;
  private respawnFeetY = 0;
  private mapHeightPx = 0;

  constructor() {
    super('Game');
  }

  get ashFull(): boolean {
    return this.ash >= ASH.max;
  }

  init(data: GameSceneData): void {
    this.levelId = data.levelId;
    // Scene instances are reused on restart, so reset every piece of run state here.
    this.gameTime = 0;
    this.coins = 0;
    this.mapCoins = 0;
    this.totalMapCoins = 0;
    this.secretFound = false;
    this.runState = 'playing';
    this.paused = false;
    this.reviveUsed = false;
    this.frozenUntil = 0;
    this.secretCover = undefined;
    this.secretZone = undefined;
    this.parallax = [];
    // "Blessing of the Oath" (rewarded ad) starts the level with a full ash meter.
    this.ash = services.blessing ? ASH.max : 0;
    services.blessing = false;
  }

  create(): void {
    const level = getLevel(this.levelId);
    this.inputSystem = new InputSystem(this);
    this.juice = new Juice(this);
    this.enemies = this.add.group();
    this.playerShots = this.add.group();
    this.enemyShots = this.add.group();
    this.javelinPickups = this.add.group();
    this.gates = this.add.group();

    // ---- parallax desert background ----
    for (const layer of BACKGROUND_LAYERS) {
      const sprite = this.add
        .tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, layer.key)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(DEPTH.background);
      this.parallax.push({ sprite, factor: layer.scroll });
    }

    // ---- map ----
    const map = this.make.tilemap({ key: mapKey(level.map) });
    const tileset = map.addTilesetImage('tiles', 'tiles');
    if (!tileset) throw new Error('Tileset "tiles" missing: name it "tiles" in Tiled');
    const mapProps = readProps(map.properties);
    this.cameras.main.setBackgroundColor(String(mapProps.background ?? '#6fbad2'));

    const ground = map.createLayer('ground', tileset);
    if (!ground) throw new Error('Tiled map needs a tile layer named "ground"');
    this.ground = ground.setDepth(DEPTH.tiles);
    this.ground.setCollisionByExclusion([-1]);
    this.secretCover = map.createLayer('secret_cover', tileset)?.setDepth(DEPTH.secretCover);

    this.mapHeightPx = map.heightInPixels;
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    // Left/right/top walls but an open bottom so pits are actually pits.
    this.physics.world.setBoundsCollision(true, true, true, false);
    this.physics.world.gravity.y = WORLD_GRAVITY;

    // ---- entities from the object layer ----
    const pickups = {
      coins: [] as Coin[],
      checkpoints: [] as Checkpoint[],
      chests: [] as Chest[],
      switches: [] as Switch[],
    };
    let exit: LevelExit | undefined;
    let spawn = { x: 32, bottom: 100 };
    const pendingEnemies: { id: string; x: number; bottom: number }[] = [];

    for (const o of map.getObjectLayer('objects')?.objects ?? []) {
      const w = o.width ?? 0;
      const h = o.height ?? 0;
      const cx = (o.x ?? 0) + w / 2;
      const cy = (o.y ?? 0) + h / 2;
      const bottom = (o.y ?? 0) + h;
      const props = readProps(o.properties);
      switch (o.type) {
        case 'player_spawn':
          spawn = { x: cx, bottom };
          break;
        case 'coin':
          pickups.coins.push(new Coin(this, cx, cy));
          break;
        case 'checkpoint':
          pickups.checkpoints.push(new Checkpoint(this, cx, bottom));
          break;
        case 'chest':
          pickups.chests.push(
            new Chest(
              this,
              cx,
              bottom,
              typeof props.weapon === 'string' ? props.weapon : undefined,
              Number(props.coins ?? 0),
            ),
          );
          break;
        case 'exit':
          exit = new LevelExit(this, cx, bottom);
          break;
        case 'secret':
          this.secretZone = new Phaser.Geom.Rectangle(o.x ?? 0, o.y ?? 0, w, h);
          break;
        case 'switch':
          pickups.switches.push(new Switch(this, cx, bottom, String(props.group ?? '')));
          break;
        case 'gate':
          this.gates.add(new Gate(this, cx, cy, w, h, String(props.group ?? '')));
          break;
        case 'enemy':
          pendingEnemies.push({ id: String(props.enemy ?? o.name), x: cx, bottom });
          break;
        default:
          break;
      }
    }
    this.totalMapCoins = pickups.coins.length;
    this.respawnX = spawn.x;
    this.respawnFeetY = spawn.bottom;

    this.player = new Player(
      this,
      spawn.x,
      spawn.bottom,
      this.inputSystem,
      services.save.data.unlockedWeapons,
    );
    this.player.setCollideWorldBounds(true);

    for (const e of pendingEnemies) {
      this.enemies.add(createEnemy(this, e.x, e.bottom, getEnemy(e.id)));
    }

    this.setupCollisions(pickups, exit);

    // ---- camera ----
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true, 0.12, 0.12, 0, 10);
    cam.setRoundPixels(true);
    cam.fadeIn(250);

    // Ambient curse embers drifting up the screen.
    this.juice.startAmbient();
    this.juice.startArmEmbers(this.player);

    // ---- pause + lifecycle ----
    const pauseKey = (): void => this.pauseGame();
    this.input.keyboard?.on('keydown-P', pauseKey);
    this.input.keyboard?.on('keydown-ESC', pauseKey);

    this.scene.launch('UI');
    services.ads.gameplayStart();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop('UI');
    });
  }

  private setupCollisions(
    pickups: { coins: Coin[]; checkpoints: Checkpoint[]; chests: Chest[]; switches: Switch[] },
    exit: LevelExit | undefined,
  ): void {
    const p = this.physics;
    p.add.collider(this.player, this.ground);
    p.add.collider(this.enemies, this.ground);
    p.add.collider(this.javelinPickups, this.ground);
    p.add.collider(this.playerShots, this.ground, (shot) => this.killShot(shot as Projectile));
    p.add.collider(this.enemyShots, this.ground, (shot) => (shot as Projectile).destroy());
    p.add.collider(this.player, this.gates);
    p.add.collider(this.enemies, this.gates);
    p.add.collider(this.playerShots, this.gates, (shot) => this.killShot(shot as Projectile));

    // Contact damage.
    p.add.overlap(this.player, this.enemies, (_pl, e) => {
      const enemy = e as Enemy;
      if (enemy.ai === 'dead') return;
      this.player.takeDamage(enemy.def.contactDamage, enemy.x);
    });

    // Thrown weapons hit enemies.
    p.add.overlap(this.playerShots, this.enemies, (s, e) => {
      const shot = s as Projectile;
      const enemy = e as Enemy;
      if (enemy.ai === 'dead' || shot.hitList.has(enemy)) return;
      shot.hitList.add(enemy);
      const vx = (shot.body as Phaser.Physics.Arcade.Body).velocity.x;
      enemy.takeDamage(
        shot.cfg.damage,
        shot.x - Math.sign(vx) * 10,
        shot.cfg.knockback,
        shot.cfg.staggerMs,
      );
      this.juice.hitFx('spark', shot.x, shot.y, vx < 0 ? -1 : 1);
      this.juice.spark(shot.x, shot.y, undefined, 3, 60);
      this.juice.hitStop(shot.cfg.hitStopMs ?? 40);
      this.juice.shake(shot.cfg.shakeIntensity ?? 0.004, shot.cfg.shakeMs ?? 80);
      services.audio.play('hit');
      if (shot.pierceLeft > 0) shot.pierceLeft--;
      else this.killShot(shot);
    });

    // Thrown weapons hit switches.
    p.add.overlap(this.playerShots, this.add.group(pickups.switches), (s, sw) => {
      const shot = s as Projectile;
      const lever = sw as unknown as Switch;
      if (!shot.cfg.hitsSwitches) return;
      if (lever.activate()) this.openGates(lever.group);
      this.killShot(shot);
    });

    // Enemy shots hit the player.
    p.add.overlap(this.player, this.enemyShots, (_pl, s) => {
      const shot = s as Projectile;
      if (this.player.takeDamage(shot.cfg.damage, shot.x)) shot.destroy();
    });

    p.add.overlap(this.player, pickups.coins, (_pl, c) => this.collectCoin(c as Coin));
    p.add.overlap(this.player, pickups.checkpoints, (_pl, c) =>
      this.activateCheckpoint(c as Checkpoint),
    );
    p.add.overlap(this.player, pickups.chests, (_pl, c) => this.openChest(c as Chest));
    p.add.overlap(this.player, this.javelinPickups, (_pl, j) => {
      const pickup = j as JavelinPickup;
      if (!pickup.active) return;
      if (this.player.addAmmo(String(pickup.getData('weapon')))) {
        pickup.destroy();
        services.audio.play('switch');
      }
    });
    if (exit) p.add.overlap(this.player, exit, () => this.completeLevel());
  }

  // ------------------------------------------------------------------ public API used by entities

  enemyList(): Enemy[] {
    return this.enemies.getChildren() as Enemy[];
  }

  /** True if the tile at this world position blocks movement. */
  isSolidAt(x: number, y: number): boolean {
    const tile = this.ground.getTileAtWorldXY(x, y);
    return !!tile && tile.collides;
  }

  spawnProjectile(x: number, y: number, vx: number, vy: number, cfg: ProjectileConfig): void {
    const shot = new Projectile(this, x, y, vx, vy, cfg);
    (cfg.owner === 'player' ? this.playerShots : this.enemyShots).add(shot);
  }

  /** Ends a player shot. Thrown weapons leave a pickup behind so the ammo can be recovered. */
  killShot(shot: Projectile): void {
    if (!shot.active) return;
    const weaponId = shot.cfg.recoverable;
    if (weaponId) {
      const body = shot.body as Phaser.Physics.Arcade.Body;
      const back = -Math.sign(body.velocity.x) || 1;
      const pickup = new JavelinPickup(this, shot.x + back * 6, shot.y - 4, shot.rotation);
      pickup.setData('weapon', weaponId);
      this.javelinPickups.add(pickup);
    }
    shot.destroy();
  }

  /** Hit-stop: freeze the simulation briefly. */
  freeze(ms: number): void {
    const until = this.time.now + ms;
    if (until <= this.frozenUntil) return;
    this.frozenUntil = until;
    this.physics.world.pause();
  }

  /** Called by the player when a melee swing connects. */
  onPlayerHit(w: WeaponDef): void {
    this.juice.hitStop(w.hitStopMs);
    this.juice.shake(w.shakeIntensity, w.shakeMs);
    services.audio.play('hit');
  }

  /** Destroys cracked-wall tiles inside a world-space rectangle (Stone Maul). */
  breakWallsIn(rect: Phaser.Geom.Rectangle): boolean {
    const tiles = this.ground.getTilesWithinWorldXY(rect.x, rect.y, rect.width, rect.height, {
      isNotEmpty: true,
    });
    let broken = 0;
    for (const t of tiles) {
      if (t.index !== CRACKED_WALL_TILE) continue;
      const cx = t.getCenterX();
      const cy = t.getCenterY();
      this.ground.removeTileAt(t.x, t.y);
      this.juice.hitFx('dust', cx, cy);
      broken++;
    }
    if (broken > 0) {
      services.audio.play('swingHeavy');
      this.juice.shake(0.015, 200);
    }
    return broken > 0;
  }

  onEnemyKilled(enemy: Enemy): void {
    const n = enemy.def.coinDrop;
    if (n > 0) {
      this.coins += n;
      this.juice.floatText(enemy.x, enemy.y - enemy.def.height - 4, `+${n}`, '#ffd23f');
    }
    const wasFull = this.ashFull;
    this.ash = Math.min(ASH.max, this.ash + enemy.def.ashValue);
    if (!wasFull && this.ashFull)
      this.juice.floatText(this.player.x, this.player.y - 36, 'ASH READY!', '#ff9a5c');
    this.juice.spark(enemy.x, enemy.y - enemy.def.height / 2, undefined, 12, 110);
    this.emitHud();
  }

  /** Ash Strike: spends the full meter for a large burst around the player. */
  triggerAshStrike(): void {
    if (!this.ashFull) return;
    const cx = this.player.x;
    const cy = this.player.y - 10;
    const fx = this.add.sprite(cx, cy, 'fx_ash_burst').setDepth(DEPTH.fx);
    fx.play('ash_strike');
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());

    for (const e of this.enemyList()) {
      if (e.ai === 'dead') continue;
      const d = Phaser.Math.Distance.Between(cx, cy, e.x, e.y - e.def.height / 2);
      if (d <= ASH.radius) e.takeDamage(ASH.damage, cx, ASH.knockback, ASH.staggerMs);
    }
    for (const s of this.enemyShots.getChildren() as Projectile[]) {
      if (Phaser.Math.Distance.Between(cx, cy, s.x, s.y) <= ASH.radius) s.destroy();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.juice.spark(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, undefined, 1, 120);
    }
    this.ash = 0;
    services.audio.play('ash');
    this.juice.shake(0.022, 350);
    this.juice.hitStop(120);
    this.emitHud();
  }

  onPlayerDied(): void {
    this.runState = 'dead';
    services.ads.gameplayStop();
    services.audio.play('lose');
    this.time.delayedCall(1300, () => {
      if (this.runState !== 'dead') return;
      this.scene.launch('GameOver', { levelId: this.levelId, canRevive: !this.reviveUsed });
      this.scene.pause();
    });
  }

  emitHud(): void {
    const hud: HudState = {
      health: this.player?.health ?? PLAYER.maxHealth,
      maxHealth: PLAYER.maxHealth,
      coins: this.coins,
      mapCoins: this.mapCoins,
      totalMapCoins: this.totalMapCoins,
      weaponName: this.player?.weapon.name ?? '',
      weaponColor: this.player ? hexColor(this.player.weapon.color) : 0xffffff,
      secretFound: this.secretFound,
      ash: this.ash,
      ashMax: ASH.max,
      ammo: this.player?.currentAmmo,
    };
    this.events.emit('hud', hud);
  }

  // ------------------------------------------------------------------ pause / revive

  pauseGame(): void {
    if (this.paused || this.runState !== 'playing' || !this.scene.isActive()) return;
    this.paused = true;
    this.inputSystem.reset();
    services.ads.gameplayStop();
    this.scene.launch('Pause', { levelId: this.levelId });
    this.scene.pause();
  }

  resumeGame(): void {
    this.paused = false;
    this.scene.resume();
    services.ads.gameplayStart();
  }

  /** Continue after a rewarded ad ("Rise Again"): back at the last checkpoint with some health. */
  revive(): void {
    this.reviveUsed = true;
    this.runState = 'playing';
    this.player.respawn(this.respawnX, this.respawnFeetY, PLAYER.reviveHealth, 2000);
    this.scene.resume();
    services.ads.gameplayStart();
  }

  // ------------------------------------------------------------------ pickups & objectives

  private collectCoin(coin: Coin): void {
    if (!coin.active) return;
    coin.destroy();
    this.coins++;
    this.mapCoins++;
    services.audio.play('coin');
    this.juice.sparkle(coin.x, coin.y);
    this.emitHud();
  }

  private activateCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    this.respawnX = cp.spawnX;
    this.respawnFeetY = cp.spawnY;
    this.player.refillAmmo();
    services.audio.play('checkpoint');
    this.juice.floatText(cp.x, cp.y - 20, 'Checkpoint', '#4be37a');
    this.emitHud();
  }

  private openChest(chest: Chest): void {
    if (!chest.open()) return;
    services.audio.play('chest');
    if (chest.coins > 0) {
      this.coins += chest.coins;
      this.juice.floatText(chest.x, chest.y - 12, `+${chest.coins} gold`, '#ffd23f');
    }
    if (chest.weaponId) {
      const isNew = services.save.unlockWeapon(chest.weaponId);
      this.player.unlockWeapon(chest.weaponId);
      if (isNew) this.juice.floatText(chest.x, chest.y - 26, 'New weapon!', '#7bed9f');
    }
    this.juice.spark(chest.x, chest.y - 4, COLORS.gold, 10, 90);
    this.emitHud();
  }

  private openGates(group: string): void {
    services.audio.play('chest');
    this.juice.floatText(this.player.x, this.player.y - 36, 'Gate opened', '#7bed9f');
    for (const g of this.gates.getChildren() as Gate[]) if (g.group === group) g.open(this);
  }

  private discoverSecret(): void {
    this.secretFound = true;
    services.audio.play('secret');
    this.juice.floatText(this.player.x, this.player.y - 36, 'Secret found!', '#ffd23f');
    if (this.secretCover) {
      this.tweens.add({ targets: this.secretCover, alpha: 0, duration: 500 });
    }
    this.emitHud();
  }

  private completeLevel(): void {
    if (this.runState !== 'playing') return;
    this.runState = 'won';
    services.ads.gameplayStop();
    services.audio.play('win');
    const result = {
      completed: true,
      allCoins: this.totalMapCoins > 0 && this.mapCoins >= this.totalMapCoins,
      secret: this.secretFound,
    };
    services.save.completeLevel(this.levelId, result, this.coins);
    this.scene.launch('LevelComplete', {
      levelId: this.levelId,
      coins: this.coins,
      mapCoins: this.mapCoins,
      totalMapCoins: this.totalMapCoins,
      stars: result,
    });
    this.scene.pause();
  }

  // ------------------------------------------------------------------ frame loop

  override update(_time: number, delta: number): void {
    if (this.runState === 'won') return;

    if (this.frozenUntil > 0) {
      if (this.time.now < this.frozenUntil) return;
      this.frozenUntil = 0;
      this.physics.world.resume();
    }
    this.gameTime += delta;
    this.inputSystem.update();
    this.juice.updateArm(this.player.facing, !this.player.dead);

    if (this.runState === 'playing') {
      this.player.tick(delta);
      for (const e of this.enemyList()) e.tick();
    }
    for (const s of this.playerShots.getChildren() as Projectile[]) s.tick();
    for (const s of this.enemyShots.getChildren() as Projectile[]) s.tick();
    for (const j of this.javelinPickups.getChildren() as JavelinPickup[]) {
      if (j.y > this.mapHeightPx + 32) j.destroy();
    }

    const scrollX = this.cameras.main.scrollX;
    for (const l of this.parallax) l.sprite.tilePositionX = scrollX * l.factor;

    if (this.runState !== 'playing') return;

    if (!this.secretFound && this.secretZone && this.player.active) {
      if (Phaser.Geom.Rectangle.Contains(this.secretZone, this.player.x, this.player.y - 10)) {
        this.discoverSecret();
      }
    }

    // Fell into a pit.
    if (this.player.y > this.mapHeightPx + 24) {
      this.player.takeDamage(PLAYER.pitDamage, this.player.x, true);
      if (!this.player.dead) {
        this.player.respawn(this.respawnX, this.respawnFeetY, this.player.health, 1500);
      }
    }
  }
}
