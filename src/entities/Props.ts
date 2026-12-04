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
  constructor(scene: Phaser.Scene, x: number, feetY: number) {
    super(scene, x, feetY, 'pot');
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
  glow.setTint(0xff6e28).setAlpha(0.45).setScale(1.6);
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
  effect: import('../data/shop').VariantEffect = 'none';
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
