import Phaser from 'phaser';
import { DEPTH } from '../../config/constants';
import { hexColor } from '../../data';
import { ENEMY_ART, type ActorArt } from '../../data/assets';
import type { EnemyDef } from '../../data/types';
import type { GameScene } from '../../scenes/GameScene';
import { services } from '../../systems/services';

export type EnemyAi =
  'patrol' | 'chase' | 'idle' | 'aim' | 'lunge' | 'dive' | 'return' | 'cooldown' | 'hurt' | 'dead';

/**
 * Base enemy: art/animation, HP, damage reaction (flash + knockback + stun), death, and a tiny
 * state machine hook. Subclasses implement `think()` (called each frame while not hurt/dead)
 * and `initialState`. Stats come from EnemyDef so new variants usually need no code.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  hp: number;
  ai: EnemyAi = 'idle';
  protected stateUntil = 0;
  /** Horizontal facing / patrol direction. */
  protected dir: 1 | -1 = -1;
  protected readonly art: ActorArt;
  /** Animation key prefix; bosses swap it for a later phase. */
  protected prefix: string;
  protected currentAnim = '';

  constructor(
    protected readonly gs: GameScene,
    x: number,
    y: number,
    readonly def: EnemyDef,
  ) {
    const art = ENEMY_ART[def.art];
    if (!art) throw new Error(`Unknown art "${def.art}" for enemy "${def.id}" (data/assets.ts)`);
    super(gs, x, y, art.sheet, 0);
    this.art = art;
    this.prefix = art.prefix;
    gs.add.existing(this);
    gs.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.hp = def.hp;
    // Sprites are positioned by their feet; the body is bottom-aligned on the pivot.
    const feetY = art.feetY ?? art.frameHeight;
    this.setOrigin(art.pivotX / art.frameWidth, feetY / art.frameHeight);
    if (def.scale) this.setScale(def.scale);
    if (def.tint) {
      this.setTint(hexColor(def.tint));
      this.setData('tint', hexColor(def.tint));
    }
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(def.width, def.height);
    body.setOffset(art.pivotX - def.width / 2, feetY - def.height);
    if (def.flying) body.setAllowGravity(false);
  }

  /** Enters the subclass's starting state (called by the factory after construction). */
  begin(): void {
    this.ai = this.initialState;
    this.playAnim('idle');
  }

  protected abstract get initialState(): EnemyAi;
  protected abstract think(): void;

  protected get body_(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  protected setAi(state: EnemyAi, durationMs = 0): void {
    this.ai = state;
    this.stateUntil = this.gs.gameTime + durationMs;
  }

  protected face(dir: 1 | -1): void {
    this.dir = dir;
    // Arts with separate _l/_r animations never flip; others flip to match their drawn facing.
    this.setFlipX(this.hasDirAnims() ? false : this.art.facesRight ? dir < 0 : dir > 0);
  }

  private hasDirAnims(): boolean {
    return this.scene.anims.exists(`${this.prefix}_walk_l`);
  }

  /**
   * Plays `${prefix}_${name}` (or `_l` / `_r` variants by facing). Missing anims are ignored,
   * so a new enemy only needs the animations it actually has.
   */
  protected playAnim(name: string, force = false): void {
    const anims = this.scene.anims;
    const base = `${this.prefix}_${name}`;
    const key = anims.exists(`${base}_l`) ? `${base}_${this.dir < 0 ? 'l' : 'r'}` : base;
    if (!anims.exists(key)) return;
    if (!force && this.currentAnim === key) return;
    this.currentAnim = key;
    this.play(key);
  }

  /** -1 / 1 toward the player. */
  protected dirToPlayer(): 1 | -1 {
    return this.gs.player.x >= this.x ? 1 : -1;
  }

  /** Called every frame by GameScene (not during hit-stop). */
  tick(): void {
    if (this.ai === 'dead') return;
    if (this.ai === 'hurt') {
      if (this.gs.gameTime >= this.stateUntil) {
        this.body_.setDragX(0);
        this.setVelocityX(0);
        this.setAi(this.initialState);
      }
      return;
    }
    this.think();
  }

  /**
   * Applies damage. Returns true if this killed the enemy.
   * `fromX` is the attacker position (knockback pushes away from it); `staggerMs` extends stun.
   */
  takeDamage(damage: number, fromX: number, knockback: number, staggerMs = 0): boolean {
    if (this.ai === 'dead') return false;
    this.hp -= damage;
    this.gs.juice.flash(this);
    const push = knockback * (1 - this.def.knockbackResist);
    const dir = this.x >= fromX ? 1 : -1;
    this.setVelocity(dir * push, this.def.flying ? 0 : -push * 0.3);
    this.body_.setDragX(700);
    // Squash-and-stretch punch (scale relative to the base scale).
    const base = this.def.scale ?? 1;
    this.setScale(base * 1.2, base * 0.85);
    this.gs.tweens.add({ targets: this, scaleX: base, scaleY: base, duration: 120 });
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    this.playAnim('hurt', true);
    this.setAi('hurt', this.def.stunMs + staggerMs);
    return false;
  }

  private die(): void {
    this.setAi('dead');
    this.body_.enable = false;
    services.audio.play('enemyDie');
    this.gs.onEnemyKilled(this);
    const deathKey = `${this.prefix}_death`;
    if (this.scene.anims.exists(deathKey)) {
      this.play(deathKey);
      this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        this.gs.juice.deathDissolve(this, this.def.width, this.def.height);
        this.gs.time.delayedCall(900, () => this.destroy());
      });
    } else {
      // No death art yet: squash and fade.
      this.gs.tweens.add({
        targets: this,
        alpha: 0,
        scaleX: (this.def.scale ?? 1) * 1.5,
        scaleY: 0.2,
        duration: 220,
        onComplete: () => this.destroy(),
      });
    }
  }
}
