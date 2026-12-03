import Phaser from 'phaser';
import { T } from '../config/tuning';
import { sfx } from '../core/Sfx';
import { DEPTH } from '../core/depth';
import type { Feel } from '../core/Feel';
import { ENEMY_ART, type CharArt } from '../data/assets';
import type { Box, EnemyDef } from '../data';
import type { Player } from './Player';

export interface EnemyWorld {
  now: number;
  feel: Feel;
  player: Player;
  isSolidAt(x: number, y: number): boolean;
  spawnArrow(x: number, y: number, tx: number, ty: number, speed: number, damage: number): void;
  onEnemyKilled(e: Enemy): void;
}

export type AiState = 'idle' | 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'hurt' | 'dead';

/**
 * Base enemy. Rules that keep combat FAIR and READABLE:
 *  - no contact damage: only an attack's hitbox (during 'attack') hurts;
 *  - every attack starts with a held wind-up pose plus flashes ('windup') you can react to;
 *  - after attacking, a 'recover' window where it just stands there: your opening.
 *  - any hit interrupts (hitstun), so aggression is rewarded.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  hp: number;
  ai: AiState = 'idle';
  facing: 1 | -1 = -1;
  readonly art: CharArt;
  readonly home: { x: number; y: number };
  protected until = 0;
  private currentAnim = '';
  private flashTimer?: Phaser.Time.TimerEvent;

  constructor(
    protected readonly lvl: EnemyWorld,
    scene: Phaser.Scene,
    x: number,
    feetY: number,
    readonly id: string,
    readonly def: EnemyDef,
  ) {
    const art = ENEMY_ART[id];
    if (!art) throw new Error(`No art for enemy ${id}`);
    super(scene, x, feetY, `${art.prefix}_idle`, 0);
    this.art = art;
    this.home = { x, y: feetY };
    this.hp = def.hp;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.arcade.setSize(def.body.w, def.body.h);
    this.face(-1, true);
    this.anim('idle');
  }

  get arcade(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  get alive(): boolean {
    return this.ai !== 'dead';
  }

  protected face(dir: 1 | -1, force = false): void {
    if (dir === this.facing && !force) return;
    this.facing = dir;
    const a = this.art;
    const px = dir > 0 ? a.pivotX : a.fw - a.pivotX;
    this.setFlipX(dir < 0);
    this.setOrigin(px / a.fw, a.feetY / a.fh);
    this.arcade.setOffset(px - this.def.body.w / 2, a.feetY - this.def.body.h);
  }

  protected anim(name: string, restart = false): void {
    const key = `${this.art.prefix}_${name}`;
    if (!restart && this.currentAnim === key) return;
    this.currentAnim = key;
    this.play(key);
  }

  protected setAi(s: AiState, ms = 0): void {
    this.ai = s;
    this.until = this.lvl.now + ms;
  }

  protected dirToPlayer(): 1 | -1 {
    return this.lvl.player.x >= this.x ? 1 : -1;
  }

  protected sees(): boolean {
    const p = this.lvl.player;
    return !p.dead && Math.abs(p.x - this.x) < this.def.sight && Math.abs(p.y - this.y) < 48;
  }

  /** Is there floor in front of us? (don't walk off ledges) */
  protected floorAhead(): boolean {
    const b = this.arcade;
    return this.lvl.isSolidAt(this.x + this.facing * (this.def.body.w / 2 + 4), b.bottom + 4);
  }

  protected wallAhead(): boolean {
    const b = this.arcade;
    return this.facing > 0 ? b.blocked.right : b.blocked.left;
  }

  /** The telegraph: blink white a few times during the wind-up. */
  protected telegraph(ms: number): void {
    sfx('telegraph');
    if (!T.enemyFlashBeforeAttack) return;
    const blinks = Math.max(2, Math.floor(ms / 140));
    let i = 0;
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.addEvent({
      delay: ms / blinks,
      repeat: blinks - 1,
      callback: () => {
        if (!this.active || this.ai !== 'windup') return;
        if (i++ % 2 === 0) this.lvl.feel.flash(this, 55, i > blinks - 2 ? 0xff6e28 : 0xffffff);
      },
    });
  }

  hitboxRect(hb: Box): Phaser.Geom.Rectangle {
    const b = this.arcade;
    const x = this.facing > 0 ? b.center.x + hb.x : b.center.x - hb.x - hb.w;
    return new Phaser.Geom.Rectangle(x, b.bottom + hb.y, hb.w, hb.h);
  }

  /** Hitbox currently able to hurt the player (null outside the attack phase). */
  activeHitbox(): Phaser.Geom.Rectangle | null {
    return this.ai === 'attack' && this.def.hitbox.w > 0 ? this.hitboxRect(this.def.hitbox) : null;
  }

  tick(): void {
    if (this.ai === 'dead') return;
    const hb = this.activeHitbox();
    if (hb) {
      const p = this.lvl.player;
      const pb = p.arcade;
      if (Phaser.Geom.Intersects.RectangleToRectangle(hb, new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height))) {
        p.hurt(this.def.damage, this.x);
      }
    }
    if (this.ai === 'hurt') {
      if (this.lvl.now >= this.until) {
        this.arcade.setDragX(0);
        this.setAi('chase');
      }
      return;
    }
    this.think();
  }

  protected abstract think(): void;

  /** Returns true if this killed it. */
  takeHit(damage: number, fromX: number, knockback: number, launch: number): boolean {
    if (this.ai === 'dead') return false;
    this.hp -= damage;
    const dir: 1 | -1 = this.x >= fromX ? 1 : -1;
    const k = 1 - this.def.knockbackResist;
    this.arcade.setVelocity(dir * knockback * k, -Math.max(40, launch) * k);
    this.arcade.setDragX(500);
    this.flashTimer?.remove();
    this.lvl.feel.flash(this);
    this.lvl.feel.number(this.x, this.y - this.def.body.h - 4, damage);
    if (this.hp <= 0) {
      this.die(dir);
      return true;
    }
    this.face((-dir) as 1 | -1);
    this.anim('hurt', true);
    this.setAi('hurt', this.def.hitstunMs);
    return false;
  }

  die(dir: 1 | -1 = 1): void {
    this.ai = 'dead';
    this.flashTimer?.remove();
    this.arcade.setVelocity(dir * 60, -80);
    this.arcade.setDragX(300);
    this.anim('death', true);
    sfx('kill');
    this.lvl.onEnemyKilled(this);
    // Crumble to sand: after the collapse, a sand/ash poof and the body fades into grains.
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      const f = this.lvl.feel;
      f.fx('poof', this.x, this.arcade.bottom + 2, this.facing, DEPTH.fx - 1);
      f.burst('sand', this.x, this.y - 6, 14);
      f.burst('ash', this.x, this.y - 8, 6);
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 260,
        ease: 'Stepped',
        easeParams: [4],
        onComplete: () => {
          this.arcade.enable = false;
          this.setVisible(false);
        },
      });
    });
  }

  /** Back to the spawn point (player respawn). Dead enemies stay dead. */
  reset(): void {
    if (this.ai === 'dead') return;
    this.hp = this.def.hp;
    this.arcade.reset(this.home.x, this.home.y);
    this.clearTint();
    this.setAi('idle');
    this.anim('idle', true);
  }
}

// =========================================================================== Sand Husk

export class Husk extends Enemy {
  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    const p = this.lvl.player;
    const dx = p.x - this.x;

    switch (this.ai) {
      case 'idle':
      case 'patrol': {
        if (this.sees()) {
          this.setAi('chase');
          break;
        }
        this.ai = 'patrol';
        if (this.wallAhead() || !this.floorAhead() || Math.abs(this.x - this.home.x) > 56) {
          this.face(this.x > this.home.x ? -1 : 1);
        }
        b.setVelocityX(this.facing * d.patrolSpeed);
        this.anim('move');
        break;
      }
      case 'chase': {
        if (!this.sees()) {
          this.setAi('patrol');
          break;
        }
        this.face(this.dirToPlayer());
        if (Math.abs(dx) < d.attackRange && Math.abs(p.y - this.y) < 30) {
          b.setVelocityX(0);
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
          break;
        }
        const blocked = !this.floorAhead() || this.wallAhead();
        b.setVelocityX(blocked ? 0 : this.facing * d.chaseSpeed);
        this.anim(blocked ? 'idle' : 'move');
        break;
      }
      case 'windup':
        b.setVelocityX(0);
        if (now >= this.until) {
          this.setAi('attack', d.attackMs);
          this.anim('attack', true);
          b.setVelocityX(this.floorAhead() ? this.facing * d.lungeSpeed : 0);
          sfx('swing');
        }
        break;
      case 'attack':
        if (!this.floorAhead()) b.setVelocityX(0);
        if (now >= this.until) {
          b.setVelocityX(0);
          this.setAi('recover', d.recoverMs);
          this.anim('idle', true);
        }
        break;
      case 'recover':
        b.setVelocityX(approach0(b.velocity.x, 20));
        if (now >= this.until) this.setAi('chase');
        break;
      default:
        break;
    }
  }
}

// =========================================================================== Cursed Archer

export class Archer extends Enemy {
  private fired = false;

  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    b.setVelocityX(approach0(b.velocity.x, 10));

    switch (this.ai) {
      case 'idle':
      case 'patrol':
      case 'chase':
        this.anim('idle');
        if (this.sees()) {
          this.face(this.dirToPlayer());
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
          this.fired = false;
        }
        break;
      case 'windup':
        this.face(this.dirToPlayer());
        if (now >= this.until) {
          this.setAi('attack', d.attackMs);
          this.anim('attack', true);
        }
        break;
      case 'attack':
        if (!this.fired) {
          this.fired = true;
          const p = this.lvl.player;
          this.lvl.spawnArrow(this.x + this.facing * 12, this.y - 17, p.x, p.y - 14, d.arrowSpeed ?? 170, d.damage);
          sfx('arrow');
        }
        if (now >= this.until) {
          this.setAi('recover', d.recoverMs);
          this.anim('idle', true);
        }
        break;
      case 'recover':
        if (now >= this.until) this.setAi('idle');
        break;
      default:
        break;
    }
  }
}

function approach0(v: number, step: number): number {
  return Math.abs(v) <= step ? 0 : v - Math.sign(v) * step;
}

export function createEnemy(w: EnemyWorld, scene: Phaser.Scene, id: string, x: number, feetY: number, def: EnemyDef): Enemy {
  return def.kind === 'archer' ? new Archer(w, scene, x, feetY, id, def) : new Husk(w, scene, x, feetY, id, def);
}
