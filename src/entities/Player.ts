import Phaser from 'phaser';
import { DEPTH, PLAYER } from '../config/constants';
import { getWeapon, hexColor } from '../data';
import { HERO_ART, HERO_ATTACKS } from '../data/assets';
import type { GameScene } from '../scenes/GameScene';
import type { InputSystem } from '../systems/InputSystem';
import { services } from '../systems/services';
import type { WeaponDef } from '../weapons/types';
import type { Enemy } from './enemies/Enemy';

type AttackPhase = 'idle' | 'windup' | 'active' | 'recovery';

/** Frame ranges for the 2nd hit of the Light Combo sheet (cosmetic combo). */
const LIGHT_HIT2 = { windup: [3, 4], active: [10, 10], recovery: [11, 16] } as const;
const COMBO_WINDOW_MS = 450;

/** Moves `value` toward `target` by at most `step`. */
const approach = (value: number, target: number, step: number): number =>
  value < target ? Math.min(value + step, target) : Math.max(value - step, target);

/**
 * Rakan. Handles movement feel (accel/friction, variable jump height, double jump, coyote time,
 * jump buffering), the weapon attack state machine (windup -> active -> recovery) driving the
 * hero attack animation, ammo for thrown weapons, and damage / knockback / invincibility.
 *
 * The sprite is positioned at its FEET (origin bottom) and the 10x20 physics body is a small
 * box inside the big 126x71 animation frame.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  health: number = PLAYER.maxHealth;
  dead = false;
  facing: 1 | -1 = 1;

  private weapons: WeaponDef[];
  private weaponIndex = 0;
  private readonly ammo: Record<string, number> = {};

  // Movement timers (all in GameScene.gameTime ms)
  private lastGroundedAt = -1e9;
  private jumpBufferedAt = -1e9;
  private airJumpsUsed = 0;
  private jumpingUp = false;

  // Attack state
  private phase: AttackPhase = 'idle';
  private phaseStart = 0;
  private phaseEnd = 0;
  private attackBufferedAt = -1e9;
  private comboStep = 0;
  private lastAttackEndedAt = -1e9;
  private readonly hitThisSwing = new Set<Enemy>();

  private invincibleUntil = 0;
  private stunUntil = 0;
  /** While set, the heavy-swing impact pose is held (Ash Strike). */
  private poseUntil = 0;
  private currentAnim = '';
  private sheetKind: 'base' | 'light' | 'heavy' = 'base';

  constructor(
    private readonly gs: GameScene,
    x: number,
    feetY: number,
    private readonly input_: InputSystem,
    unlockedWeaponIds: string[],
  ) {
    super(gs, x, feetY, 'hero_idle', 0);
    gs.add.existing(this);
    gs.physics.add.existing(this);
    this.setDepth(DEPTH.player);
    this.weapons = unlockedWeaponIds.map(getWeapon);
    this.refillAmmo();

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(HERO_ART.bodyWidth, HERO_ART.bodyHeight);
    body.setMaxVelocityY(PLAYER.maxFallSpeed);
    this.useSheet('base');
    this.playBase('hero_idle');
  }

  private get arcade(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  get weapon(): WeaponDef {
    return this.weapons[this.weaponIndex];
  }

  /** Ammo for the equipped weapon (undefined for melee). */
  get currentAmmo(): { count: number; max: number } | undefined {
    const w = this.weapon;
    return w.ammo ? { count: this.ammo[w.id] ?? 0, max: w.ammo } : undefined;
  }

  get isInvincible(): boolean {
    return this.gs.gameTime < this.invincibleUntil;
  }

  /** Adds a weapon to the rotation (e.g. from a chest) and equips it. */
  unlockWeapon(id: string): void {
    if (this.weapons.some((w) => w.id === id)) return;
    const w = getWeapon(id);
    this.weapons.push(w);
    this.weaponIndex = this.weapons.length - 1;
    this.refillAmmo();
  }

  refillAmmo(): void {
    for (const w of this.weapons) if (w.ammo) this.ammo[w.id] = w.ammo;
  }

  /** Returns true if a thrown weapon was picked back up. */
  addAmmo(weaponId: string, n = 1): boolean {
    const max = getWeapon(weaponId).ammo ?? 0;
    const have = this.ammo[weaponId] ?? 0;
    if (have >= max) return false;
    this.ammo[weaponId] = Math.min(max, have + n);
    this.gs.emitHud();
    return true;
  }

  // ------------------------------------------------------------------ frame / sheet handling

  /** Re-anchors origin + body when switching between 126px and 139px hero sheets. */
  private useSheet(kind: 'base' | 'light' | 'heavy'): void {
    this.sheetKind = kind;
    const fw = kind === 'base' ? HERO_ART.frameWidth : HERO_ATTACKS[kind].frameWidth;
    const pivot = kind === 'base' ? HERO_ART.pivotX : HERO_ATTACKS[kind].pivotX;
    this.setOrigin(pivot / fw, 1);
    this.arcade.setOffset(
      pivot - HERO_ART.bodyWidth / 2,
      HERO_ART.frameHeight - HERO_ART.bodyHeight,
    );
  }

  private playBase(key: string, restart = false): void {
    if (this.sheetKind !== 'base') this.useSheet('base');
    if (!restart && this.currentAnim === key) return;
    this.currentAnim = key;
    this.play(key, false);
  }

  private showAttackFrame(kind: 'light' | 'heavy', frame: number): void {
    this.anims.stop();
    this.currentAnim = '';
    this.setTexture(HERO_ATTACKS[kind].sheet, frame);
    this.useSheet(kind);
  }

  /** Main per-frame update (called by GameScene when not frozen by hit-stop). */
  tick(delta: number): void {
    if (this.dead) return;
    const now = this.gs.gameTime;
    const dt = delta / 1000;
    const inp = this.input_.state;
    const body = this.arcade;
    const stunned = now < this.stunUntil;
    const grounded = body.blocked.down;

    if (grounded) {
      this.lastGroundedAt = now;
      this.airJumpsUsed = 0;
    }
    if (inp.jumpPressed) this.jumpBufferedAt = now;
    if (inp.attackPressed) this.attackBufferedAt = now;

    // ---- weapon switching ----
    if (inp.switchPressed && this.phase === 'idle' && !stunned && this.weapons.length > 1) {
      this.weaponIndex = (this.weaponIndex + 1) % this.weapons.length;
      this.comboStep = 0;
      services.audio.play('switch');
      this.gs.emitHud();
    }

    // ---- Ash Strike ----
    if (inp.specialPressed && !stunned && this.gs.ashFull) {
      this.phase = 'idle';
      this.poseUntil = now + 380;
      this.invincibleUntil = Math.max(this.invincibleUntil, now + 450);
      this.gs.triggerAshStrike();
    }
    const posing = now < this.poseUntil;

    // ---- horizontal movement ----
    const dir = stunned || posing ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (!stunned) {
      const mult = this.phase === 'idle' ? 1 : this.weapon.moveMultiplier;
      const target = dir * PLAYER.runSpeed * mult;
      const accel =
        dir !== 0
          ? grounded
            ? PLAYER.groundAccel
            : PLAYER.airAccel
          : grounded
            ? PLAYER.groundFriction
            : PLAYER.airFriction;
      body.setVelocityX(approach(body.velocity.x, target, accel * dt));
      // Can't turn around mid-swing: keeps hitboxes predictable.
      if (dir !== 0 && this.phase === 'idle') {
        this.facing = dir as 1 | -1;
        this.setFlipX(this.facing < 0);
      }
    } else {
      body.setVelocityX(approach(body.velocity.x, 0, PLAYER.airFriction * dt));
    }

    // ---- jumping ----
    const buffered = now - this.jumpBufferedAt <= PLAYER.jumpBufferMs;
    if (!stunned && buffered) {
      if (now - this.lastGroundedAt <= PLAYER.coyoteMs) {
        body.setVelocityY(PLAYER.jumpVelocity);
        this.jumpingUp = true;
        this.lastGroundedAt = -1e9; // consume coyote time
        this.jumpBufferedAt = -1e9;
        services.audio.play('jump');
        this.gs.juice.spark(this.x, body.bottom, 0xffe9b0, 3, 30);
      } else if (this.airJumpsUsed < PLAYER.airJumps) {
        body.setVelocityY(PLAYER.airJumpVelocity);
        this.airJumpsUsed++;
        this.jumpingUp = true;
        this.jumpBufferedAt = -1e9;
        services.audio.play('doubleJump');
        this.gs.juice.spark(this.x, body.bottom, 0xffb36b, 5, 40);
      }
    }
    // Variable jump height: releasing early cuts upward speed once.
    if (this.jumpingUp) {
      if (body.velocity.y >= 0) this.jumpingUp = false;
      else if (!inp.jumpHeld) {
        body.setVelocityY(body.velocity.y * PLAYER.jumpCutFactor);
        this.jumpingUp = false;
      }
    }

    // ---- attack state machine ----
    this.updateAttack(now, stunned);

    // ---- animation ----
    if (posing) this.showAttackFrame('heavy', 4);
    else if (this.phase !== 'idle') this.animateAttack(now);
    else if (stunned) this.playBase('hero_hurt');
    else if (!grounded) this.playBase(body.velocity.y < 0 ? 'hero_jump' : 'hero_fall');
    else this.playBase(Math.abs(body.velocity.x) > 12 ? 'hero_run' : 'hero_idle');

    this.setAlpha(this.isInvincible && Math.floor(now / 70) % 2 === 0 ? 0.45 : 1);
  }

  // ------------------------------------------------------------------ attacking

  /** The frame ranges for the swing currently in progress. */
  private swingFrames(): {
    sheet: 'light' | 'heavy';
    windup: readonly number[];
    active: readonly number[];
    recovery: readonly number[];
  } {
    const kind = this.weapon.swingAnim;
    if (kind === 'light' && this.weapon.combo && this.comboStep === 1)
      return { sheet: 'light', ...LIGHT_HIT2 };
    const a = HERO_ATTACKS[kind];
    return { sheet: kind, windup: a.windup, active: a.active, recovery: a.recovery };
  }

  /** Picks the attack-sheet frame from how far through the current phase we are. */
  private animateAttack(now: number): void {
    const f = this.swingFrames();
    const t = Phaser.Math.Clamp(
      (now - this.phaseStart) / Math.max(1, this.phaseEnd - this.phaseStart),
      0,
      1,
    );
    const range =
      this.phase === 'windup' ? f.windup : this.phase === 'active' ? f.active : f.recovery;
    const frame = Math.min(range[1], Math.floor(range[0] + t * (range[1] - range[0] + 1)));
    this.showAttackFrame(f.sheet, frame);
  }

  private setPhase(phase: AttackPhase, now: number, durationMs: number): void {
    this.phase = phase;
    this.phaseStart = now;
    this.phaseEnd = now + durationMs;
  }

  private updateAttack(now: number, stunned: boolean): void {
    const w = this.weapon;
    if (this.phase === 'idle') {
      if (!stunned && now - this.attackBufferedAt <= PLAYER.attackBufferMs) this.startAttack(now);
      return;
    }
    if (this.phase === 'windup' && now >= this.phaseEnd) {
      this.setPhase('active', now, w.activeMs);
      this.hitThisSwing.clear();
      this.arcade.velocity.x += this.facing * w.lungeSpeed;
      if (w.kind === 'ranged') this.throwProjectile(w);
    }
    if (this.phase === 'active') {
      if (w.kind === 'melee') this.meleeHitCheck(w);
      if (now >= this.phaseEnd) this.setPhase('recovery', now, w.recoveryMs);
    } else if (this.phase === 'recovery' && now >= this.phaseEnd) {
      this.phase = 'idle';
      this.lastAttackEndedAt = now;
    }
  }

  private startAttack(now: number): void {
    const w = this.weapon;
    if (w.ammo && (this.ammo[w.id] ?? 0) <= 0) {
      this.attackBufferedAt = -1e9;
      services.audio.play('click');
      this.gs.juice.floatText(this.x, this.y - 30, 'No javelins!', '#ff8a8a');
      return;
    }
    this.attackBufferedAt = -1e9;
    // Consecutive swings within the window alternate between hit 1 and hit 2.
    this.comboStep =
      w.combo && now - this.lastAttackEndedAt <= COMBO_WINDOW_MS ? (this.comboStep + 1) % 2 : 0;
    const windup = this.comboStep === 1 ? w.windupMs * 0.6 : w.windupMs;
    this.setPhase('windup', now, windup);
    const sfx = w.kind === 'ranged' ? 'throw' : w.damage >= 3 ? 'swingHeavy' : 'swingLight';
    services.audio.play(sfx);
  }

  private meleeRect(w: WeaponDef): Phaser.Geom.Rectangle {
    const hb = w.hitbox ?? { width: 20, height: 14, offsetX: 0, offsetY: 0 };
    const body = this.arcade;
    const edge = this.facing > 0 ? body.right : body.left;
    const x = this.facing > 0 ? edge + hb.offsetX : edge - hb.offsetX - hb.width;
    const y = body.center.y - hb.height / 2 + hb.offsetY;
    return new Phaser.Geom.Rectangle(x, y, hb.width, hb.height);
  }

  private meleeHitCheck(w: WeaponDef): void {
    const r = this.meleeRect(w);
    let hitSomething = false;
    for (const enemy of this.gs.enemyList()) {
      if (enemy.ai === 'dead' || this.hitThisSwing.has(enemy)) continue;
      const eb = enemy.body as Phaser.Physics.Arcade.Body;
      if (
        !Phaser.Geom.Intersects.RectangleToRectangle(
          r,
          new Phaser.Geom.Rectangle(eb.x, eb.y, eb.width, eb.height),
        )
      )
        continue;
      this.hitThisSwing.add(enemy);
      hitSomething = true;
      const hy = enemy.y - enemy.def.height / 2;
      this.gs.juice.hitFx(w.hitFx, enemy.x - this.facing * 4, hy, this.facing);
      this.gs.juice.spark(enemy.x - this.facing * 4, hy, hexColor(w.color), 4, 70);
      enemy.takeDamage(w.damage, this.x, w.knockback, w.staggerMs);
    }
    if (w.breaksWalls && this.gs.breakWallsIn(r)) hitSomething = true;
    if (hitSomething) this.gs.onPlayerHit(w);
  }

  private throwProjectile(w: WeaponDef): void {
    const p = w.projectile;
    if (!p) return;
    this.ammo[w.id] = Math.max(0, (this.ammo[w.id] ?? 0) - 1);
    this.gs.emitHud();
    const cy = this.arcade.center.y - 2;
    this.gs.spawnProjectile(this.x + this.facing * 10, cy, this.facing * p.speed, -40, {
      owner: 'player',
      texture: p.texture,
      damage: w.damage,
      speed: p.speed,
      gravity: p.gravity,
      lifetimeMs: p.lifetimeMs,
      pierce: p.pierce,
      knockback: w.knockback,
      spin: p.spin,
      hitStopMs: w.hitStopMs,
      shakeIntensity: w.shakeIntensity,
      shakeMs: w.shakeMs,
      staggerMs: w.staggerMs,
      recoverable: w.ammo ? w.id : undefined,
      hitsSwitches: w.hitsSwitches,
    });
    this.arcade.velocity.x -= this.facing * 30; // tiny recoil
  }

  // ------------------------------------------------------------------ damage

  /** Returns true if damage was applied (false while invincible / dead). */
  takeDamage(amount: number, sourceX: number, ignoreInvincibility = false): boolean {
    if (this.dead || (this.isInvincible && !ignoreInvincibility)) return false;
    const now = this.gs.gameTime;
    this.health = Math.max(0, this.health - amount);
    this.invincibleUntil = now + PLAYER.invincibleMs;
    this.stunUntil = now + PLAYER.hurtStunMs;
    this.phase = 'idle';
    this.poseUntil = 0;
    const dir = this.x >= sourceX ? 1 : -1;
    this.arcade.setVelocity(dir * PLAYER.knockbackX, PLAYER.knockbackY);
    this.jumpingUp = false;
    this.playBase('hero_hurt', true);

    services.audio.play('hurt');
    this.gs.juice.shake(0.012, 200);
    this.gs.juice.hitStop(70);
    this.gs.juice.spark(this.x, this.y - 10, undefined, 8, 90);
    this.gs.emitHud();
    if (this.health <= 0) this.die();
    return true;
  }

  private die(): void {
    this.dead = true;
    this.arcade.setVelocity(0, 0);
    this.arcade.enable = false;
    this.setAlpha(1);
    this.playBase('hero_death', true);
    this.gs.onPlayerDied();
  }

  /** Bring the player back (checkpoint respawn / revive). `feetY` is the bottom of the sprite. */
  respawn(x: number, feetY: number, health: number, invincibleMs: number): void {
    this.dead = false;
    this.health = health;
    this.arcade.enable = true;
    this.setAlpha(1);
    this.setPosition(x, feetY);
    this.arcade.setVelocity(0, 0);
    this.phase = 'idle';
    this.poseUntil = 0;
    this.invincibleUntil = this.gs.gameTime + invincibleMs;
    this.stunUntil = 0;
    this.refillAmmo();
    this.playBase('hero_idle', true);
    this.gs.emitHud();
  }
}
