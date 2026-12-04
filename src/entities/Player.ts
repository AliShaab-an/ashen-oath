import Phaser from 'phaser';
import { T } from '../config/tuning';
import { save } from '../core/Save';
import { sfx } from '../core/Sfx';
import { DEPTH } from '../core/depth';
import type { Feel } from '../core/Feel';
import { effectOf, hasSkin, rakanKey } from '../core/Loadout';
import type { Input } from '../core/Input';
import { RAKAN } from '../data/assets';
import { WEAPONS, WEAPON_ORDER, type AttackDef, type Box, type WeaponDef } from '../data';

/** What the player needs from the level (keeps Player independent of GameScene). */
export interface World {
  now: number;
  controls: Input;
  feel: Feel;
  /** Applies an attack rectangle to enemies / pots / arrows / walls / levers; returns enemies hit. */
  playerAttack(rect: Phaser.Geom.Rectangle, a: AttackDef, facing: 1 | -1, hitSet: Set<unknown>): number;
  throwJavelin(x: number, y: number, facing: 1 | -1, a: AttackDef): void;
  /** Quake Maul: a ground shockwave. */
  shockwave(x: number, y: number, facing: 1 | -1): void;
  ashReady(): boolean;
  ashStrike(x: number, y: number): void;
  onPlayerChanged(): void;
  onPlayerDeath(): void;
  toast(text: string): void;
}

export type PlayerMode = 'move' | 'attack' | 'dodge' | 'ash' | 'hurt' | 'dead';
type Phase = 'startup' | 'active' | 'recovery';

const BODY_W = 12;
const BODY_H = 26;
const ASH_MS = 680;
const ASH_HIT_MS = 300;
const JAVELIN_REGEN_MS = 3500;
const REGEN_PER_QUIVER_MS = 700;

/**
 * Rakan. A small state machine (move / attack / dodge / ash / hurt / dead) with acceleration-based
 * running, coyote time, jump buffering, variable jump height, fast fall, apex hang, buffered combos,
 * cancels from attack recovery into jump or dodge, a dodge roll with i-frames, three weapons and
 * the Ash Strike. Shop upgrades (save.upgrade) are applied here.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  facing: 1 | -1 = 1;
  health: number;
  maxHealth: number;
  mode: PlayerMode = 'move';
  weaponId = 'khopesh';
  ammo = 0;
  maxAmmo = 0;
  godMode = false;

  private lastGroundedAt = -1e9;
  private wasGrounded = true;
  private landUntil = 0;
  private atk: AttackDef | null = null;
  private airAtk = false;
  private phase: Phase = 'startup';
  private phaseEnd = 0;
  private phaseStart = 0;
  private comboIndex = 0;
  private lastAttackEnd = -1e9;
  private queued: 'attack' | 'jump' | 'dodge' | null = null;
  private hitSet = new Set<unknown>();
  private airAttacks = 0;
  private airJumps = 0;
  private dodgeStart = -1e9;
  private dodgeEnd = 0;
  private lastDodgeEnd = -1e9;
  private iframesUntil = 0;
  private stunUntil = 0;
  private ashStart = 0;
  private ashFired = false;
  private currentAnim = '';
  private runDustAt = 0;
  /** Javelins slowly re-form in the quiver (one every JAVELIN_REGEN_MS while not full). */
  private regenAt = 0;

  constructor(
    private readonly lvl: World,
    scene: Phaser.Scene,
    x: number,
    feetY: number,
  ) {
    super(scene, x, feetY, rakanKey('rakan_idle'), 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.player);
    this.arcade.setSize(BODY_W, BODY_H);
    this.applyFacing();
    this.arcade.setMaxVelocity(400, T.maxFallSpeed);
    this.maxHealth = T.maxHealth + save.upgrade('vitality') + (hasSkin('sentinel') ? 1 : 0);
    this.health = this.maxHealth;
    this.maxAmmo = (WEAPONS.javelins?.ammo ?? 3) + save.upgrade('quiver') + (effectOf('javelins') === 'storm' ? 2 : 0);
    this.ammo = this.maxAmmo;
    this.anim('rakan_idle');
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
  get weapon(): WeaponDef {
    return WEAPONS[this.weaponId] ?? WEAPONS.khopesh!;
  }
  private get iframesMs(): number {
    return T.dodgeIframesMs + save.upgrade('windstep') * 80 + (hasSkin('stalker') ? 80 : 0);
  }
  get invulnerable(): boolean {
    const now = this.lvl.now;
    return (
      this.godMode ||
      this.mode === 'ash' ||
      now < this.iframesUntil ||
      (this.mode === 'dodge' && now - this.dodgeStart < this.iframesMs)
    );
  }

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
    this.play(rakanKey(key));
  }

  private showFrame(sheet: string, f: number): void {
    this.currentAnim = '';
    this.anims.stop();
    this.setTexture(rakanKey(sheet), f);
  }

  // ------------------------------------------------------------------ weapons

  swapWeapon(): void {
    const owned = WEAPON_ORDER.filter((w) => save.hasWeapon(w));
    if (owned.length < 2 || this.mode === 'attack') return;
    const i = owned.indexOf(this.weaponId);
    this.weaponId = owned[(i + 1) % owned.length]!;
    sfx('switch');
    this.lvl.onPlayerChanged();
  }

  equip(id: string): void {
    this.weaponId = id;
    this.lvl.onPlayerChanged();
  }

  refillAmmo(): void {
    this.ammo = this.maxAmmo;
    this.lvl.onPlayerChanged();
  }

  addAmmo(n = 1): boolean {
    if (this.ammo >= this.maxAmmo) return false;
    this.ammo = Math.min(this.maxAmmo, this.ammo + n);
    this.lvl.onPlayerChanged();
    return true;
  }

  heal(n: number): boolean {
    if (this.health >= this.maxHealth) return false;
    this.health = Math.min(this.maxHealth, this.health + n);
    this.lvl.onPlayerChanged();
    return true;
  }

  /** Damage after shop upgrades and the weapon variant. */
  private damageFor(a: AttackDef): number {
    let d = a.damage;
    const fx = effectOf(this.weaponId);
    if (this.weaponId === 'khopesh') {
      const edge = save.upgrade('edge');
      if (edge >= 1 && a.impact === 'heavy') d += 1;
      if (edge >= 2) d += 1;
      if (fx === 'swift' && a.impact === 'heavy') d += 1;
    } else if (this.weaponId === 'maul') d += save.upgrade('might') + (fx === 'obsidian' ? 2 : 0);
    return d;
  }

  /** The attack as this weapon variant performs it (timing, reach, effect, damage). */
  private tuned(a: AttackDef): AttackDef {
    const effect = effectOf(this.weaponId);
    const t: AttackDef = { ...a, effect, damage: this.damageFor(a) };
    if (effect === 'swift') {
      t.startup = Math.round(a.startup * 0.75);
      t.recovery = Math.round(a.recovery * 0.75);
      t.hitbox = { ...a.hitbox, w: a.hitbox.w + 8 };
    }
    return t;
  }

  // ------------------------------------------------------------------ main update

  tick(dt: number): void {
    const now = this.lvl.now;
    const b = this.arcade;
    const g = this.grounded;
    b.setMaxVelocity(400, T.maxFallSpeed);

    if (g) {
      this.lastGroundedAt = now;
      this.airAttacks = 0;
      this.airJumps = 0;
      if (!this.wasGrounded && this.mode !== 'dead') this.onLand();
    }
    this.wasGrounded = g;

    if (this.mode === 'move' || this.mode === 'attack') {
      const inp = this.lvl.controls;
      if (inp.consume('swap', now, 120)) this.swapWeapon();
      if (inp.consume('ash', now, 150)) {
        if (this.lvl.ashReady()) this.startAsh(now);
        else sfx('click');
      }
    }

    switch (this.mode) {
      case 'dead':
        b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
        break;
      case 'hurt':
        b.setVelocityX(approach(b.velocity.x, 0, (g ? T.groundDecel * 0.5 : T.airDecel) * dt));
        if (now >= this.stunUntil) this.mode = 'move';
        break;
      case 'dodge':
        this.updateDodge(now);
        break;
      case 'ash':
        this.updateAsh(now, dt);
        break;
      case 'attack':
        this.updateAttack(now, dt);
        break;
      case 'move':
        this.updateMove(now, dt);
        break;
    }

    this.regenAmmo(now);
    this.applyGravity();
    this.pickAnim(now);
    this.setAlpha(now < this.iframesUntil && this.mode !== 'dead' && Math.floor(now / 60) % 2 ? 0.35 : 1);
  }

  private regenAmmo(now: number): void {
    if (!save.hasWeapon('javelins') || this.mode === 'dead' || this.ammo >= this.maxAmmo) {
      this.regenAt = now + JAVELIN_REGEN_MS - save.upgrade('quiver') * REGEN_PER_QUIVER_MS;
      return;
    }
    if (now < this.regenAt) return;
    this.regenAt = now + JAVELIN_REGEN_MS - save.upgrade('quiver') * REGEN_PER_QUIVER_MS;
    this.ammo++;
    if (this.weaponId === 'javelins') sfx('tally');
    this.lvl.onPlayerChanged();
  }

  private onLand(): void {
    if (this.mode === 'move') this.landUntil = this.lvl.now + 110;
    this.lvl.feel.burst('dust', this.x, this.arcade.bottom, 5);
    sfx('land');
  }

  private run(dt: number, airScale = 1): void {
    const b = this.arcade;
    const dir = this.lvl.controls.axisX();
    const target = dir * T.runSpeed;
    const reversing = dir !== 0 && Math.sign(b.velocity.x) === -dir;
    let rate: number;
    if (this.grounded) rate = dir === 0 || reversing ? T.groundDecel : T.groundAccel;
    else rate = dir === 0 ? T.airDecel : T.airAccel;
    b.setVelocityX(approach(b.velocity.x, target, rate * airScale * dt));
    this.face(dir);
  }

  /** External pushes (wind). */
  push(vx: number): void {
    this.arcade.velocity.x += vx;
  }

  /** A jump is possible: on the ground (with coyote time) or a double jump is left. */
  private canJump(now: number): boolean {
    return now - this.lastGroundedAt <= T.coyoteMs || this.airJumps < T.airJumps;
  }

  private tryJump(now: number): boolean {
    const inp = this.lvl.controls;
    if (!inp.buffered('jump', now, T.jumpBufferMs) || !this.canJump(now)) return false;
    inp.consume('jump', now, T.jumpBufferMs);
    this.landUntil = 0;
    if (now - this.lastGroundedAt <= T.coyoteMs) {
      this.lastGroundedAt = -1e9;
      this.arcade.setVelocityY(-T.jumpVelocity);
      this.lvl.feel.burst('dust', this.x, this.arcade.bottom, 4);
      sfx('jump');
    } else {
      // double jump: a burst of embers under the feet
      this.airJumps++;
      this.arcade.setVelocityY(-T.doubleJumpVelocity);
      this.lvl.feel.burst('embers', this.x, this.arcade.bottom, 8);
      this.lvl.feel.burst('dust', this.x, this.arcade.bottom, 3);
      this.anim('rakan_jump', true);
      sfx('jump2');
    }
    return true;
  }

  private tryDodge(now: number): boolean {
    const cd = T.dodgeCooldownMs - save.upgrade('windstep') * 100 - (hasSkin('stalker') ? 120 : 0);
    if (!this.grounded || now - this.lastDodgeEnd < cd) return false;
    if (!this.lvl.controls.consume('dodge', now, T.jumpBufferMs)) return false;
    this.startDodge(now);
    return true;
  }

  private startDodge(now: number): void {
    this.face(this.lvl.controls.axisX());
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
    const b = this.arcade;
    if (this.grounded && Math.abs(b.velocity.x) > T.runSpeed * 0.8 && now > this.runDustAt) {
      this.runDustAt = now + 180;
      this.lvl.feel.burst('dust', this.x - this.facing * 5, b.bottom, 1);
      sfx('step');
    }
  }

  private updateDodge(now: number): void {
    const t = (now - this.dodgeStart) / T.dodgeMs;
    const top = T.dodgeSpeed * (hasSkin('stalker') ? 1.18 : 1);
    const speed = t < 0.7 ? top : top * (1 - (t - 0.7) / 0.3) * 0.8 + 20;
    this.arcade.setVelocityX(this.facing * speed);
    if (t > 0.5 && this.tryJump(now)) {
      this.mode = 'move';
      this.lastDodgeEnd = now;
      return;
    }
    if (now >= this.dodgeEnd) {
      this.mode = 'move';
      this.lastDodgeEnd = now;
    }
  }

  // ------------------------------------------------------------------ Ash Strike

  private startAsh(now: number): void {
    this.mode = 'ash';
    this.atk = null;
    this.ashStart = now;
    this.ashFired = false;
    this.arcade.setVelocity(0, Math.min(this.arcade.velocity.y, 0));
  }

  private updateAsh(now: number, dt: number): void {
    const b = this.arcade;
    b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
    if (!this.grounded) b.setVelocityY(Math.min(b.velocity.y, 40)); // hang in the air while gathering
    const t = now - this.ashStart;
    if (!this.ashFired && t >= ASH_HIT_MS) {
      this.ashFired = true;
      this.lvl.ashStrike(this.x, this.y - 12);
    }
    if (t >= ASH_MS) this.mode = 'move';
  }

  // ------------------------------------------------------------------ attacks

  private startAttack(now: number): void {
    const w = this.weapon;
    const air = !this.grounded;
    if (w.combo[0]?.ranged && this.ammo <= 0) {
      sfx('click');
      this.lvl.toast('No javelins. Pick them up again.');
      return;
    }
    if (air) {
      if (this.airAttacks >= 2) return;
      this.airAttacks++;
      this.atk = this.tuned(w.air);
      this.airAtk = true;
      this.comboIndex = 0;
    } else {
      const chained = this.atk === null && now - this.lastAttackEnd <= T.comboWindowMs;
      this.comboIndex = chained ? (this.comboIndex + 1) % w.combo.length : 0;
      this.atk = this.tuned(w.combo[this.comboIndex]!);
      this.airAtk = false;
    }
    this.face(this.lvl.controls.axisX());
    this.mode = 'attack';
    this.queued = null;
    this.setPhase('startup', now, this.atk.startup);
    sfx(this.atk.ranged ? 'throw' : this.atk.impact === 'heavy' ? 'swingHeavy' : 'swing');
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

    if (inp.consume('attack', now, T.attackBufferMs)) this.queued = 'attack';
    else if (inp.consume('dodge', now, T.attackBufferMs)) this.queued = 'dodge';
    else if (inp.buffered('jump', now, T.attackBufferMs) && this.phase !== 'startup') this.queued = 'jump';

    if (air) this.run(dt, 0.6);
    else b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * 0.6 * dt));
    if (this.airAtk && !a.ranged && b.velocity.y > T.airAttackMaxFall) b.setVelocityY(T.airAttackMaxFall);

    if (this.phase === 'startup' && now >= this.phaseEnd) {
      this.setPhase('active', now, a.active);
      this.hitSet.clear();
      if (!air && a.lunge) b.setVelocityX(this.facing * a.lunge * 2.2);
      if (a.fx) this.lvl.feel.fx(a.fx as 'slash1', this.x, b.bottom, this.facing);
      if (a.ranged) {
        this.ammo--;
        this.lvl.throwJavelin(this.x + this.facing * 8, b.bottom - 18, this.facing, a);
        this.lvl.onPlayerChanged();
      } else if (a.anim === 'maul' && this.grounded) {
        // the maul head hits the floor: dust + a small shake even on a miss
        this.lvl.feel.burst('dust', this.x + this.facing * 26, b.bottom, 10);
        this.lvl.feel.shake(T.shakeLight * 1.5, 120);
        if (a.effect === 'quake') this.lvl.shockwave(this.x + this.facing * 26, b.bottom, this.facing);
      }
    }
    if (this.phase === 'active') {
      if (!a.ranged) {
        const hits = this.lvl.playerAttack(this.attackRect(a.hitbox), a, this.facing, this.hitSet);
        if (hits > 0 && this.airAtk) {
          b.setVelocityY(-T.airAttackBounce);
          this.airAttacks = 0;
          this.airJumps = 0; // hitting a foe in the air gives the double jump back
        }
      }
      if (now >= this.phaseEnd) this.setPhase('recovery', now, a.recovery);
    } else if (this.phase === 'recovery') {
      if (this.queued === 'jump' && this.canJump(now)) {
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

  activeHitbox(): Phaser.Geom.Rectangle | null {
    return this.mode === 'attack' && this.phase === 'active' && this.atk && !this.atk.ranged
      ? this.attackRect(this.atk.hitbox)
      : null;
  }

  // ------------------------------------------------------------------ physics

  private applyGravity(): void {
    const b = this.arcade;
    const vy = b.velocity.y;
    let mult: number;
    if (this.grounded) mult = 1;
    else if (vy < 0) {
      // every jump is full height: no need to hold the button
      mult = Math.abs(vy) < T.apexHangSpeed ? 0.5 : 1;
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
      case 'dodge':
        return;
      case 'hurt':
        this.anim('rakan_hurt');
        return;
      case 'ash': {
        const f = Math.min(5, Math.floor(((now - this.ashStart) / ASH_MS) * 6));
        this.showFrame('rakan_ash', f);
        return;
      }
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
    this.lvl.onPlayerChanged();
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

  /** Respawn (checkpoint) or revive in place (Rise Again). */
  respawn(x: number, feetY: number): void {
    this.health = this.maxHealth;
    this.mode = 'move';
    this.atk = null;
    this.arcade.reset(x, feetY);
    this.iframesUntil = this.lvl.now + 1200;
    this.anim('rakan_idle', true);
    this.lvl.onPlayerChanged();
  }

  fellIntoSpikes(x: number, feetY: number): void {
    if (this.mode === 'dead') return;
    const wasInv = this.iframesUntil;
    const god = this.godMode;
    this.iframesUntil = 0;
    this.godMode = false;
    if (this.mode === 'ash' || this.mode === 'dodge') this.mode = 'move';
    this.hurt(T.spikeDamage, this.x);
    this.godMode = god;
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
