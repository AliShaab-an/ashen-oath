import Phaser from 'phaser';
import { DEPTH } from '../config/constants';
import type { GameScene } from '../scenes/GameScene';

export class Coin extends Phaser.Physics.Arcade.Sprite {
  constructor(gs: GameScene, x: number, y: number) {
    super(gs, x, y, 'coin', 0);
    gs.add.existing(this);
    gs.physics.add.existing(this, true);
    this.setDepth(DEPTH.pickups);
    // Randomise the start frame so a row of coins doesn't spin in lockstep.
    this.play({ key: 'coin_spin', startFrame: Math.floor(Math.random() * 4) });
  }
}

export class Checkpoint extends Phaser.Physics.Arcade.Sprite {
  activated = false;
  /** World position (feet) the player respawns at. */
  readonly spawnX: number;
  readonly spawnY: number;

  constructor(gs: GameScene, x: number, bottom: number) {
    super(gs, x, bottom - 12, 'checkpoint_off');
    gs.add.existing(this);
    gs.physics.add.existing(this, true);
    this.setDepth(DEPTH.pickups);
    this.spawnX = x;
    this.spawnY = bottom;
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture('checkpoint_on');
    return true;
  }
}

export class Chest extends Phaser.Physics.Arcade.Sprite {
  opened = false;

  constructor(
    gs: GameScene,
    x: number,
    bottom: number,
    /** Weapon id unlocked by this chest (optional). */
    readonly weaponId: string | undefined,
    readonly coins: number,
  ) {
    super(gs, x, bottom - 7, 'chest_closed');
    gs.add.existing(this);
    gs.physics.add.existing(this, true);
    this.setDepth(DEPTH.pickups);
  }

  open(): boolean {
    if (this.opened) return false;
    this.opened = true;
    this.setTexture('chest_open');
    return true;
  }
}

export class LevelExit extends Phaser.Physics.Arcade.Sprite {
  constructor(gs: GameScene, x: number, bottom: number) {
    super(gs, x, bottom - 16, 'exit');
    gs.add.existing(this);
    gs.physics.add.existing(this, true);
    this.setDepth(DEPTH.pickups);
  }
}

/** A lever hit by thrown Oath Javelins. Opens every Gate with the same `group`. */
export class Switch extends Phaser.Physics.Arcade.Sprite {
  lit = false;

  constructor(
    gs: GameScene,
    x: number,
    bottom: number,
    readonly group: string,
  ) {
    super(gs, x, bottom - 7, 'switch_off');
    gs.add.existing(this);
    gs.physics.add.existing(this, true);
    this.setDepth(DEPTH.pickups);
  }

  activate(): boolean {
    if (this.lit) return false;
    this.lit = true;
    this.setTexture('switch_on');
    return true;
  }
}

/** A sandstone barrier (rectangle from Tiled) that opens when its switch is hit. */
export class Gate extends Phaser.GameObjects.TileSprite {
  constructor(
    gs: GameScene,
    x: number,
    y: number,
    w: number,
    h: number,
    readonly group: string,
  ) {
    super(gs, x, y, w, h, 'tile_sandstone');
    gs.add.existing(this);
    gs.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 1);
  }

  open(gs: GameScene): void {
    if (!(this.body as Phaser.Physics.Arcade.StaticBody | null)?.enable) return;
    (this.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    gs.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y + this.height,
      duration: 600,
      onComplete: () => this.destroy(),
    });
  }
}

/** A thrown javelin lying on the ground; walk over it to get the ammo back. */
export class JavelinPickup extends Phaser.Physics.Arcade.Sprite {
  constructor(gs: GameScene, x: number, y: number, rotation: number) {
    super(gs, x, y, 'javelin');
    gs.add.existing(this);
    gs.physics.add.existing(this);
    this.setDepth(DEPTH.pickups);
    this.setRotation(rotation);
    (this.body as Phaser.Physics.Arcade.Body).setSize(12, 12).setDrag(300, 0).setBounce(0.1, 0.2);
    // Gentle pulse so it reads as collectable.
    gs.tweens.add({ targets: this, alpha: 0.6, duration: 500, yoyo: true, repeat: -1 });
  }
}
