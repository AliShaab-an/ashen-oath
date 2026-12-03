import { Enemy, type EnemyAi } from './Enemy';
import { services } from '../../systems/services';

interface Step {
  at: number;
  frame: number;
}
/** Frame schedule (ms from attack start). Frames 0-1 = telegraph, 2-3 = the strike itself. */
const SWORD: Step[] = [
  { at: 0, frame: 0 },
  { at: 260, frame: 1 },
  { at: 520, frame: 2 },
  { at: 640, frame: 3 },
  { at: 760, frame: 4 },
  { at: 900, frame: 5 },
];
const EMBER: Step[] = [
  { at: 0, frame: 0 },
  { at: 200, frame: 1 },
  { at: 420, frame: 2 },
  { at: 640, frame: 3 },
  { at: 760, frame: 4 },
  { at: 900, frame: 5 },
];
const ATTACK_END = 1100;

/**
 * Hollow Warden (boss). Walks toward the player, then either swings the greatsword (close) or
 * slams an ember shockwave (mid range: ground-skimming fireballs, from enemies.json `shooter`).
 * Below half HP it enters phase 2: switches to the burning `warden2` art, moves and attacks
 * faster, and throws three fireballs. All timings are driven by the frame schedules above so
 * the telegraph (windup frames) is always readable.
 */
export class Warden extends Enemy {
  private phase2 = false;
  private kind: 'sword' | 'ember' = 'sword';
  private startedAt = 0;
  private fired = false;
  private lastFrame = -1;
  private nextAttack = 0;

  protected get initialState(): EnemyAi {
    return 'idle';
  }

  protected think(): void {
    const now = this.gs.gameTime;
    const player = this.gs.player;
    if (!this.phase2 && this.hp <= this.def.hp / 2) this.enterPhase2();

    if (this.ai === 'aim') {
      this.runAttack(now);
      return;
    }
    const dx = player.x - this.x;
    const dist = Math.abs(dx);
    const sees = !player.dead && dist < this.def.sightRange && Math.abs(player.y - this.y) < 56;
    if (!sees) {
      this.setVelocityX(0);
      this.setAi('idle');
      this.playAnim('idle');
      return;
    }
    this.setAi('chase');
    this.face(this.dirToPlayer());
    if (now >= this.nextAttack) {
      if (dist < 46) {
        this.startAttack('sword', now);
        return;
      }
      if (dist > 70 && dist < 150) {
        this.startAttack('ember', now);
        return;
      }
    }
    const body = this.body_;
    const ahead = this.x + this.dir * (this.def.width / 2 + 3);
    const ledge = body.blocked.down && !this.gs.isSolidAt(ahead, body.bottom + 4);
    if (dist > 40 && !ledge) {
      this.setVelocityX(this.dir * this.def.chaseSpeed * (this.phase2 ? 1.35 : 1));
      this.playAnim('walk');
    } else {
      this.setVelocityX(0);
      this.playAnim('idle');
    }
  }

  private startAttack(kind: 'sword' | 'ember', now: number): void {
    this.kind = kind;
    this.setAi('aim');
    this.startedAt = now;
    this.fired = false;
    this.lastFrame = -1;
    this.setVelocityX(0);
    this.anims.stop();
    this.currentAnim = '';
  }

  private runAttack(now: number): void {
    const k = this.phase2 ? 0.8 : 1;
    const t = (now - this.startedAt) / k;
    const steps = this.kind === 'sword' ? SWORD : EMBER;
    let frame = 0;
    for (const s of steps) if (t >= s.at) frame = s.frame;
    if (frame !== this.lastFrame) {
      this.lastFrame = frame;
      this.setTexture(`${this.prefix}_${this.kind}`, frame);
    }
    if (this.kind === 'sword') {
      this.setVelocityX(t >= 520 && t < 700 ? this.dir * 70 : 0);
      if (!this.fired && t >= 520) {
        this.fired = true;
        const p = this.gs.player;
        const dx = (p.x - this.x) * this.dir;
        if (!p.dead && dx > -10 && dx < 44 && Math.abs(p.y - this.y) < 40) {
          p.takeDamage(2, this.x);
        }
        this.gs.juice.shake(0.01, 150);
        services.audio.play('swingHeavy');
      }
    } else if (!this.fired && t >= 640) {
      this.fired = true;
      this.slam();
    }
    if (t >= ATTACK_END) {
      this.nextAttack = now + (this.phase2 ? 900 : 1500);
      this.currentAnim = '';
      this.setAi('chase');
    }
  }

  /** Ember slam: ground-skimming fireballs (3 in phase 2) + screen shake. */
  private slam(): void {
    const p = this.def.shooter?.projectile;
    if (!p) return;
    const speeds = this.phase2 ? [90, 130, 170] : [115];
    for (const speed of speeds) {
      this.gs.spawnProjectile(this.x + this.dir * 22, this.y - 8, this.dir * speed, 0, {
        owner: 'enemy',
        texture: `proj_enemy_${this.def.id}`,
        damage: p.damage,
        speed,
        gravity: p.gravity,
        lifetimeMs: p.lifetimeMs,
        pierce: 0,
        knockback: 0,
        spin: false,
      });
    }
    this.gs.juice.shake(0.014, 220);
    this.gs.juice.hitFx('dust', this.x + this.dir * 16, this.y - 8, this.dir);
    services.audio.play('shoot');
  }

  private enterPhase2(): void {
    this.phase2 = true;
    if (this.art.phase2Prefix) this.prefix = this.art.phase2Prefix;
    this.currentAnim = '';
    this.gs.juice.shake(0.02, 400);
    this.gs.juice.hitStop(150);
    this.gs.juice.floatText(this.x, this.y - this.def.height - 6, 'The Warden burns!', '#ff9a5c');
    this.gs.juice.spark(this.x, this.y - this.def.height / 2, undefined, 14, 90);
    services.audio.play('ash');
    this.nextAttack = this.gs.gameTime + 600;
  }
}
