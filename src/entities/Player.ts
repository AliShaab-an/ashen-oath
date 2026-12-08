import Phaser from 'phaser';
import { T } from '../config/tuning';
import { save } from '../core/Save';
import { sfx } from '../core/Sfx';
import { DEPTH } from '../core/depth';
import type { Feel } from '../core/Feel';
import {
  abilityDamage,
  abilityLevel,
  armorBonus,
  armorMult,
  hasShield,
  parryWindowMs,
  effectOf,
  healthBonus,
  rakanKey,
  slotAbility,
  weaponDamageMult,
  weaponSpeedMult,
} from '../core/Loadout';
import type { AbilityDef } from '../data/catalog';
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
  /** Weapon specials. */
  spinSlash(x: number, y: number, damage: number, radius: number, effect: string, hitSet: Set<unknown>): number;
  /** Sayf al-Ahd: two arcs in front; hits two foes at once and splits incoming arrows. */
  forkedStrike(x: number, y: number, facing: 1 | -1, damage: number, hitSet: Set<unknown>): void;
  groundSlam(x: number, y: number, damage: number, radius: number, effect: string): void;
  piercingThrow(x: number, y: number, facing: 1 | -1, damage: number, speed: number, effect: string): void;
  /** Abilities. */
  lionBegin(): void;
  spearVolley(x: number, y: number, facing: 1 | -1, damage: number, speed: number): void;
  warCry(x: number, y: number, radius: number, stunMs: number): void;
  /** Down strike landed on the floor (Quake Maul shockwave, dust). */
  plungeLanded(x: number, y: number, a: AttackDef): void;
  plungeBounced(): void;
  onPlayerChanged(): void;
  /** Solid tile (or crumble) at a world point: used for ledge grabs. */
  isSolidAt(x: number, y: number): boolean;
  onPlayerDeath(): void;
  toast(text: string): void;
  /** The ladder (a world-space rectangle, one tile wide) whose column is near x and that spans y, if any. */
  ladderAt(x: number, y: number): Phaser.Geom.Rectangle | null;
}

export type PlayerMode = 'move' | 'attack' | 'plunge' | 'dash' | 'parry' | 'hang' | 'climb' | 'ladder' | 'special' | 'cast' | 'ash' | 'hurt' | 'dead';
type Phase = 'startup' | 'active' | 'recovery';

const BODY_W = 12;
const BODY_H = 26;
const ASH_MS = 680;
const ASH_HIT_MS = 300;
const JAVELIN_REGEN_MS = 3500;
const SPIN_MS = 380;
const SLAM_MS = 520;
const SLAM_HIT_MS = 260;
const CAST_MS = 220;
/** Pose sheet suffix per weapon family (rakan_parry, rakan_parry_maul, rakan_parry_jav...). */
const POSE: Record<string, string> = { khopesh: '', maul: '_maul', javelins: '_jav', sayf: '' };
const CLIMB_MS = 230;
/** Hanging: the body top sits this far below the ledge top (hands on the edge). */
const HANG_DROP = 4;

/**
 * Rakan. A small state machine (move / attack / plunge / dash / parry / ash / hurt / dead) with
 * acceleration-based running, coyote time, jump buffering, double jump, fast fall, apex hang,
 * buffered combos, cancels from attack recovery, a dash with i-frames (one in the air), a parry
 * on its own button, a down strike that bounces off foes, three weapons and the Ash Strike.
 * The loadout (armor, weapon family upgrades and version, abilities) is applied here.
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
  /** Set by the level each frame: standing in quicksand (slow, sinking, weak jumps). */
  inSand = false;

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
  private queued: 'attack' | 'jump' | 'dash' | null = null;
  private hitSet = new Set<unknown>();
  private airAttacks = 0;
  private airJumps = 0;
  private dashStart = -1e9;
  private dashEnd = -1e9;
  private airDashes = 0;
  private ghostAt = 0;
  private parryStart = -1e9;
  private parryHit = false;
  private parryEndAt = 0;
  private ledge = { x: 0, top: 0 };
  private hangAt = 0;
  private lastHangEnd = -1e9;
  private climbStart = 0;
  private climbFrom = { x: 0, y: 0 };
  private iframesUntil = 0;
  private stunUntil = 0;
  private ashStart = 0;
  private ashFired = false;
  private currentAnim = '';
  private runDustAt = 0;
  /** Javelins slowly re-form in the quiver (one every JAVELIN_REGEN_MS while not full). */
  private regenAt = 0;
  /** Weapon special + ability cooldowns (ready at this game time). */
  private specialReadyAt = 0;
  private abilityReadyAt: Record<string, number> = {};
  private specialStart = 0;
  private specialFired = 0;
  private castStart = 0;
  /** Sand Veil: blocks every hit until then. */
  veilUntil = 0;
  /** The shield is up past the parry window (PARRY held): frontal hits are blocked. */
  blocking = false;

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
    this.maxHealth = T.maxHealth + healthBonus();
    this.health = this.maxHealth;
    this.maxAmmo = (WEAPONS.javelins?.ammo ?? 3) + save.weaponLevel('javelins', 'ammo') + (effectOf('javelins') === 'storm' ? 2 : 0);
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
    return T.dashIframesMs;
  }
  private get dashCooldown(): number {
    return T.dashCooldownMs / armorMult('dash');
  }
  /** Sand Wanderer: faster run and dash. */
  private get speedMult(): number {
    return armorMult('speed') * (this.lvl.controls.carry === 'carry' ? 0.6 : 1);
  }
  get invulnerable(): boolean {
    const now = this.lvl.now;
    return (
      this.godMode ||
      this.mode === 'ash' ||
      now < this.iframesUntil ||
      (this.mode === 'dash' && now - this.dashStart < this.iframesMs)
    );
  }
  /** The guard is up: enemy attacks and projectiles that touch Rakan now are parried. */
  get parrying(): boolean {
    return this.mode === 'parry' && !this.parryHit && this.lvl.now - this.parryStart < parryWindowMs();
  }
  /** 0..1 dash recharge for the HUD / touch button (1 = ready). */
  dashCharge(): number {
    if (this.mode === 'dash') return 0;
    if (!this.grounded && this.airDashes >= T.airDashes) return 0;
    return Phaser.Math.Clamp((this.lvl.now - this.dashEnd) / this.dashCooldown, 0, 1);
  }
  /** 0..1 weapon special recharge. */
  specialCharge(): number {
    const cd = this.weapon.special?.cooldownMs ?? 1;
    return Phaser.Math.Clamp(1 - (this.specialReadyAt - this.lvl.now) / cd, 0, 1);
  }
  /** 0..1 recharge of an ability slot (Ash Strike: the Ash meter decides, so always 1 here). */
  abilityCharge(slot: 0 | 1): number {
    const a = slotAbility(slot);
    if (!a || a.usesAsh) return 1;
    return Phaser.Math.Clamp(1 - ((this.abilityReadyAt[a.id] ?? 0) - this.lvl.now) / a.cooldownMs, 0, 1);
  }
  /** 0..1 parry recharge (1 = ready). */
  parryCharge(): number {
    return Phaser.Math.Clamp((this.lvl.now - this.parryStart) / T.parryCooldownMs, 0, 1);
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
    const owned = WEAPON_ORDER.filter((w) => save.hasWeapon(w) && !(w === 'khopesh' && save.data.khopeshBroken));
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

  /** Damage after the family upgrade and the forged version. */
  private damageFor(a: AttackDef): number {
    let d = a.damage;
    const fx = effectOf(this.weaponId);
    if (fx === 'swift' && a.impact === 'heavy') d += 1;
    if (fx === 'obsidian') d += 2;
    return d * weaponDamageMult(this.weaponId);
  }

  /** The attack as this weapon version performs it (timing, reach, effect, damage). */
  private tuned(a: AttackDef): AttackDef {
    const effect = effectOf(this.weaponId);
    const t: AttackDef = { ...a, effect, damage: this.damageFor(a) };
    const speed = weaponSpeedMult(this.weaponId) * (effect === 'swift' ? 0.75 : 1);
    t.startup = Math.round(a.startup * speed);
    t.recovery = Math.round(a.recovery * speed);
    if (effect === 'swift') t.hitbox = { ...a.hitbox, w: a.hitbox.w + 8 };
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
      this.airDashes = 0;
      if (!this.wasGrounded && this.mode !== 'dead') this.onLand();
    }
    this.wasGrounded = g;

    if (this.mode === 'move' || this.mode === 'attack') {
      const inp = this.lvl.controls;
      if (this.mode === 'move' && this.tryLadder(now)) return this.endTick(now);
      if (this.tryParry(now)) return this.endTick(now);
      if (inp.consume('swap', now, 120)) this.swapWeapon();
      if (inp.consume('ability1', now, 150)) this.useAbility(0, now);
      else if (inp.consume('ability2', now, 150)) this.useAbility(1, now);
      else if (inp.consume('special', now, 150)) this.trySpecial(now);
    }

    switch (this.mode) {
      case 'dead':
        b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
        break;
      case 'hurt':
        b.setVelocityX(approach(b.velocity.x, 0, (g ? T.groundDecel * 0.5 : T.airDecel) * dt));
        if (now >= this.stunUntil) this.mode = 'move';
        break;
      case 'dash':
        this.updateDash(now);
        break;
      case 'parry':
        this.updateParry(now, dt);
        break;
      case 'plunge':
        this.updatePlunge(now);
        break;
      case 'hang':
        this.updateHang(now);
        break;
      case 'climb':
        this.updateClimb(now);
        break;
      case 'ladder':
        this.updateLadder(now);
        break;
      case 'ash':
        this.updateAsh(now, dt);
        break;
      case 'special':
        this.updateSpecial(now, dt);
        break;
      case 'cast':
        this.arcade.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
        if (now - this.castStart >= CAST_MS) this.mode = 'move';
        break;
      case 'attack':
        this.updateAttack(now, dt);
        break;
      case 'move':
        this.updateMove(now, dt);
        break;
    }
    this.endTick(now);
  }

  private endTick(now: number): void {
    if (this.mode !== 'special' && this.flipX !== this.facing < 0) this.setFlipX(this.facing < 0);
    this.regenAmmo(now);
    this.applyGravity();
    this.pickAnim(now);
    this.setAlpha(now < this.iframesUntil && this.mode !== 'dead' && Math.floor(now / 60) % 2 ? 0.35 : 1);
  }

  private regenAmmo(now: number): void {
    const regen = JAVELIN_REGEN_MS - save.weaponLevel('javelins', 'ammo') * (WEAPONS.javelins?.upgrades.ammo?.regenFasterMs ?? 0);
    if (!save.hasWeapon('javelins') || this.mode === 'dead' || this.ammo >= this.maxAmmo) {
      this.regenAt = now + regen;
      return;
    }
    if (now < this.regenAt) return;
    this.regenAt = now + regen;
    this.ammo++;
    if (this.weaponId === 'javelins') sfx('tally');
    this.lvl.onPlayerChanged();
  }

  private onLand(): void {
    if (this.mode === 'move') this.landUntil = this.lvl.now + 110;
    this.lvl.feel.burst('dust', this.x, this.arcade.bottom, 5);
    sfx('land');
  }

  /** A cutscene walks the hero: -1 / 1 while walking, null otherwise (the buttons are locked then). */
  scriptAxis: number | null = null;

  private run(dt: number, airScale = 1): void {
    const b = this.arcade;
    const dir = this.scriptAxis ?? this.lvl.controls.axisX();
    const target = dir * T.runSpeed * this.speedMult * (this.inSand ? 0.4 : 1);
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
    return this.inSand || now - this.lastGroundedAt <= T.coyoteMs || this.airJumps < T.airJumps;
  }

  private tryJump(now: number): boolean {
    const inp = this.lvl.controls;
    if (!inp.buffered('jump', now, T.jumpBufferMs) || !this.canJump(now)) return false;
    inp.consume('jump', now, T.jumpBufferMs);
    this.landUntil = 0;
    if (this.inSand || now - this.lastGroundedAt <= T.coyoteMs) {
      this.lastGroundedAt = -1e9;
      this.arcade.setVelocityY(-T.jumpVelocity * (this.inSand ? 0.75 : 1));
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

  // ------------------------------------------------------------------ ladder

  private ladder: Phaser.Geom.Rectangle | null = null;
  /** distance climbed (drives the climbing pose: hands and feet alternate) */
  climbPhase = 0;
  private ladderOff = 0;

  /** UP next to a ladder grabs it; DOWN on the top of one climbs down onto it. */
  private tryLadder(now: number): boolean {
    const inp = this.lvl.controls;
    if (this.inSand || (!inp.down.up && !inp.down.down) || now - this.ladderOff < 220) return false;
    const b = this.arcade;
    const feet = b.bottom;
    let lad: Phaser.Geom.Rectangle | null = null;
    // UP: grab a ladder the body overlaps (below its top floor, so UP on a ladder's top still jumps)
    if (inp.down.up) {
      lad = this.lvl.ladderAt(b.center.x, feet - 6);
      if (lad && (feet < lad.y + 20 || feet > lad.bottom + 1)) lad = null;
    }
    // DOWN while standing on the top of a ladder: climb down onto it
    if (!lad && inp.down.down && this.grounded) {
      const l = this.lvl.ladderAt(b.center.x, feet + 6);
      if (l && feet <= l.y + 18) lad = l;
    }
    if (!lad) return false;
    this.ladder = lad;
    this.mode = 'ladder';
    this.atk = null;
    this.queued = null;
    this.airJumps = 0;
    this.airDashes = 0;
    this.airAttacks = 0;
    inp.consume('jump', now, 300); // the UP press also counted as a jump
    b.setAllowGravity(false);
    b.checkCollision.none = true;
    b.setVelocity(0, 0);
    b.reset(lad.centerX, Math.min(feet, lad.bottom));
    return true;
  }

  private leaveLadder(now: number, x: number, y: number): void {
    const b = this.arcade;
    this.mode = 'move';
    this.ladder = null;
    this.ladderOff = now;
    b.setAllowGravity(true);
    b.checkCollision.none = false;
    b.reset(x, y);
  }

  private updateLadder(now: number): void {
    const lad = this.ladder;
    const inp = this.lvl.controls;
    const b = this.arcade;
    if (!lad) {
      this.leaveLadder(now, this.x, this.y);
      return;
    }
    // jump off (Space / Z, with a direction): up and away; no attacking or dashing while climbing
    if (inp.consumeJumpOnly(now, 120)) {
      const dir = inp.axisX();
      this.leaveLadder(now, b.center.x + dir * 3, b.bottom);
      b.setVelocity(dir * 150, -T.jumpVelocity * 0.85);
      if (dir) this.face(dir);
      this.lastGroundedAt = -1e9;
      sfx('jump');
      return;
    }
    const up = inp.down.up;
    const down = inp.down.down;
    const vy = up ? -62 : down ? 120 : 0; // down is a fast slide
    b.setVelocity(0, vy);
    if (vy !== 0) this.climbPhase += (Math.abs(vy) * 0.016) / 9;
    if (down && vy > 100 && now > this.runDustAt) {
      this.runDustAt = now + 140;
      this.lvl.feel.burst('dust', b.center.x, b.bottom - 4, 1);
    }
    const bottom = lad.bottom;
    const topFloor = lad.y + 16; // the feet height of the floor at the top
    if (vy > 0 && b.bottom >= bottom - 1) {
      this.leaveLadder(now, lad.centerX, bottom);
      this.lastGroundedAt = now;
      return;
    }
    if (vy < 0 && b.bottom <= topFloor + 1) {
      this.leaveLadder(now, lad.centerX, topFloor);
      this.lastGroundedAt = now;
      return;
    }
    // stepping off sideways at the foot of the ladder
    const dx = inp.axisX();
    if (dx !== 0 && b.bottom >= bottom - 3 && !up) {
      this.leaveLadder(now, lad.centerX + dx * 4, bottom);
      this.face(dx);
      this.lastGroundedAt = now;
    }
  }

  // ------------------------------------------------------------------ ledge hang / climb

  /** Falling past a ledge corner while moving toward it: grab it. */
  private tryLedge(now: number): boolean {
    const b = this.arcade;
    const inp = this.lvl.controls;
    if (this.grounded || this.inSand || b.velocity.y < -20 || now - this.lastHangEnd < 280 || inp.down.down) return false;
    const toward = inp.axisX() === this.facing || (this.facing > 0 ? b.blocked.right : b.blocked.left);
    if (!toward) return false;
    const solid = (x: number, y: number): boolean => this.lvl.isSolidAt(x, y);
    const fx = this.facing > 0 ? b.right + 2 : b.left - 2;
    const top = Math.floor((b.top + 8) / 16) * 16; // the tile row whose top edge is near the hands
    if (top < b.top - 7 || top > b.top + 8) return false;
    if (!solid(fx, top + 4) || solid(fx, top - 4) || solid(fx, top - 20)) return false; // a corner, with room above
    if (solid(b.center.x, top - 4) || solid(b.center.x, top + 2)) return false; // nothing over Rakan's own head
    const edge = this.facing > 0 ? Math.floor(fx / 16) * 16 : Math.floor(fx / 16) * 16 + 16;
    this.ledge = { x: edge, top };
    this.mode = 'hang';
    this.atk = null;
    this.hangAt = now;
    this.airJumps = 0;
    this.airDashes = 0;
    this.airAttacks = 0;
    b.setAllowGravity(false);
    b.setVelocity(0, 0);
    b.reset(edge - this.facing * (BODY_W / 2), top + HANG_DROP + BODY_H);
    this.lvl.feel.burst('dust', edge, top, 3);
    sfx('step');
    return true;
  }

  private updateHang(now: number): void {
    const b = this.arcade;
    const inp = this.lvl.controls;
    b.setVelocity(0, 0);
    const away = inp.axisX() === -this.facing;
    if (inp.consume('jump', now, T.jumpBufferMs)) {
      this.releaseBody();
      this.mode = 'move';
      this.lastHangEnd = now;
      if (away) {
        // leap away from the wall
        this.face(-this.facing);
        b.setVelocity(this.facing * T.runSpeed, -T.jumpVelocity * 0.9);
        sfx('jump');
      } else this.startClimb(now);
      return;
    }
    if (inp.down.down || (away && now - this.hangAt > 120)) {
      this.releaseBody();
      this.mode = 'move';
      this.lastHangEnd = now;
      return;
    }
    if ((inp.down.up || inp.axisX() === this.facing) && now - this.hangAt > 140) this.startClimb(now);
    else if (inp.consume('attack', now, T.attackBufferMs)) this.startClimb(now);
  }

  private startClimb(now: number): void {
    this.mode = 'climb';
    this.climbStart = now;
    this.climbFrom = { x: this.x, y: this.y };
    const b = this.arcade;
    b.setAllowGravity(false);
    b.checkCollision.none = true;
    b.setVelocity(0, 0);
    sfx('jump');
  }

  private updateClimb(now: number): void {
    const t = Math.min(1, (now - this.climbStart) / CLIMB_MS);
    const b = this.arcade;
    const endX = this.ledge.x + this.facing * 7;
    const endY = this.ledge.top;
    // up first, then over the edge
    const up = Math.min(1, t / 0.6);
    const over = Math.max(0, (t - 0.45) / 0.55);
    b.reset(this.climbFrom.x + (endX - this.climbFrom.x) * over, this.climbFrom.y + (endY - this.climbFrom.y) * up);
    if (t >= 1) {
      this.releaseBody();
      b.reset(endX, endY);
      this.mode = 'move';
      this.lastHangEnd = now;
      this.landUntil = now + 90;
      this.lvl.feel.burst('dust', endX, endY, 4);
    }
  }

  /** Back to normal physics after a hang / climb. */
  private releaseBody(): void {
    const b = this.arcade;
    b.setAllowGravity(true);
    b.checkCollision.none = false;
  }

  // ------------------------------------------------------------------ dash

  private canDash(): boolean {
    return this.dashCharge() >= 1;
  }

  private tryDash(now: number): boolean {
    if (!this.lvl.controls.buffered('dash', now, T.jumpBufferMs) || !this.canDash()) return false;
    this.lvl.controls.consume('dash', now, T.jumpBufferMs);
    this.startDash(now);
    return true;
  }

  private startDash(now: number): void {
    this.face(this.lvl.controls.axisX());
    if (!this.grounded) this.airDashes++;
    this.mode = 'dash';
    this.atk = null;
    this.dashStart = now;
    this.dashEnd = now + T.dashMs;
    this.ghostAt = 0;
    this.landUntil = 0;
    this.arcade.setVelocityY(0);
    this.lvl.feel.burst('dust', this.x - this.facing * 4, this.arcade.bottom, 6);
    this.lvl.feel.burst('embers', this.x - this.facing * 6, this.y - 12, 4);
    sfx('dodge');
  }

  private updateDash(now: number): void {
    const b = this.arcade;
    const t = (now - this.dashStart) / T.dashMs;
    const top = T.dashSpeed * this.speedMult;
    b.setVelocityX(this.facing * (t < 0.75 ? top : top * 0.6));
    b.setVelocityY(0); // a dash holds its height, also in the air
    if (now >= this.ghostAt) {
      this.ghostAt = now + 28;
      this.ghost();
    }
    if (t > 0.45 && this.tryJump(now)) {
      this.endDash(now);
      return;
    }
    if (t > 0.5 && this.lvl.controls.buffered('attack', now, T.attackBufferMs)) {
      this.endDash(now);
      this.lvl.controls.consume('attack', now, T.attackBufferMs);
      this.startAttack(now);
      return;
    }
    if (now >= this.dashEnd) this.endDash(now);
  }

  private endDash(now: number): void {
    this.mode = 'move';
    this.dashEnd = Math.min(this.dashEnd, now);
    const b = this.arcade;
    b.setVelocityX(this.facing * Math.min(Math.abs(b.velocity.x), T.runSpeed));
  }

  /** Fading after-image (dash / plunge trail). */
  private ghost(): void {
    const g = this.scene.add
      .image(this.x, this.y, this.texture.key, this.frame.name)
      .setOrigin(this.originX, this.originY)
      .setFlipX(this.flipX)
      .setDepth(DEPTH.player - 1)
      .setTintFill(0xff6e28)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() });
  }

  // ------------------------------------------------------------------ parry

  private tryParry(now: number): boolean {
    const inp = this.lvl.controls;
    if (!inp.buffered('parry', now, 90)) return false;
    if (this.parryCharge() < 1) return false;
    inp.consume('parry', now, 90);
    this.mode = 'parry';
    this.atk = null;
    this.queued = null;
    this.parryStart = now;
    this.parryHit = false;
    this.face(inp.axisX());
    sfx('parryWhiff');
    return true;
  }

  /** Called by the level when the guard caught an attack or a projectile. */
  parrySuccess(fromX: number): void {
    const now = this.lvl.now;
    this.parryHit = true;
    this.face(fromX >= this.x ? 1 : -1);
    this.iframesUntil = Math.max(this.iframesUntil, now + 260);
    // a clean parry recharges almost at once, so a crowd can be parried in a row
    this.parryStart = Math.min(this.parryStart, now - T.parryCooldownMs + 140);
    this.parryEndAt = now + 110;
  }

  private updateParry(now: number, dt: number): void {
    const b = this.arcade;
    if (this.grounded) b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
    else {
      this.run(dt, 0.35);
      if (b.velocity.y > 60) b.setVelocityY(60); // the guard slows a fall a little
    }
    if (this.parryHit) {
      // after a successful parry: free to act right away (counter-attack!)
      if (now >= this.parryEndAt || this.lvl.controls.buffered('attack', now, T.attackBufferMs)) this.mode = 'move';
      return;
    }
    if (hasShield() && this.lvl.controls.down.parry && now - this.parryStart >= parryWindowMs()) {
      this.blocking = true; // the shield stays up while PARRY is held
      return;
    }
    this.blocking = false;
    if (now - this.parryStart >= parryWindowMs() + T.parryRecoveryMs) this.mode = 'move';
  }

  // ------------------------------------------------------------------ down strike

  private startPlunge(now: number): void {
    const a = this.tuned(this.weapon.plunge ?? WEAPONS.khopesh!.plunge);
    this.atk = a;
    this.mode = 'plunge';
    this.queued = null;
    this.hitSet.clear();
    this.setPhase('startup', now, a.startup);
    this.arcade.setVelocity(this.arcade.velocity.x * 0.3, -40);
    sfx('swing');
  }

  private updatePlunge(now: number): void {
    const a = this.atk;
    const b = this.arcade;
    if (!a) {
      this.mode = 'move';
      return;
    }
    if (this.phase === 'startup') {
      b.setVelocity(0, Math.min(b.velocity.y, 0) * 0.8);
      if (now >= this.phaseEnd) {
        this.setPhase('active', now, a.active);
        sfx('plunge');
      }
      return;
    }
    if (this.phase === 'active') {
      b.setMaxVelocity(400, T.plungeSpeed);
      b.setVelocity(this.lvl.controls.axisX() * 30, T.plungeSpeed);
      if (now >= this.ghostAt) {
        this.ghostAt = now + 40;
        this.ghost();
      }
      const hits = this.lvl.playerAttack(this.attackRect(a.hitbox), a, this.facing, this.hitSet);
      if (hits > 0) {
        // bounce off the foe: jumps, dashes and air attacks come back
        b.setVelocityY(-T.plungeBounce);
        this.lvl.plungeBounced();
        this.airJumps = 0;
        this.airDashes = 0;
        this.airAttacks = 0;
        this.atk = null;
        this.mode = 'move';
        this.lvl.feel.burst('embers', this.x, b.bottom, 10);
        return;
      }
      if (this.grounded || now >= this.phaseEnd) {
        // landed: one last strike around the feet (breaks pots, cracked floors with the maul)
        const r = this.attackRect({ x: a.hitbox.x - 6, y: -14, w: a.hitbox.w + 12, h: 18 });
        this.lvl.playerAttack(r, a, this.facing, this.hitSet);
        this.lvl.plungeLanded(this.x, b.bottom, a);
        b.setVelocityX(0);
        this.setPhase('recovery', now, a.recovery);
      }
      return;
    }
    b.setVelocityX(0);
    if (now >= this.phaseEnd) {
      this.atk = null;
      this.mode = 'move';
      this.landUntil = 0;
    }
  }

  private updateMove(now: number, dt: number): void {
    this.run(dt);
    if (this.tryLedge(now)) return;
    if (this.tryJump(now)) return;
    if (this.tryDash(now)) return;
    if (this.lvl.controls.consume('attack', now, T.attackBufferMs)) this.startAttack(now);
    const b = this.arcade;
    if (this.grounded && Math.abs(b.velocity.x) > T.runSpeed * 0.8 && now > this.runDustAt) {
      this.runDustAt = now + 180;
      this.lvl.feel.burst('dust', this.x - this.facing * 5, b.bottom, 1);
      sfx('step');
    }
  }

  // ------------------------------------------------------------------ weapon special

  private trySpecial(now: number): void {
    const sp = this.weapon.special;
    if (!sp) return;
    if (now < this.specialReadyAt) {
      sfx('click');
      return;
    }
    this.specialReadyAt = now + sp.cooldownMs;
    this.mode = 'special';
    this.atk = null;
    this.specialStart = now;
    this.specialFired = 0;
    this.hitSet.clear();
    const b = this.arcade;
    const fx = effectOf(this.weaponId);
    const dmg = sp.damage * weaponDamageMult(this.weaponId) * (fx === 'obsidian' ? 1.5 : 1);
    if (this.weaponId === 'javelins') {
      // Piercing Throw: instant, no ammo
      this.lvl.piercingThrow(this.x + this.facing * 8, b.bottom - 18, this.facing, dmg, sp.speed ?? 460, fx);
      sfx('throw');
    } else if (this.weaponId === 'khopesh') {
      b.setVelocity(b.velocity.x * 0.4, Math.min(b.velocity.y, -60));
      sfx('swingHeavy');
    } else if (this.weaponId === 'sayf') {
      b.setVelocity(this.facing * 70, Math.min(b.velocity.y, -30));
      sfx('swingHeavy');
    } else {
      b.setVelocityX(0);
      if (!this.grounded) b.setVelocityY(-80);
      sfx('swingHeavy');
    }
    this.lvl.onPlayerChanged();
  }

  private updateSpecial(now: number, dt: number): void {
    const sp = this.weapon.special;
    const b = this.arcade;
    const t = now - this.specialStart;
    const fx = effectOf(this.weaponId);
    const dmg = sp.damage * weaponDamageMult(this.weaponId) * (fx === 'obsidian' ? 1.5 : 1);
    if (this.weaponId === 'khopesh') {
      // Spinning Slash: two whirling hits around Rakan
      this.run(dt, 0.5);
      if (b.velocity.y > 40) b.setVelocityY(40);
      const hits = sp.hits ?? 2;
      const every = SPIN_MS / (hits + 1);
      if (this.specialFired < hits && t >= every * (this.specialFired + 1)) {
        this.specialFired++;
        this.hitSet.clear();
        this.lvl.spinSlash(this.x, b.center.y, dmg, sp.radius ?? 36, fx, this.hitSet);
      }
      if (t >= SPIN_MS) this.mode = 'move';
      return;
    }
    if (this.weaponId === 'sayf') {
      // Forked Strike: a short lunge, then both arcs at once
      this.run(dt, 0.35);
      if (b.velocity.y > 40) b.setVelocityY(40);
      if (!this.specialFired && t >= 110) {
        this.specialFired = 1;
        this.hitSet.clear();
        this.lvl.forkedStrike(this.x, b.center.y, this.facing, dmg, this.hitSet);
      }
      if (t >= 380) this.mode = 'move';
      return;
    }
    if (this.weaponId === 'maul') {
      // Ground Slam: wind up, smash
      b.setVelocityX(approach(b.velocity.x, 0, T.groundDecel * dt));
      if (!this.specialFired && t >= SLAM_HIT_MS && (this.grounded || t > SLAM_HIT_MS + 300)) {
        this.specialFired = 1;
        const r = (sp.radius ?? 90) * (fx === 'quake' ? 2 : 1);
        this.lvl.groundSlam(this.x + this.facing * 20, b.bottom, dmg, r, fx);
      }
      if (t >= SLAM_MS) this.mode = 'move';
      return;
    }
    if (t >= 200) this.mode = 'move';
  }

  // ------------------------------------------------------------------ abilities

  private useAbility(slot: 0 | 1, now: number): void {
    const a = slotAbility(slot);
    if (!a) {
      sfx('click');
      return;
    }
    if (a.usesAsh) {
      if (this.lvl.ashReady()) this.startAsh(now);
      else sfx('click');
      return;
    }
    if (now < (this.abilityReadyAt[a.id] ?? 0)) {
      sfx('click');
      return;
    }
    this.abilityReadyAt[a.id] = now + a.cooldownMs;
    this.cast(a, now);
    this.lvl.onPlayerChanged();
  }

  private cast(a: AbilityDef, now: number): void {
    const b = this.arcade;
    if (a.id === 'bolt') {
      // Spear Volley
      this.mode = 'cast';
      this.atk = null;
      this.castStart = now;
      this.face(this.lvl.controls.axisX());
      this.lvl.spearVolley(this.x + this.facing * 10, b.bottom - 17, this.facing, abilityDamage(a) * 0.7, a.speed ?? 340);
    } else if (a.id === 'veil') {
      // War Cry: a shout that staggers nearby foes; arrows near Rakan are knocked away for a moment
      this.mode = 'cast';
      this.atk = null;
      this.castStart = now;
      this.veilUntil = now + 500;
      const ms = (a.stunMs ?? 1100) + (a.perLevelMs ?? 0) * (abilityLevel(a.id) - 1);
      this.lvl.warCry(this.x, b.center.y, a.radius ?? 70, ms);
    }
  }

  // ------------------------------------------------------------------ Ash Strike

  private startAsh(now: number): void {
    this.mode = 'ash';
    this.atk = null;
    this.lvl.lionBegin();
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
    if (air && this.lvl.controls.down.down) {
      this.startPlunge(now);
      return;
    }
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
    else if (inp.consume('dash', now, T.attackBufferMs)) this.queued = 'dash';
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
      if (this.queued === 'dash' && this.canDash()) {
        this.endAttack(now);
        this.startDash(now);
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
    if (this.inSand && vy > 22) b.setVelocityY(22);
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
        return;
      case 'dash': {
        const t = (now - this.dashStart) / T.dashMs;
        this.showFrame(`rakan_dash${POSE[this.weaponId] ?? ''}`, t < 0.4 ? 0 : t < 0.85 ? 1 : 2);
        return;
      }
      case 'parry': {
        const t = now - this.parryStart;
        const f = this.parryHit || this.blocking ? 1 : t < 40 ? 0 : t < parryWindowMs() ? 1 : 2;
        this.showFrame(`rakan_parry${POSE[this.weaponId] ?? ''}`, f);
        return;
      }
      case 'plunge':
        this.showFrame(`rakan_plunge${POSE[this.weaponId] ?? ''}`, this.phase === 'active' ? Math.floor(now / 60) % 2 : 0);
        return;
      case 'hang':
        this.anim('rakan_hang');
        return;
      case 'climb':
        this.showFrame('rakan_climb', now - this.climbStart < CLIMB_MS * 0.5 ? 0 : 1);
        return;
      case 'special': {
        const t = now - this.specialStart;
        if (this.weaponId === 'khopesh') {
          // spin: the slash frame, flipping side every 65 ms
          const flip = Math.floor(t / 65) % 2 === 0;
          this.setFlipX(flip ? this.facing < 0 : this.facing > 0);
          this.showFrame('rakan_attack1', 1);
        } else if (this.weaponId === 'sayf') {
          this.setFlipX(this.facing < 0);
          this.showFrame('rakan_attack1', t < 110 ? 0 : 1);
        } else if (this.weaponId === 'maul') {
          this.showFrame('rakan_maul', t < SLAM_HIT_MS * 0.5 ? 0 : t < SLAM_HIT_MS ? 1 : t < SLAM_HIT_MS + 160 ? 2 : 4);
        } else this.showFrame('rakan_throw', t < 80 ? 1 : 2);
        return;
      }
      case 'cast':
        this.showFrame('rakan_throw', now - this.castStart < CAST_MS * 0.4 ? 0 : 1);
        return;
      case 'hurt':
        this.anim('rakan_hurt');
        return;
      case 'ladder':
        this.showFrame('rakan_climb', 0);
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
    if (this.mode === 'parry' && this.blocking && (fromX >= this.x ? 1 : -1) === this.facing) {
      // shield block: no damage, a small push back
      this.iframesUntil = now + 140;
      this.arcade.setVelocityX((this.x >= fromX ? 1 : -1) * 120);
      this.lvl.feel.fx('spark', this.x + this.facing * 10, this.y - 12, this.facing);
      this.lvl.feel.hitStop(40);
      sfx('deflect');
      return true;
    }
    damage = Math.max(1, Math.round(damage * (1 - armorBonus('armor') / 100)));
    this.health = Math.max(0, this.health - damage);
    this.atk = null;
    this.releaseBody();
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
    this.releaseBody();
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
    this.releaseBody();
    if (this.mode !== 'hurt' && this.mode !== 'move' && this.mode !== 'attack') this.mode = 'move';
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
