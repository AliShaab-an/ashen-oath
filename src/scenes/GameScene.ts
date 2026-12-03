import Phaser from 'phaser';
import { services } from '../ads/services';
import { T } from '../config/tuning';
import { Debug } from '../core/Debug';
import { DEPTH, GAME_H, GAME_W, TILE } from '../core/depth';
import { Feel } from '../core/Feel';
import { Input } from '../core/Input';
import { sfx } from '../core/Sfx';
import { enemyDef, LEVELS, type AttackDef } from '../data';
import { BACKGROUND } from '../data/assets';
import { createEnemy, type Enemy, type EnemyWorld } from '../entities/Enemy';
import { Player, type World } from '../entities/Player';
import { Arrow, Checkpoint, Coin, LooseCoin, Pot, Tablet, torch } from '../entities/Props';

const CRACKED = 4;

export interface HudState {
  health: number;
  maxHealth: number;
  coins: number;
  totalCoins: number;
  gold: number;
  star: boolean;
}

export interface Results {
  timeMs: number;
  coins: number;
  totalCoins: number;
  gold: number;
  star: boolean;
  deaths: number;
}

type Prop = { [k: string]: string | number };

export class GameScene extends Phaser.Scene implements World, EnemyWorld {
  now = 0;
  controls!: Input;
  feel!: Feel;
  player!: Player;
  debug!: Debug;

  private levelId = 'tomb1';
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private enemies: Enemy[] = [];
  private arrows!: Phaser.Physics.Arcade.Group;
  private looseCoins!: Phaser.Physics.Arcade.Group;
  private coinsPlaced: Coin[] = [];
  private pots: Pot[] = [];
  private checkpoints: Checkpoint[] = [];
  private tablets: Tablet[] = [];
  private spikes: Phaser.Geom.Rectangle[] = [];
  private bg: { s: Phaser.GameObjects.TileSprite; f: number }[] = [];
  private star?: Phaser.GameObjects.Image;
  private secretZone?: Phaser.Geom.Rectangle;
  private exitZone?: Phaser.Geom.Rectangle;
  private armGlow!: Phaser.GameObjects.Image;
  private armEmbers!: Phaser.GameObjects.Particles.ParticleEmitter;
  private respawnPoint = { x: 0, y: 0 };
  private lastSafe = { x: 0, y: 0 };
  private frozenUntil = 0;
  private frozen = false;
  private state: 'play' | 'dying' | 'done' = 'play';
  private camLead = 0;
  private shownTablet: Tablet | null = null;
  private hudKey = '';
  // run stats
  private coins = 0;
  private totalCoins = 0;
  private gold = 0;
  private starFound = false;
  private secretFound = false;
  private deaths = 0;

  constructor() {
    super('Game');
  }

  init(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? 'tomb1';
    this.now = 0;
    this.enemies = [];
    this.coinsPlaced = [];
    this.pots = [];
    this.checkpoints = [];
    this.tablets = [];
    this.spikes = [];
    this.bg = [];
    this.star = undefined;
    this.secretZone = undefined;
    this.exitZone = undefined;
    this.frozenUntil = 0;
    this.frozen = false;
    this.state = 'play';
    this.camLead = 0;
    this.shownTablet = null;
    this.hudKey = '';
    this.coins = 0;
    this.gold = 0;
    this.starFound = false;
    this.secretFound = false;
    this.deaths = 0;
  }

  create(): void {
    const level = LEVELS.find((l) => l.id === this.levelId) ?? LEVELS[0]!;
    this.physics.world.gravity.y = T.gravity;
    this.controls = new Input(this);
    this.feel = new Feel(this);

    // ---- background (tomb parallax, screen space)
    for (const l of BACKGROUND) {
      const s = this.add.tileSprite(0, 0, GAME_W, GAME_H, l.key).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.bg);
      s.tilePositionY = 170;
      this.bg.push({ s, f: l.f });
    }

    // ---- map
    const map = this.make.tilemap({ key: level.id });
    const ts = map.addTilesetImage('tiles', 'tiles');
    if (!ts) throw new Error('tileset "tiles" missing in map');
    const ground = map.createLayer('ground', ts, 0, 0);
    if (!ground) throw new Error('layer "ground" missing in map');
    this.ground = ground.setDepth(DEPTH.tiles);
    this.ground.setCollisionByExclusion([-1, 0]);
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels + 64);

    this.arrows = this.physics.add.group({ allowGravity: false });
    this.looseCoins = this.physics.add.group();

    // ---- objects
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
        case 'coin':
          this.coinsPlaced.push(new Coin(this, x, y - 8));
          break;
        case 'pot':
          this.pots.push(new Pot(this, x, y));
          break;
        case 'checkpoint':
          this.checkpoints.push(new Checkpoint(this, x, y));
          break;
        case 'inscription':
          this.tablets.push(new Tablet(this, x, y, String(props.text ?? '')));
          break;
        case 'torch':
          torch(this, x, y);
          break;
        case 'spikes':
          this.spikes.push(new Phaser.Geom.Rectangle(x, y - TILE, w, TILE + 8));
          for (let sx = x; sx < x + w; sx += 32) {
            this.add.image(sx + 16, y, 'spikes', 13).setOrigin(0.5, 1).setDepth(DEPTH.props).setCrop(0, 0, Math.min(32, x + w - sx), 32);
          }
          break;
        case 'enemy': {
          const id = String(props.enemy);
          this.enemies.push(createEnemy(this, this, id, x, y, enemyDef(id)));
          break;
        }
        case 'star':
          this.star = this.add.image(x, y - 10, 'icon_star').setDepth(DEPTH.props);
          this.tweens.add({ targets: this.star, y: y - 13, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          break;
        case 'secret':
          this.secretZone = new Phaser.Geom.Rectangle(x, y, w, h);
          break;
        case 'exit':
          this.add.image(x, y, 'door').setOrigin(0.5, 1).setDepth(DEPTH.deco);
          this.exitZone = new Phaser.Geom.Rectangle(x - 8, y - 40, 16, 40);
          break;
      }
    }
    this.totalCoins = this.coinsPlaced.length;

    // ---- player
    this.player = new Player(this, this, spawn.x, spawn.y);
    this.respawnPoint = { ...spawn };
    this.lastSafe = { ...spawn };
    this.setupArm();

    // ---- physics
    this.physics.add.collider(this.player, this.ground);
    for (const e of this.enemies) this.physics.add.collider(e, this.ground);
    this.physics.add.collider(this.looseCoins, this.ground);
    this.physics.add.collider(this.arrows, this.ground, (a) => (a as Arrow).stick());

    // ---- camera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true, T.cameraLerp, T.cameraLerp, 0, 10);
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#0E101C');
    cam.fadeIn(300, 14, 16, 28);

    this.startAmbient();

    // ---- HUD, debug, pause
    this.scene.launch('Hud');
    this.debug = new Debug(this);
    const kb = this.input.keyboard;
    kb?.on('keydown-BACKTICK', () => this.debug.toggle());
    kb?.on('keydown-P', () => this.pauseGame());
    kb?.on('keydown-ESC', () => this.pauseGame());
    const onBlur = (): void => this.pauseGame();
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, onBlur);
      this.debug.destroy();
      this.scene.stop('Hud');
    });
    services.ads.gameplayStart();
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
    const sand = this.add.particles(0, 0, 'particles', {
      frame: [0, 0, 1, 6],
      x: { min: 0, max: GAME_W },
      y: { min: 0, max: GAME_H },
      lifespan: { min: 3500, max: 6500 },
      speedX: { min: 8, max: 26 },
      speedY: { min: 2, max: 10 },
      alpha: { start: 0.6, end: 0 },
      frequency: 160,
    });
    sand.setScrollFactor(0).setDepth(DEPTH.fx);
    const embers = this.add.particles(0, 0, 'particles', {
      frame: [3, 5, 3],
      x: { min: 0, max: GAME_W },
      y: { min: GAME_H * 0.5, max: GAME_H + 4 },
      lifespan: { min: 2500, max: 5000 },
      speedX: { min: -6, max: 10 },
      speedY: { min: -26, max: -10 },
      alpha: { start: 0.8, end: 0 },
      frequency: 500,
    });
    embers.setScrollFactor(0).setDepth(DEPTH.fx);
  }

  // ------------------------------------------------------------------ World API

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

  isSolidAt(x: number, y: number): boolean {
    const t = this.ground.getTileAtWorldXY(x, y);
    return !!t && t.collides;
  }

  /** Fires an arrow at (tx, ty), with the angle capped so it stays readable and dodgeable. */
  spawnArrow(x: number, y: number, tx: number, ty: number, speed: number, damage: number): void {
    const dir = tx >= x ? 1 : -1;
    const maxA = Phaser.Math.DegToRad(35);
    const ang = Phaser.Math.Clamp(Math.atan2(ty - y, Math.abs(tx - x)), -maxA, maxA);
    const vx = Math.cos(ang) * speed * dir;
    const vy = Math.sin(ang) * speed;
    const a = new Arrow(this, x, y, vx, vy, damage);
    this.arrows.add(a);
    const b = a.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false);
    b.setVelocity(vx, vy);
  }

  playerAttack(rect: Phaser.Geom.Rectangle, a: AttackDef, facing: 1 | -1, hitSet: Set<unknown>): number {
    let hits = 0;
    let killed = false;
    for (const e of this.enemies) {
      if (!e.alive || hitSet.has(e)) continue;
      const b = e.arcade;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) continue;
      hitSet.add(e);
      hits++;
      const hx = Phaser.Math.Clamp(e.x - facing * 4, rect.x, rect.right);
      const hy = Math.max(rect.y, b.y + 6);
      if (e.takeHit(a.damage, this.player.x, a.knockback, a.launch)) killed = true;
      this.feel.fx('spark', hx, hy + 10, facing);
      this.feel.burst('embers', hx, hy + 4, a.impact === 'heavy' ? 10 : 5);
    }
    if (hits > 0) {
      this.feel.impact(killed ? 'kill' : a.impact);
      sfx(a.impact === 'heavy' ? 'hitHeavy' : 'hit');
    }
    // pots
    for (const p of this.pots) {
      if (p.broken || hitSet.has(p) || !Phaser.Geom.Intersects.RectangleToRectangle(rect, p.bounds())) continue;
      hitSet.add(p);
      this.breakPot(p);
    }
    // arrows can be cut out of the air
    for (const ar of this.arrows.getChildren() as Arrow[]) {
      if (ar.stuck || !ar.active || !Phaser.Geom.Intersects.RectangleToRectangle(rect, ar.getBounds())) continue;
      this.feel.fx('spark', ar.x, ar.y + 8, facing);
      this.feel.hitStop(35);
      sfx('deflect');
      ar.destroy();
    }
    if (a.breaksWalls) this.breakWalls(rect);
    return hits;
  }

  private breakPot(p: Pot): void {
    p.broken = true;
    this.feel.burst('shards', p.x, p.y - 6, 10);
    this.feel.burst('dust', p.x, p.y - 2, 4);
    this.feel.shake(T.shakeLight, 80);
    sfx('pot');
    const n = Phaser.Math.Between(1, 3);
    for (let i = 0; i < n; i++) this.looseCoins.add(new LooseCoin(this, p.x, p.y - 8, this.now));
    p.destroy();
  }

  /** Combo finisher on brittle cracked stone: the whole connected crack collapses. */
  private breakWalls(rect: Phaser.Geom.Rectangle): void {
    const tiles = this.ground.getTilesWithinWorldXY(rect.x, rect.y, rect.width, rect.height);
    const start = tiles.filter((t) => t.index === CRACKED);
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
      this.feel.burst('sand', cx, cy, 8);
      this.feel.burst('dust', cx, cy, 4);
    }
    this.feel.hitStop(T.hitStopHeavy);
    this.feel.shake(T.shakeHeavy * 1.3, 260);
    sfx('wallBreak');
  }

  onEnemyKilled(e: Enemy): void {
    for (let i = 0; i < e.def.coins; i++) this.looseCoins.add(new LooseCoin(this, e.x, e.y - 12, this.now));
    this.feel.burst('embers', e.x, e.y - 14, 12);
  }

  onPlayerDeath(): void {
    if (this.state !== 'play') return;
    this.state = 'dying';
    this.deaths++;
    this.feel.burst('embers', this.player.x, this.player.y - 14, 24);
    this.feel.shake(T.shakeHeavy, 260);
    // Back in the fight in under a second: short beat, fast fade, respawn, fade in.
    this.time.delayedCall(Math.max(100, T.respawnMs - 300), () => {
      this.cameras.main.fadeOut(150, 14, 16, 28);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.player.respawn(this.respawnPoint.x, this.respawnPoint.y);
        for (const e of this.enemies) e.reset();
        for (const a of this.arrows.getChildren()) a.destroy();
        this.lastSafe = { ...this.respawnPoint };
        this.cameras.main.fadeIn(150, 14, 16, 28);
        this.state = 'play';
        this.emitHud(true);
      });
    });
  }

  // ------------------------------------------------------------------ frame loop

  override update(_t: number, delta: number): void {
    if (this.frozen) {
      if (this.time.now < this.frozenUntil) return;
      this.frozen = false;
      this.physics.world.resume();
      this.anims.resumeAll();
    }
    const dt = Math.min(delta, 50) / 1000;
    this.now += delta;
    this.physics.world.gravity.y = T.gravity;
    this.controls.update(this.now);

    this.player.tick(dt);
    for (const e of this.enemies) e.tick();
    this.updateArrows();
    this.updateCoins();
    if (this.state === 'play') this.updateWorldChecks();
    this.updateCamera(dt);
    this.updateArm();
    this.debug.draw(this.player, this.enemies);
    this.emitHud();
  }

  private updateArrows(): void {
    const p = this.player;
    const pb = p.arcade;
    const pr = new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height);
    for (const a of this.arrows.getChildren() as Arrow[]) {
      if (!a.active || a.stuck) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(pr, a.getBounds())) {
        if (p.hurt(a.damage, a.x - a.dir * 10)) a.destroy();
      }
      const cam = this.cameras.main;
      if (a.x < cam.scrollX - 64 || a.x > cam.scrollX + GAME_W + 64) a.destroy();
    }
  }

  private updateCoins(): void {
    const p = this.player;
    const px = p.x;
    const py = p.y - 14;
    for (const c of this.coinsPlaced) {
      if (!c.active) continue;
      if (Math.abs(c.x - px) < 11 && Math.abs(c.y - py) < 18) {
        c.destroy();
        this.coins++;
        this.gold++;
        this.collectFx(c.x, c.y);
      }
    }
    for (const c of this.looseCoins.getChildren() as LooseCoin[]) {
      if (!c.active) continue;
      const d = Phaser.Math.Distance.Between(c.x, c.y, px, py);
      if (this.now - c.bornAt > 250 && d < 56 && !p.dead) {
        const b = c.body as Phaser.Physics.Arcade.Body;
        b.setAllowGravity(false);
        this.physics.moveTo(c, px, py, 260);
      }
      if (this.now - c.bornAt > 150 && d < 12) {
        c.destroy();
        this.gold++;
        this.collectFx(c.x, c.y);
      }
    }
  }

  private collectFx(x: number, y: number): void {
    this.feel.fx('collect', x, y + 8);
    sfx('coin');
  }

  private updateWorldChecks(): void {
    const p = this.player;
    const pb = p.arcade;
    const pr = new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height);

    // spikes (player and enemies)
    for (const s of this.spikes) {
      if (!p.dead && Phaser.Geom.Intersects.RectangleToRectangle(pr, s)) {
        this.feel.burst('embers', p.x, pb.bottom, 10);
        p.fellIntoSpikes(this.lastSafe.x, this.lastSafe.y);
        this.cameras.main.flash(80, 190, 40, 30);
      }
      for (const e of this.enemies) {
        if (e.alive && Phaser.Geom.Intersects.RectangleToRectangle(e.getBounds(), s)) e.die();
      }
    }
    // remember the last safe footing (away from spike pits)
    if (p.grounded && p.mode === 'move') {
      const near = this.spikes.some((s) => p.x > s.x - 24 && p.x < s.right + 24);
      if (!near) this.lastSafe = { x: p.x, y: pb.bottom };
    }
    // checkpoints
    for (const c of this.checkpoints) {
      if (Math.abs(c.x - p.x) < 12 && Math.abs(c.y - pb.bottom) < 24 && c.light()) {
        this.respawnPoint = { x: c.x, y: c.y };
        p.health = T.maxHealth;
        this.feel.burst('embers', c.x, c.y - 18, 18);
        sfx('checkpoint');
        this.events.emit('toast', 'The oath remembers you.');
        this.emitHud(true);
      }
    }
    // inscriptions
    let near: Tablet | null = null;
    for (const t of this.tablets) if (Math.abs(t.x - p.x) < 22 && Math.abs(t.y - p.y) < 40) near = t;
    if (near !== this.shownTablet) {
      this.shownTablet = near;
      this.events.emit('inscription', near ? near.text : null);
    }
    // secret chamber + star
    if (this.secretZone && !this.secretFound && Phaser.Geom.Intersects.RectangleToRectangle(pr, this.secretZone)) {
      this.secretFound = true;
      sfx('secret');
      this.events.emit('toast', 'A forgotten chamber.');
    }
    if (this.star?.active && Math.abs(this.star.x - p.x) < 12 && Math.abs(this.star.y - (p.y - 14)) < 20) {
      this.feel.fx('collect', this.star.x, this.star.y + 8);
      this.feel.burst('embers', this.star.x, this.star.y, 14);
      this.star.destroy();
      this.starFound = true;
      sfx('secret');
      this.emitHud(true);
    }
    // exit
    if (this.exitZone && Phaser.Geom.Intersects.RectangleToRectangle(pr, this.exitZone)) this.complete();
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const target = -this.player.facing * T.cameraLead;
    this.camLead += (target - this.camLead) * Math.min(1, dt * 3);
    cam.setFollowOffset(this.camLead, 10);
    cam.setLerp(T.cameraLerp, T.cameraLerp);
    for (const l of this.bg) {
      l.s.tilePositionX = cam.scrollX * l.f;
      l.s.tilePositionY = 170 + cam.scrollY * l.f * 0.5;
    }
  }

  private updateArm(): void {
    const p = this.player;
    const x = p.x + p.facing * 7;
    const y = p.y - 17;
    this.armGlow.setPosition(x, y).setVisible(!p.dead);
    this.armGlow.setAlpha(0.28 + Math.sin(this.now / 160) * 0.08);
    this.armEmbers.setPosition(x, y);
    this.armEmbers.emitting = !p.dead && p.visible;
  }

  // ------------------------------------------------------------------ HUD / flow

  emitHud(force = false): void {
    const s: HudState = {
      health: this.player?.health ?? T.maxHealth,
      maxHealth: T.maxHealth,
      coins: this.coins,
      totalCoins: this.totalCoins,
      gold: this.gold,
      star: this.starFound,
    };
    const key = JSON.stringify(s);
    if (!force && key === this.hudKey) return;
    this.hudKey = key;
    this.events.emit('hud', s);
  }

  private complete(): void {
    if (this.state !== 'play') return;
    this.state = 'done';
    this.player.mode = 'dead'; // locks input; no death anim
    this.player.arcade.setVelocity(0, 0);
    this.player.play('rakan_idle');
    sfx('win');
    services.ads.gameplayStop();
    const r: Results = {
      timeMs: this.now,
      coins: this.coins,
      totalCoins: this.totalCoins,
      gold: this.gold,
      star: this.starFound,
      deaths: this.deaths,
    };
    this.events.emit('complete', r);
  }

  pauseGame(): void {
    if (this.state === 'done' || !this.scene.isActive()) return;
    this.controls.reset();
    services.ads.gameplayStop();
    this.events.emit('paused', true);
    this.scene.pause();
  }

  resumeGame(): void {
    this.scene.resume();
    this.events.emit('paused', false);
    services.ads.gameplayStart();
  }
}
