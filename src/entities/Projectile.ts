import Phaser from 'phaser';
import { DEPTH, WORLD_GRAVITY } from '../config/constants';
import type { GameScene } from '../scenes/GameScene';

export interface ProjectileConfig {
  owner: 'player' | 'enemy';
  texture: string;
  damage: number;
  speed: number;
  /** Total gravity (0 = straight line). */
  gravity: number;
  lifetimeMs: number;
  /** Extra enemies it may pass through. */
  pierce: number;
  knockback: number;
  spin: boolean;
  /** Weapon id whose ammo is refunded via a pickup when this shot lands (thrown weapons). */
  recoverable?: string;
  /** Triggers switches. */
  hitsSwitches?: boolean;
  staggerMs?: number;
  hitStopMs?: number;
  shakeIntensity?: number;
  shakeMs?: number;
}

/** Shared by thrown weapons and enemy shots. Behaviour comes entirely from the config. */
export class Projectile extends Phaser.Physics.Arcade.Sprite {
  pierceLeft: number;
  /** Enemies already hit (so a piercing shot damages each once). */
  readonly hitList = new Set<unknown>();
  private readonly bornAt: number;

  constructor(
    private readonly gs: GameScene,
    x: number,
    y: number,
    vx: number,
    vy: number,
    readonly cfg: ProjectileConfig,
  ) {
    super(gs, x, y, cfg.texture);
    gs.add.existing(this);
    gs.physics.add.existing(this);
    this.setDepth(DEPTH.projectiles);
    this.pierceLeft = cfg.pierce;
    this.bornAt = gs.gameTime;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(cfg.gravity > 0);
    if (cfg.gravity > 0) body.setGravityY(cfg.gravity - WORLD_GRAVITY);
    body.setVelocity(vx, vy);
    this.setFlipX(vx < 0);
    this.faceVelocity();
  }

  private faceVelocity(): void {
    if (!this.cfg.spin) return;
    const b = this.body as Phaser.Physics.Arcade.Body;
    // Sprites are drawn pointing right; flip handles left so rotate on |vx|.
    this.setRotation(
      Math.atan2(b.velocity.y, Math.abs(b.velocity.x)) * (b.velocity.x < 0 ? -1 : 1),
    );
  }

  /** Called every frame by GameScene (frozen during hit-stop). */
  tick(): void {
    this.faceVelocity();
    if (this.gs.gameTime - this.bornAt > this.cfg.lifetimeMs) this.gs.killShot(this);
  }
}
