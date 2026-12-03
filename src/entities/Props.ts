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
  readonly dir: 1 | -1;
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
  stick(): void {
    if (this.stuck) return;
    this.stuck = true;
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.stop();
    b.enable = false;
    this.scene.tweens.add({ targets: this, alpha: 0, delay: 600, duration: 300, onComplete: () => this.destroy() });
  }
}
