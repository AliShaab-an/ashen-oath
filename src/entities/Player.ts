import Phaser from 'phaser';
import { T } from '../config/tuning';
import { sfx } from '../core/Sfx';
import { DEPTH } from '../core/depth';
import type { Feel } from '../core/Feel';
import type { Input } from '../core/Input';
import { RAKAN } from '../data/assets';
import { WEAPONS, type AttackDef, type Box } from '../data';

/** What the player needs from the level (keeps Player independent of GameScene). */
export interface World {
  now: number;
  controls: Input;
  feel: Feel;
  /** Applies an attack rectangle to enemies / pots / arrows / walls; returns enemies hit. */
  playerAttack(rect: Phaser.Geom.Rectangle, a: AttackDef, facing: 1 | -1, hitSet: Set<unknown>): number;
  onPlayerDeath(): void;
}

type State = 'move' | 'attack' | 'dodge' | 'hurt' | 'dead';
type Phase = 'startup' | 'active' | 'recovery';

const BODY_W = 12;
const BODY_H = 26;

/**
 * Rakan. A small state machine (move / attack / dodge / hurt / dead) with:
 * acceleration-based running, coyote time, jump buffering, variable jump height, fast fall,
 * apex hang, a 3-hit buffered combo, an air attack with pogo-lite bounce, a dodge roll with
 * i-frames, and cancels from attack recovery into jump or dodge.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  facing: 1 | -1 = 1;
  health = T.maxHealth;
  mode: State = 'move';

  private weapon = WEAPONS.khopesh!;
  private lastGroundedAt = -1e9;
  private wasGrounded = true;
  private landUntil = 0;
  // attack
  private atk: AttackDef | null = null;
  private phase: Phase = 'startup';
  private phaseEnd = 0;
  private phaseStart = 0;
  private comboIndex = 0;
  private lastAttackEnd = -1e9;
  private queued: 'attack' | 'jump' | 'dodge' | null = null;
  private hitSet = new Set<unknown>();
  private airAttacks = 0;
  // dodge / hurt
  private dodgeStart = -1e9;
  private dodgeEnd = 0;
  private lastDodgeEnd = -1e9;
  private iframesUntil = 0;
  private stunUntil = 0;
  private currentAnim = '';
  private runDustAt = 0;
  godMode = false;

  constructor(
    private readonly lvl: World,
    scene: Phaser.Scene,
    x: number,
    feetY: number,
  ) {
    super(scene, x, feetY, 'rakan_idle', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.player);
    const b = this.arcade;
    b.setSize(BODY_W, BODY_H);
    this.applyFacing();
    b.setMaxVelocity(400, T.maxFallSpeed);
    this.play('rakan_idle');
  }

  get arcade(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  get grounded(): boolean {
    return this.arcade.blocked.down;
  }

  get dead(): boolean {
    return this.mode === 'dead';
  }

  get invulnerable(): boolean {
    const now = this.lvl.now;
    return (
      this.godMode ||
      now < this.iframesUntil ||
      (this.mode === 'dodge' && now - this.dodgeStart < T.dodgeIframesMs)
    );
  }

  /** Mirrors origin + body offset so the feet pivot stays put when turning. */
  private applyFacing(): void {
    const px = this.facing > 0 ? RAKAN.pivotX : RAKAN.fw - RAKAN.pivotX;
    this.setFlipX(this.facing < 0);
    this.setOrigin(px / RAKAN.fw, RAKAN.feetY / RAKAN.fh);
    this.arcade.setOffset(px - BODY_W / 2, RAKAN.feetY - BODY_H);
  }

  private face(dir: number): void {
    if (dir === 0 || dir === this.facing) return;
    this.facing = dir > 0 ? 1 : -1;
    this.applyFacing();
  }

  private anim(key: string, restart = false): void {
    if (!restart && this.currentAnim === key) return;
    this.currentAnim = key;
    this.play(key);
  }

  private showFrame(sheet: string, f: number): void {
    this.currentAnim = '';
    this.anims.stop();
    this.setTexture(sheet, f);
  }

  // ------------------------------------------------------------------ main update

  tick(dt: number): void {
    const now = this.lvl.now;
    const inp = this.lvl.controls;
    const b = this.arcade;
    const g = this.grounded;
    b.setMaxVelocity(400, T.maxFallSpeed);

    if (g) {
      this.lastGroundedAt = now;
      this.airAttacks = 0;
      if (!this.wasGrounded && this.mode !== 'dead') this.onLand();
    }
    this.wasGrounded = g;

    switch (this.mode) {
      case 'dead':
        b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
        break;
      case 'hurt':
        b.setVelocityX(approach(b.velocity.x, 0, (g ? T.groundDecel * 0.5 : T.airDecel) * dt));
        if (now >= this.stunUntil) this.mode = 'move';
        break;
      case 'dodge':
        this.updateDodge(now, dt);
        break;
      case 'attack':
        this.updateAttack(now, dt);
        break;
      case 'move':
        this.updateMove(now, dt);
        break;
    }

    this.applyGravity();
    this.pickAnim(now);
    this.setAlpha(now < this.iframesUntil && this.mode !== 'dead' && Math.floor(now / 60) % 2 ? 0.35 : 1);
    void inp;
  }

  private onLand(): void {
    const b = this.arcade;
    if (this.mode === 'move') this.landUntil = this.lvl.now + 110;
    this.lvl.feel.burst('dust', this.x, b.bottom, 5);
    sfx('land');
  }

  private run(dt: number, airScale = 1): void {
    const b = this.arcade;
    const dir = this.lvl.controls.axisX();
    const g = this.grounded;
    const target = dir * T.runSpeed;
    const reversing = dir !== 0 && Math.sign(b.velocity.x) === -dir;
    let rate: number;
    if (g) rate = dir === 0 || reversing ? T.groundDecel : T.groundAccel;
    else rate = dir === 0 ? T.airDecel : T.airAccel;
    b.setVelocityX(approach(b.velocity.x, target, rate * airScale * dt));
    this.face(dir);
  }

  private tryJump(now: number): boolean {
    const inp = this.lvl.controls;
    if (!inp.buffered('jump', now, T.jumpBufferMs)) return false;
    if (now - this.lastGroundedAt > T.coyoteMs) return false;
    inp.consume('jump', now, T.jumpBufferMs);
    this.lastGroundedAt = -1e9;
    this.arcade.setVelocityY(-T.jumpVelocity);
    this.landUntil = 0;
    this.lvl.feel.burst('dust', this.x, this.arcade.bottom, 4);
    sfx('jump');
    return true;
  }

  private tryDodge(now: number): boolean {
    if (!this.grounded || now - this.lastDodgeEnd < T.dodgeCooldownMs) return false;
    if (!this.lvl.controls.consume('dodge', now, T.jumpBufferMs)) return false;
    this.startDodge(now);
    return true;
  }

  private startDodge(now: number): void {
    const dir = this.lvl.controls.axisX();
    this.face(dir);
    this.mode = 'dodge';
    this.atk = null;
    this.dodgeStart = now;
    this.dodgeEnd = now + T.dodgeMs;
    this.anim('rakan_dodge', true);
    this.lvl.feel.burst('dust', this.x - this.facing * 4, this.arcade.bottom, 6);
    sfx('dodge');
  }

  private updateMove(now: number, dt: number): void {
    this.run(dt);
    if (this.tryJump(now)) return;
    if (this.tryDodge(now)) return;
    if (this.lvl.controls.consume('attack', now, T.attackBufferMs)) this.startAttack(now);
    // run dust
    const b = this.arcade;
    if (this.grounded && Math.abs(b.velocity.x) > T.runSpeed * 0.8 && now > this.runDustAt) {
      this.runDustAt = now + 180;
      this.lvl.feel.burst('dust', this.x - this.facing * 5, b.bottom, 1);
    }
  }

  private updateDodge(now: number, dt: number): void {
    const t = (now - this.dodgeStart) / T.dodgeMs;
    const speed = t < 0.7 ? T.dodgeSpeed : T.dodgeSpeed * (1 - (t - 0.7) / 0.3) * 0.8 + 20;
    this.arcade.setVelocityX(this.facing * speed);
    // A roll can be cancelled into a jump in its second half (roll-jump feels great).
    if (t > 0.5 && this.tryJump(now)) {
      this.mode = 'move';
      this.lastDodgeEnd = now;
      return;
    }
    if (now >= this.dodgeEnd) {
      this.mode = 'move';
      this.lastDodgeEnd = now;
    }
    void dt;
  }

  // ------------------------------------------------------------------ attacks

  private startAttack(now: number): void {
    const air = !this.grounded;
    if (air) {
      if (this.airAttacks >= 2) return;
      this.airAttacks++;
      this.atk = this.weapon.air;
      this.comboIndex = 0;
    } else {
      const chained = this.atk === null && now - this.lastAttackEnd <= T.comboWindowMs;
      this.comboIndex = chained ? (this.comboIndex + 1) % this.weapon.combo.length : 0;
      this.atk = this.weapon.combo[this.comboIndex]!;
    }
    // Turn toward held direction at the start of each swing.
    this.face(this.lvl.controls.axisX());
    this.mode = 'attack';
    this.queued = null;
    this.setPhase('startup', now, this.atk.startup);
    sfx(this.atk.impact === 'heavy' ? 'swingHeavy' : 'swing');
  }

  private setPhase(p: Phase, now: number, ms: number): void {
    this.phase = p;
    this.phaseStart = now;
    this.phaseEnd = now + ms;
  }

  private updateAttack(now: number, dt: number): void {
    const a = this.atk;
    if (!a) {
      this.mode = 'move';
      return;
    }
    const inp = this.lvl.controls;
    const b = this.arcade;
    const air = !this.grounded;

    // Buffer the next input pressed at any point during the swing.
    if (inp.consume('attack', now, T.attackBufferMs)) this.queued = 'attack';
    else if (inp.consume('dodge', now, T.attackBufferMs)) this.queued = 'dodge';
    else if (inp.buffered('jump', now, T.attackBufferMs) && this.phase !== 'startup') this.queued = 'jump';

    if (air) this.run(dt, 0.6);
    else b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * 0.6 * dt));
    if (a === this.weapon.air && b.velocity.y > T.airAttackMaxFall) b.setVelocityY(T.airAttackMaxFall);

    if (this.phase === 'startup' && now >= this.phaseEnd) {
      this.setPhase('active', now, a.active);
      this.hitSet.clear();
      if (!air && a.lunge) b.setVelocityX(this.facing * a.lunge * 2.2);
      this.lvl.feel.fx(a.fx as 'slash1', this.x, b.bottom, this.facing);
    }
    if (this.phase === 'active') {
      const hits = this.lvl.playerAttack(this.attackRect(a.hitbox), a, this.facing, this.hitSet);
      if (hits > 0 && a === this.weapon.air) {
        b.setVelocityY(-T.airAttackBounce);
        this.airAttacks = 0;
      }
      if (now >= this.phaseEnd) this.setPhase('recovery', now, a.recovery);
    } else if (this.phase === 'recovery') {
      // Cancel windows: anything queued fires the moment the hit frame is over.
      if (this.queued === 'jump' && now - this.lastGroundedAt <= T.coyoteMs) {
        this.endAttack(now);
        this.tryJump(now);
        return;
      }
      if (this.queued === 'dodge' && this.grounded) {
        this.endAttack(now);
        this.startDodge(now);
        return;
      }
      if (this.queued === 'attack') {
        this.endAttack(now);
        this.startAttack(now);
        return;
      }
      if (now >= this.phaseEnd) this.endAttack(now);
    }
  }

  private endAttack(now: number): void {
    this.atk = null;
    this.mode = 'move';
    this.lastAttackEnd = now;
    this.queued = null;
  }

  attackRect(hb: Box): Phaser.Geom.Rectangle {
    const b = this.arcade;
    const x = this.facing > 0 ? b.center.x + hb.x : b.center.x - hb.x - hb.w;
    return new Phaser.Geom.Rectangle(x, b.bottom + hb.y, hb.w, hb.h);
  }

  /** Current active attack hitbox (debug overlay). */
  activeHitbox(): Phaser.Geom.Rectangle | null {
    return this.mode === 'attack' && this.phase === 'active' && this.atk ? this.attackRect(this.atk.hitbox) : null;
  }

  // ------------------------------------------------------------------ physics

  private applyGravity(): void {
    const b = this.arcade;
    const vy = b.velocity.y;
    let mult: number;
    if (this.grounded) mult = 1;
    else if (vy < 0) {
      mult = this.lvl.controls.down.jump || this.mode !== 'move' ? 1 : T.lowJumpGravityMult;
      if (Math.abs(vy) < T.apexHangSpeed && this.lvl.controls.down.jump) mult = 0.5;
    } else {
      mult = Math.abs(vy) < T.apexHangSpeed ? 0.6 : T.fallGravityMult;
    }
    b.setGravityY(T.gravity * (mult - 1));
  }

  // ------------------------------------------------------------------ animation

  private pickAnim(now: number): void {
    const b = this.arcade;
    switch (this.mode) {
      case 'dead':
        return;
      case 'hurt':
        this.anim('rakan_hurt');
        return;
      case 'dodge':
        return;
      case 'attack': {
        const a = this.atk!;
        const range = a.frames[this.phase];
        const t = Phaser.Math.Clamp((now - this.phaseStart) / Math.max(1, this.phaseEnd - this.phaseStart), 0, 0.999);
        const f = range[0]! + Math.floor(t * (range[1]! - range[0]! + 1));
        this.showFrame(`rakan_${a.anim}`, f);
        return;
      }
      case 'move':
        if (!this.grounded) this.anim(b.velocity.y < 0 ? 'rakan_jump' : 'rakan_fall');
        else if (now < this.landUntil && Math.abs(b.velocity.x) < 40) this.anim('rakan_land');
        else this.anim(Math.abs(b.velocity.x) > 14 ? 'rakan_run' : 'rakan_idle');
    }
  }

  // ------------------------------------------------------------------ damage

  /** Returns true if the hit landed. */
  hurt(damage: number, fromX: number): boolean {
    if (this.mode === 'dead' || this.invulnerable) return false;
    const now = this.lvl.now;
    this.health = Math.max(0, this.health - damage);
    this.atk = null;
    this.mode = 'hurt';
    this.stunUntil = now + T.hurtStunMs;
    this.iframesUntil = now + T.hurtIframesMs;
    const dir = this.x >= fromX ? 1 : -1;
    this.arcade.setVelocity(dir * T.hurtKnockbackX, -T.hurtKnockbackY);
    this.face(-dir);
    this.anim('rakan_hurt', true);
    const f = this.lvl.feel;
    f.hitStop(T.hitStopHurt);
    f.shake(T.shakeHurt, 200);
    f.flash(this, 90, 0xff6e28);
    f.burst('embers', this.x, this.y - 16, 10);
    sfx('hurt');
    if (this.health <= 0) this.die();
    return true;
  }

  private die(): void {
    this.mode = 'dead';
    this.iframesUntil = 0;
    this.setAlpha(1);
    this.anim('rakan_death', true);
    sfx('death');
    this.lvl.onPlayerDeath();
  }

  respawn(x: number, feetY: number): void {
    this.health = T.maxHealth;
    this.mode = 'move';
    this.atk = null;
    this.setPosition(x, feetY);
    this.arcade.reset(x, feetY);
    this.iframesUntil = this.lvl.now + 800;
    this.anim('rakan_idle', true);
  }

  /** Spike / pit: damage, then back to safe ground. */
  fellIntoSpikes(x: number, feetY: number): void {
    if (this.mode === 'dead') return;
    const wasInv = this.iframesUntil;
    this.iframesUntil = 0;
    const godWas = this.godMode;
    this.godMode = false;
    this.hurt(T.spikeDamage, this.x);
    this.godMode = godWas;
    if (!this.dead) {
      this.arcade.reset(x, feetY);
      this.mode = 'move';
      this.iframesUntil = Math.max(wasInv, this.lvl.now + T.hurtIframesMs);
    }
  }
}

function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}
