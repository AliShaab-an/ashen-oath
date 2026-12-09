import Phaser from 'phaser';
import { DEPTH } from '../core/depth';

/** Placed coin (counts toward the level's "all coins" star). */
export class Coin extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'coin', 0);
    scene.add.existing(this);
    this.setDepth(DEPTH.props);
    this.play({ key: 'coin_spin', startFrame: Phaser.Math.Between(0, 3) });
    // gentle bob so coins read as pickups
    scene.tweens.add({ targets: this, y: y - 2, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}

/** Gold that pops out of pots and enemies: bounces, then gets pulled toward the player. */
export class LooseCoin extends Phaser.Physics.Arcade.Sprite {
  readonly bornAt: number;
  constructor(scene: Phaser.Scene, x: number, y: number, now: number) {
    super(scene, x, y, 'coin', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.props + 1);
    this.play('coin_spin');
    this.bornAt = now;
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.setSize(8, 8);
    b.setBounce(0.45, 0.45);
    b.setDragX(80);
    b.setVelocity(Phaser.Math.Between(-70, 70), Phaser.Math.Between(-190, -120));
  }
}

export class Pot extends Phaser.GameObjects.Image {
  broken = false;
  /** About one in three is a wooden crate instead of a clay pot (it splinters instead of cracking). */
  readonly wood: boolean;
  constructor(scene: Phaser.Scene, x: number, feetY: number) {
    const wood = Math.floor(x / 16) % 3 === 0 && scene.textures.exists('crate');
    super(scene, x, feetY, wood ? 'crate' : 'pot');
    this.wood = wood;
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(DEPTH.props);
  }
  bounds(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 6, this.y - 13, 12, 13);
  }
}

export class Checkpoint extends Phaser.GameObjects.Sprite {
  lit = false;
  constructor(scene: Phaser.Scene, x: number, feetY: number) {
    super(scene, x, feetY, 'stele', 0);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(DEPTH.deco);
  }
  light(): boolean {
    if (this.lit) return false;
    this.lit = true;
    this.play('stele_lit');
    return true;
  }
}

/** Carved inscription: the story, told by the walls. */
export class Tablet extends Phaser.GameObjects.Image {
  constructor(scene: Phaser.Scene, x: number, feetY: number, readonly text: string) {
    super(scene, x, feetY - 14, 'tablet');
    scene.add.existing(this);
    this.setDepth(DEPTH.deco);
  }
}

/** Wall torch + a flickering additive glow (light in the dark tomb). */
export function torch(scene: Phaser.Scene, x: number, y: number): void {
  scene.add.sprite(x, y, 'torch').setDepth(DEPTH.deco).play({ key: 'torch_burn', startFrame: Phaser.Math.Between(0, 3) });
  const glow = scene.add.image(x, y - 4, 'glow').setDepth(DEPTH.deco - 1).setBlendMode(Phaser.BlendModes.ADD);
  glow.setTint(0xff8a3c).setAlpha(0.45).setScale(1.25);
  scene.tweens.add({
    targets: glow,
    alpha: { from: 0.32, to: 0.5 },
    scale: { from: 1.5, to: 1.7 },
    duration: 180,
    yoyo: true,
    repeat: -1,
    ease: 'Stepped',
    easeParams: [3],
  });
}

export class Arrow extends Phaser.Physics.Arcade.Image {
  stuck = false;
  /** Knocked back by a parry / attack: now it hurts enemies, not Rakan. */
  reflected = false;
  dir: 1 | -1;
  constructor(scene: Phaser.Scene, x: number, y: number, readonly vx: number, readonly vy: number, readonly damage: number) {
    super(scene, x, y, 'arrow');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.dir = vx < 0 ? -1 : 1;
    // art points right: rotate to the flight angle
    this.setDepth(DEPTH.projectiles).setRotation(Math.atan2(vy, vx));
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false);
    b.setSize(6, 6);
  }
  /** Sends the arrow back the way it came, faster. */
  reflect(speedMult: number, dir: 1 | -1, aim?: { x: number; y: number }): void {
    const b = this.body as Phaser.Physics.Arcade.Body;
    const speed = b.velocity.length() * speedMult;
    let vx = Math.abs(b.velocity.x) * speedMult * dir;
    let vy = -b.velocity.y * speedMult * 0.5;
    if (aim) {
      // flies straight back at the enemy it was aimed at
      const ang = Math.atan2(aim.y - this.y, aim.x - this.x);
      vx = Math.cos(ang) * speed;
      vy = Math.sin(ang) * speed;
    }
    b.setVelocity(vx, vy);
    this.dir = vx < 0 ? -1 : 1;
    this.reflected = true;
    this.setRotation(Math.atan2(vy, vx)).setTint(0xffc060);
  }
  stick(): void {
    if (this.stuck) return;
    this.stuck = true;
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.stop();
    b.enable = false;
    this.scene.tweens.add({ targets: this, alpha: 0, delay: 600, duration: 300, onComplete: () => this.destroy() });
  }
}

// ============================================================================ Phase 2 objects

/** Thrown Oath Javelin: flies in a slight arc, pierces one enemy, sticks into walls and floors,
 *  then lies there until Rakan walks over it (the ammo comes back). */
export class Javelin extends Phaser.Physics.Arcade.Image {
  stuck = false;
  pierce = 1;
  /** Weapon variant effect (blast / storm). */
  effect: import('../data/catalog').VariantEffect = 'none';
  /** Piercing Throw (weapon special): never picked up as ammo. */
  special = false;
  readonly hitSet = new Set<unknown>();
  readonly bornAt: number;
  constructor(scene: Phaser.Scene, x: number, y: number, readonly dir: 1 | -1, readonly damage: number, now: number) {
    super(scene, x, y, 'javelin');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.bornAt = now;
    this.setDepth(DEPTH.projectiles).setFlipX(dir < 0);
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.setSize(14, 4);
    b.setAllowGravity(true);
    b.setGravityY(-880); // world gravity 1000 -> 120 effective: an almost straight throw
    b.setVelocity(dir * 340, -20);
  }
  /** Keeps the art pointing along the flight path. */
  orient(): void {
    if (this.stuck) return;
    const b = this.body as Phaser.Physics.Arcade.Body;
    this.setRotation(Math.atan2(b.velocity.y, Math.abs(b.velocity.x)) * this.dir);
  }
  stick(): void {
    if (this.stuck) return;
    this.stuck = true;
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.stop();
    b.setAllowGravity(false);
    b.moves = false;
  }
}

export class Fireball extends Phaser.Physics.Arcade.Image {
  /** Knocked back: now it burns enemies. */
  reflected = false;
  reflect(speedMult: number, dir: 1 | -1): void {
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.setVelocity(Math.max(120, Math.abs(b.velocity.x)) * speedMult * dir, 0);
    this.setFlipX(b.velocity.x < 0);
    this.reflected = true;
    this.setTint(0xffe080);
  }
  constructor(scene: Phaser.Scene, x: number, y: number, vx: number, vy: number, readonly damage: number, readonly grounded: boolean) {
    super(scene, x, y, 'fireball');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.projectiles);
    this.setFlipX(vx < 0);
    if (vy > 0) this.setRotation(Math.PI / 2);
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false);
    b.setSize(8, 8);
    b.setVelocity(vx, vy);
  }
}

export class Lever extends Phaser.GameObjects.Sprite {
  pulled = false;
  constructor(scene: Phaser.Scene, x: number, feetY: number, readonly group: string) {
    super(scene, x, feetY, 'lever', 0);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(DEPTH.props);
  }
  bounds(): Phaser.Geom.Rectangle {
    // generous target: anything near the handle or its base pulls it
    return new Phaser.Geom.Rectangle(this.x - 10, this.y - 28, 20, 32);
  }
  pull(): boolean {
    if (this.pulled) return false;
    this.pulled = true;
    this.setFrame(1);
    return true;
  }
}

/** Iron gate: a solid block until its group's lever is pulled (also used to seal the boss arena). */
export class Gate extends Phaser.GameObjects.TileSprite {
  isOpen = false;
  private readonly baseY: number;
  constructor(scene: Phaser.Scene, x: number, y: number, h: number, readonly group: string) {
    super(scene, x, y, 16, h, 'gate');
    this.baseY = y;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setOrigin(0, 0).setDepth(DEPTH.props);
    (this.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  }
  open(instant = false): void {
    if (this.isOpen) return;
    this.isOpen = true;
    (this.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.scene.tweens.killTweensOf(this);
    const to = { y: this.baseY - this.height + 4, alpha: 0.35 };
    if (instant) this.setPosition(this.x, to.y).setAlpha(to.alpha);
    else this.scene.tweens.add({ targets: this, ...to, duration: 500, ease: 'Quad.in' });
  }
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.scene.tweens.killTweensOf(this);
    this.setPosition(this.x, this.baseY).setAlpha(1);
    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.enable = true;
    body.updateFromGameObject();
    this.scene.cameras.main.shake(200, 0.006);
  }
}

/** Sandstone block that cracks and falls a moment after you stand on it, then returns. */
export class Crumble extends Phaser.Physics.Arcade.Image {
  triggeredAt = -1;
  gone = false;
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'crumble', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setOrigin(0, 0).setDepth(DEPTH.tiles + 1);
    (this.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  }
}

export class Shrine extends Phaser.GameObjects.Sprite {
  taken = false;
  constructor(scene: Phaser.Scene, x: number, feetY: number, readonly weapon: string, owned: boolean) {
    super(scene, x, feetY, `shrine_${weapon}`, owned ? 1 : 0);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(DEPTH.props);
    this.taken = owned;
  }
}

/** The keepsakes hidden in the secret areas, three per world (ids = story.json `memories`; the art frame is the index here). */
export const MEMORY_IDS = ['boy_shield', 'sword_shard', 'trench_earth', 'arrowhead_fort', 'water_cup', 'gate_splinter'] as const;
/** Memories per world: World 1 keeps the first three, World 2 the last three. */
export const WORLD_MEMORIES: (readonly string[])[] = [MEMORY_IDS.slice(0, 3), MEMORY_IDS.slice(3)];
export const MEMORY_COUNT = 3;

/** A small glowing keepsake: bobs in an ember halo until Rakan picks it up. */
export class Memory extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene, x: number, y: number, readonly memory: string) {
    super(scene, x, y, 'memories', Math.max(0, MEMORY_IDS.indexOf(memory as (typeof MEMORY_IDS)[number])));
    scene.add.existing(this);
    this.setDepth(DEPTH.props + 1);
    const halo = scene.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xc8a0ff).setAlpha(0.5).setScale(0.9).setDepth(DEPTH.props);
    scene.tweens.add({ targets: [this, halo], y: y - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    scene.tweens.add({ targets: halo, alpha: 0.25, duration: 500, yoyo: true, repeat: -1 });
    this.once(Phaser.GameObjects.Events.DESTROY, () => halo.destroy());
  }
}

export class HeartPickup extends Phaser.GameObjects.Image {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'heart');
    scene.add.existing(this);
    this.setDepth(DEPTH.props);
    scene.tweens.add({ targets: this, y: y - 3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}

/** Retracting floor spikes: down -> warning (half up, shaking) -> up (hurts) on a fixed cycle. */
export class SpikeTrap {
  readonly sprites: Phaser.GameObjects.Image[] = [];
  readonly rect: Phaser.Geom.Rectangle;
  state: 'down' | 'warn' | 'up' = 'down';
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, readonly offset: number) {
    this.rect = new Phaser.Geom.Rectangle(x + 2, y - 10, w - 4, 10);
    for (let sx = x; sx < x + w; sx += 16) {
      this.sprites.push(scene.add.image(sx + 8, y, 'spikes', 0).setOrigin(0.5, 1).setDepth(DEPTH.props).setCrop(8, 0, 16, 32));
    }
  }
  /** Cycle: 1600 down, 450 warning, 1100 up. */
  update(now: number): void {
    const t = (now + this.offset) % 3150;
    const s = t < 1600 ? 'down' : t < 2050 ? 'warn' : 'up';
    if (s === this.state) return;
    this.state = s;
    const frame = s === 'down' ? 0 : s === 'warn' ? 5 : 13;
    for (const sp of this.sprites) sp.setFrame(frame).setCrop(8, 0, 16, 32);
  }
}

/** Sandstorm gust zone: pushes Rakan sideways while active; shows sand streaks. */
export class WindZone {
  active = false;
  constructor(readonly rect: Phaser.Geom.Rectangle, readonly force: number, readonly period: number, readonly offset: number) {}
  update(now: number): boolean {
    this.active = (now + this.offset) % this.period < this.period * 0.55;
    return this.active;
  }
}

// ============================================================================ Phase 2 traps
// Every trap here hurts enemies as well as Rakan: lure foes into them.

/** Draws the small trap textures once (no files needed). */
export function makeTrapTextures(scene: Phaser.Scene): void {
  const tx = scene.textures;
  if (!tx.exists('trap_stone')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x3a2a24).fillRect(0, 0, 16, 14);
    g.fillStyle(0x8a6a4c).fillRect(1, 1, 14, 11);
    g.fillStyle(0xb08a60).fillRect(2, 2, 11, 3);
    g.fillStyle(0x5a4234).fillRect(3, 7, 4, 1).fillRect(9, 9, 4, 1).fillRect(7, 5, 1, 4);
    g.fillStyle(0x2a1e1a).fillRect(4, 12, 8, 2);
    g.generateTexture('trap_stone', 16, 14);
    g.destroy();
  }
  if (!tx.exists('trap_chain')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x6e6a7a).fillRect(1, 0, 2, 3).fillRect(1, 5, 2, 3);
    g.fillStyle(0x3a3848).fillRect(0, 3, 4, 2);
    g.generateTexture('trap_chain', 4, 8);
    g.destroy();
  }
  if (!tx.exists('trap_sand')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xc8965a).fillRect(0, 0, 16, 16);
    g.fillStyle(0xe0b070).fillRect(0, 0, 16, 2);
    const dots: [number, number, number][] = [
      [2, 4, 0xa87a48], [9, 6, 0xa87a48], [5, 10, 0xb88a50], [12, 12, 0xa87a48], [14, 3, 0xd8a868], [7, 14, 0xa07040], [1, 13, 0xd8a868],
    ];
    for (const [x, y, c] of dots) g.fillStyle(c).fillRect(x, y, 2, 1);
    g.generateTexture('trap_sand', 16, 16);
    g.destroy();
  }
  if (!tx.exists('trap_jet')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x1c1a24).fillRect(0, 2, 14, 6);
    g.fillStyle(0x6e5a48).fillRect(1, 3, 12, 4);
    g.fillStyle(0xb08048).fillRect(1, 3, 12, 1);
    g.fillStyle(0x0e0c10).fillRect(4, 0, 6, 4);
    g.fillStyle(0xbe281e).fillRect(5, 1, 4, 2);
    g.generateTexture('trap_jet', 14, 8);
    g.destroy();
  }
}

/** A stone hanging from a chain. Anyone walking underneath: it shakes, then drops and shatters. */
export class FallingStone extends Phaser.GameObjects.Image {
  phase: 'idle' | 'shake' | 'fall' | 'gone' = 'idle';
  vy = 0;
  stateAt = 0;
  readonly home: { x: number; y: number };
  private chain: Phaser.GameObjects.TileSprite;
  constructor(scene: Phaser.Scene, x: number, y: number, ceilingY: number) {
    super(scene, x, y, 'trap_stone');
    scene.add.existing(this);
    this.setOrigin(0.5, 0).setDepth(DEPTH.props);
    this.home = { x, y };
    const len = Math.max(0, y - ceilingY);
    this.chain = scene.add.tileSprite(x, ceilingY, 4, Math.max(1, len), 'trap_chain').setOrigin(0.5, 0).setDepth(DEPTH.props - 1);
    this.chain.setVisible(len > 0);
  }
  bounds(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 7, this.y + 2, 14, 12);
  }
  /** The column under the stone where walking triggers it. */
  triggerZone(depth: number): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 14, this.y + 14, 28, depth);
  }
  reset(): void {
    this.phase = 'idle';
    this.vy = 0;
    this.setPosition(this.home.x, this.home.y).setAlpha(0).setAngle(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 400 });
    this.chain.setVisible(true);
  }
  release(): void {
    this.chain.setVisible(false);
  }
}

/** Quicksand: whoever stands in it is slowed and sinks; sinking all the way hurts (enemies die). */
export class SandPit {
  readonly rect: Phaser.Geom.Rectangle;
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number) {
    this.rect = new Phaser.Geom.Rectangle(x, y, w, h);
    scene.add.tileSprite(x, y, w, h, 'trap_sand').setOrigin(0).setDepth(DEPTH.props + 2).setAlpha(0.92);
    const fx = scene.add.particles(0, 0, 'particles', {
      frame: [0, 1, 7],
      x: { min: x, max: x + w },
      y: { min: y - 1, max: y + 2 },
      lifespan: { min: 400, max: 900 },
      speedY: { min: -14, max: -4 },
      speedX: { min: -6, max: 6 },
      alpha: { start: 0.8, end: 0 },
      frequency: Math.max(60, 600 - w * 4),
    });
    fx.setDepth(DEPTH.props + 3);
  }
}

/** A nozzle in the floor: sputters (warning), then a column of fire. */
export class FireJet {
  state: 'idle' | 'warn' | 'fire' = 'idle';
  readonly rect: Phaser.Geom.Rectangle;
  readonly flame: Phaser.GameObjects.Particles.ParticleEmitter;
  readonly glow: Phaser.GameObjects.Image;
  readonly hitAt = new Map<unknown, number>();
  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, readonly height: number, readonly period: number, readonly offset: number) {
    this.rect = new Phaser.Geom.Rectangle(x - 6, y - height, 12, height);
    scene.add.image(x, y, 'trap_jet').setOrigin(0.5, 1).setDepth(DEPTH.props + 1);
    this.flame = scene.add.particles(x, y - 4, 'particles', {
      frame: [3, 3, 4, 5],
      lifespan: { min: 260, max: 420 },
      speedY: { min: -height * 2.6, max: -height * 3.4 },
      speedX: { min: -14, max: 14 },
      scale: { start: 1.6, end: 0.6 },
      alpha: { start: 1, end: 0 },
      frequency: 12,
      emitting: false,
    });
    this.flame.setDepth(DEPTH.fx);
    this.glow = scene.add.image(x, y - height / 2, 'glow').setTint(0xff6e28).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.glow);
    this.glow.setScale(0.5, height / 40).setAlpha(0);
  }
  /** Cycle (period ms): idle, 550 ms warning, 950 ms of fire. Returns true when the fire starts. */
  update(now: number): boolean {
    const t = (now + this.offset) % this.period;
    const s: FireJet['state'] = t < this.period - 1500 ? 'idle' : t < this.period - 950 ? 'warn' : 'fire';
    if (s === this.state) {
      if (s === 'warn' && Math.random() < 0.35) this.flame.explode(1, this.x, this.y - 4);
      return false;
    }
    this.state = s;
    this.flame.emitting = s === 'fire';
    this.glow.setAlpha(s === 'fire' ? 0.55 : 0);
    return s === 'fire';
  }
}

// ============================================================================ chests (Phase 6)

/** Draws chest frames: 0 closed, 1 open, 2 secret (gilded) closed, 3 secret open. */
export function makeChestTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('chest')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const draw = (ox: number, open: boolean, gold: boolean): void => {
    const wood = gold ? 0x5a2a6a : 0x6a4026;
    const woodHi = gold ? 0x8a4aa0 : 0x9a6236;
    const band = gold ? 0xffc060 : 0xb08048;
    g.fillStyle(0x1a1018).fillRect(ox + 1, 5, 14, 9);
    g.fillStyle(wood).fillRect(ox + 2, 6, 12, 7);
    g.fillStyle(woodHi).fillRect(ox + 2, 6, 12, 1);
    g.fillStyle(band).fillRect(ox + 2, 9, 12, 1).fillRect(ox + 4, 6, 1, 7).fillRect(ox + 11, 6, 1, 7);
    if (open) {
      g.fillStyle(0x1a1018).fillRect(ox + 1, 0, 14, 4);
      g.fillStyle(wood).fillRect(ox + 2, 1, 12, 2);
      g.fillStyle(0x0e0a0c).fillRect(ox + 2, 5, 12, 2);
      g.fillStyle(gold ? 0xffe0a0 : 0xffc060).fillRect(ox + 5, 4, 2, 1).fillRect(ox + 9, 4, 1, 1);
    } else {
      g.fillStyle(0x1a1018).fillRect(ox + 1, 1, 14, 5);
      g.fillStyle(wood).fillRect(ox + 2, 2, 12, 3);
      g.fillStyle(woodHi).fillRect(ox + 2, 2, 12, 1);
      g.fillStyle(band).fillRect(ox + 4, 2, 1, 3).fillRect(ox + 11, 2, 1, 3);
      g.fillStyle(gold ? 0xffe0a0 : 0xe8dec4).fillRect(ox + 7, 4, 2, 3);
    }
  };
  draw(0, false, false);
  draw(16, true, false);
  draw(32, false, true);
  draw(48, true, true);
  g.generateTexture('chest', 64, 14);
  // a wooden crate (breakable, like the pots)
  g.clear();
  g.fillStyle(0x1a1018).fillRect(0, 0, 14, 14);
  g.fillStyle(0x7a4a28).fillRect(1, 1, 12, 12);
  g.fillStyle(0x9a6236).fillRect(1, 1, 12, 1).fillRect(1, 1, 1, 12);
  g.fillStyle(0x4e2e18).fillRect(1, 6, 12, 1).fillRect(12, 1, 1, 12);
  g.lineStyle(1, 0x5a3418).lineBetween(2, 2, 12, 12).lineBetween(12, 2, 2, 12);
  g.fillStyle(0xb08048).fillRect(2, 2, 1, 1).fillRect(11, 2, 1, 1).fillRect(2, 11, 1, 1).fillRect(11, 11, 1, 1);
  g.generateTexture('crate', 14, 14);
  // a splinter (tinted per material)
  g.clear();
  g.fillStyle(0xffffff).fillRect(0, 0, 4, 2);
  g.generateTexture('chip', 4, 2);
  g.destroy();
  const t = scene.textures.get('chest');
  for (let i = 0; i < 4; i++) t.add(i, 0, i * 16, 0, 16, 14);
}

/** A treasure chest: Rakan opens it by touching or hitting it. Secret chests hold Ember Shards. */
export class Chest extends Phaser.GameObjects.Sprite {
  opened = false;
  constructor(scene: Phaser.Scene, x: number, feetY: number, readonly index: number, readonly secret: boolean, readonly wasOpened: boolean) {
    super(scene, x, feetY, 'chest', secret ? 2 : 0);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(DEPTH.props);
    if (!wasOpened) {
      // a glint so chests read as treasure
      scene.tweens.add({ targets: this, y: feetY - 1, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut', hold: 600 });
    } else this.setAlpha(0.85);
  }
  bounds(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 8, this.y - 14, 16, 14);
  }
  open(): boolean {
    if (this.opened) return false;
    this.opened = true;
    this.scene.tweens.killTweensOf(this);
    // the box bursts apart (GameScene throws the splinters): nothing is left standing
    this.setVisible(false);
    return true;
  }

  /** Wood colours for the splinters. */
  get palette(): number[] {
    return this.secret ? [0x5a2a6a, 0x8a4aa0, 0xffc060] : [0x6a4026, 0x9a6236, 0xb08048];
  }
}

// ============================================================================ companion art (Phase 5)

/** Small procedural sprites: falcon (2 frames) plus empty slots for the hound and the fox (their art is the HD sheet); 12x10 each. */
export function makeCompanionTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('companions')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const px = (c: number, x: number, y: number, w = 1, h = 1): void => void g.fillStyle(c).fillRect(x, y, w, h);
  // falcon, wings up / down
  for (let f = 0; f < 2; f++) {
    const o = f * 12;
    px(0x6a4026, o + 3, 4, 6, 3);
    px(0xe8dec4, o + 7, 4, 2, 2);
    px(0xffc060, o + 9, 5, 2, 1);
    px(0x1a1018, o + 8, 4);
    px(0x6a4026, o + 1, 5, 2, 1);
    if (f === 0) {
      px(0x9a6236, o + 3, 1, 4, 3);
      px(0x9a6236, o + 2, 0, 2, 1);
    } else {
      px(0x9a6236, o + 3, 7, 4, 2);
      px(0x9a6236, o + 2, 9, 2, 1);
    }
  }
  // wisp, pulsing flame
  for (let f = 0; f < 2; f++) {
    const o = 24 + f * 12;
    px(0xbe281e, o + 3, 3 + f, 6, 6 - f);
    px(0xff6e28, o + 4, 3, 4, 5);
    px(0xffc060, o + 5, 4, 2, 3);
    px(0xffe0a0, o + 5, 5, 1, 1);
    px(0xff6e28, o + 5, 1 - f + 1, 2, 2);
    px(0x0e101c, o + 4, 5);
    px(0x0e101c, o + 7, 5);
  }
  // scarab, legs in two positions
  for (let f = 0; f < 2; f++) {
    const o = 48 + f * 12;
    px(0x1a3a48, o + 2, 3, 8, 5);
    px(0x2e7c78, o + 3, 3, 6, 4);
    px(0x5ab4a8, o + 4, 3, 3, 1);
    px(0xffc060, o + 6, 4, 1, 3);
    px(0x1a1018, o + 9, 4, 2, 2);
    const ly = f === 0 ? 8 : 9;
    px(0x1a1018, o + 3, ly, 1, 1);
    px(0x1a1018, o + 6, 17 - ly, 1, 1);
    px(0x1a1018, o + 8, ly, 1, 1);
  }
  // palm sprite: two leaf wings, a gold body and a sprout
  for (let f = 0; f < 2; f++) {
    const o = 72 + f * 12;
    px(0x34622a, o + 0, 2 + f, 4, 3);
    px(0x5e9a3c, o + 8, 2 + f, 4, 3);
    px(0x8ccb5a, o + 1, 3 + f, 2, 1);
    px(0x8ccb5a, o + 9, 3 + f, 2, 1);
    px(0xc89a48, o + 4, 3, 4, 5);
    px(0xf0d488, o + 5, 3, 2, 4);
    px(0x1a1018, o + 5, 5);
    px(0x1a1018, o + 7, 5);
    px(0x8ccb5a, o + 5, 0, 2, 3);
    px(0x34622a, o + 6, 0, 1, 1);
  }
  g.generateTexture('companions', 96, 10);
  g.destroy();
  const t = scene.textures.get('companions');
  for (let i = 0; i < 8; i++) t.add(i, 0, i * 12, 0, 12, 10);
}

/**
 * Sefa, the Lantern Keeper: floats beside the path, turns to face Rakan, her lantern glows. A
 * speech bubble bobs over her until her conversation (src/data/story.json) has been heard.
 */
export class Npc {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly bubble: Phaser.GameObjects.Image;
  barkAt = 0;

  constructor(
    scene: Phaser.Scene,
    readonly x: number,
    readonly feetY: number,
    readonly talk: string,
    public seen: boolean,
  ) {
    scene.add.ellipse(x, feetY - 1, 16, 4, 0x000000, 0.35).setDepth(DEPTH.props - 1);
    this.sprite = scene.add.sprite(x, feetY, 'sefa', 0).setOrigin(18 / 40, 47 / 48).setDepth(DEPTH.props + 1).play('sefa_idle');
    this.glow = scene.add.image(x + 12, feetY - 30, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc060).setAlpha(0.45).setScale(0.9).setDepth(DEPTH.props);
    scene.tweens.add({ targets: this.glow, alpha: { from: 0.32, to: 0.5 }, scale: { from: 0.85, to: 1 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.bubble = scene.add.image(x, feetY - 54, 'ui_icons', 13).setDepth(DEPTH.fx).setScale(0.8).setVisible(!seen);
    scene.tweens.add({ targets: this.bubble, y: feetY - 58, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  face(px: number): void {
    const left = px < this.x;
    this.sprite.setFlipX(left).setOrigin((left ? 22 : 18) / 40, 47 / 48);
    this.glow.setX(this.x + (left ? -12 : 12));
  }

  near(px: number, py: number): boolean {
    return Math.abs(px - this.x) < 34 && Math.abs(py - this.feetY) < 40;
  }

  markSeen(): void {
    this.seen = true;
    this.bubble.setVisible(false);
  }
}

/**
 * Splinters / shards that fly out of a broken chest, crate or pot: they spin, bounce on the floor
 * and fade. Purely visual.
 */
export function splinters(scene: Phaser.Scene, ground: Phaser.Tilemaps.TilemapLayer, x: number, y: number, colors: number[], n: number): void {
  for (let i = 0; i < n; i++) {
    const c = scene.physics.add.image(x + Phaser.Math.Between(-5, 5), y + Phaser.Math.Between(-4, 4), 'chip');
    c.setTint(colors[i % colors.length]!).setDepth(DEPTH.fx).setScale(Phaser.Math.FloatBetween(0.6, 1.4), 1);
    const b = c.body as Phaser.Physics.Arcade.Body;
    b.setVelocity(Phaser.Math.Between(-110, 110), Phaser.Math.Between(-210, -80));
    b.setBounce(0.35, 0.35).setDragX(120).setAngularVelocity(Phaser.Math.Between(-720, 720));
    b.setSize(3, 2);
    const col = scene.physics.add.collider(c, ground);
    scene.tweens.add({
      targets: c,
      alpha: 0,
      delay: 900 + Math.random() * 500,
      duration: 400,
      onComplete: () => {
        scene.physics.world.removeCollider(col);
        c.destroy();
      },
    });
  }
}
