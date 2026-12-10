import Phaser from 'phaser';
import { T } from '../config/tuning';
import { sfx } from '../core/Sfx';
import { DEPTH } from '../core/depth';
import type { Feel } from '../core/Feel';
import { CHAMPION2, CHAMPION3, ENEMY_ART, WARDEN2, type CharArt } from '../data/assets';
import type { Box, EnemyDef } from '../data';
import { ARCHETYPES, ELITE, applyDifficulty, canBeElite, eliteArchetype, type Archetype } from '../data/difficulty';
import type { AttackCoordinator, Holder } from '../combat/coordinator';
import {
  RAIDER_DODGE_COOLDOWN_MS,
  RAIDER_DODGE_RECOVER_MS,
  SHIELD_BREAK_STUN_MS,
  limitRepeats,
  SPEAR_STEP_BACK_COOLDOWN_MS,
  SPEAR_STEP_BACK_MS,
  aimLocked,
  dodgeEvades,
  knownTargetX,
  lineClear,
  planVolley,
  readableWindup,
  shieldBlock,
  shouldRaiderDodge,
  spearGuards,
  spearShouldStepBack,
  stepVolley,
  volleyOver,
  type ShieldState,
  type VolleyPlan,
  type VolleyState,
} from '../combat/rules';
import type { Player } from './Player';

export interface EnemyWorld {
  now: number;
  feel: Feel;
  player: Player;
  isSolidAt(x: number, y: number): boolean;
  /** Attack permissions of this encounter (combat/coordinator.ts). */
  coordinator?: AttackCoordinator<Enemy>;
  /** Real cover at this point: solid stone that stops sight and shots (not one-way planks, not false walls). */
  blocksSight?(x: number, y: number): boolean;
  spawnArrow(x: number, y: number, tx: number, ty: number, speed: number, damage: number, tint?: string, heavy?: boolean): void;
  /** The world number of the level (difficulty.json) and whether this foe is an elite. */
  worldNum?(): number;
  rollElite?(id: string, x: number): boolean;
  /** A red aim line (a crossbow's telegraph); `locked` once the aim stopped following Rakan. */
  aimLine?(x1: number, y1: number, x2: number, y2: number, locked: boolean): void;
  /** Pieces of the fallen foe (weapon, shield, helm) fly off. */
  debris?(e: Enemy, dir: 1 | -1): void;
  /** A short slow motion (the last foe of a fight, a boss's end). */
  hitSlow?(factor: number, ms: number): void;
  spawnFireball(x: number, y: number, vx: number, vy: number, damage: number, grounded: boolean): void;
  markDanger(x: number, y: number, ms: number): void;
  onEnemyKilled(e: Enemy): void;
  onBoss(e: Enemy, event: 'start' | 'phase2' | 'hit'): void;
  /** The player's guard caught this enemy's attack. */
  onParry(e: Enemy): void;
  /** Any damage dealt to an enemy (feeds the combo counter). */
  onEnemyHit?(e: Enemy): void;
  /** Every enemy in the level (pack calls). */
  liveEnemies?(): Enemy[];
  /** A heavy charge hits cracked stone at this spot (Siege Brute). */
  smash?(x: number, y: number): void;
  /** Spawn another enemy at a feet position (summons, raids). */
  spawnEnemy?(id: string, x: number, feetY: number): Enemy;
  toast?(text: string): void;
  /** Sight multiplier of the night raid: patrols see far only when Rakan is lit or noisy. */
  sightMult?(): number;
  /** The camp defence: the nearest tent a raider can attack, and the blow landing on it. */
  raidTarget?(x: number): { x: number } | null;
  hitTent?(x: number, damage: number): void;
  /** The Great Gate carried in front of Rakan takes the blow (spears, oil). */
  shieldBlocks?(e: Enemy): boolean;
  /** Opens a conversation from a boss (2-10) and tells whether one is still on screen. */
  beginBossTalk?(id: string): void;
  isTalking?(): boolean;
}

export type AiState =
  | 'idle'
  | 'patrol'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'hurt'
  | 'stunned'
  | 'dead'
  | 'intro'
  | 'ember'
  | 'transform';

/**
 * Base enemy. Rules that keep combat FAIR and READABLE:
 *  - no contact damage: only an attack's hitbox (during 'attack') hurts;
 *  - every attack starts with a held wind-up pose plus flashes ('windup') you can react to;
 *  - after attacking, a 'recover' window where it just stands there: your opening;
 *  - hits interrupt (hitstun), except the boss (super armour).
 */
/** How a foe falls (angle in degrees toward the way it is knocked, ms, easing, a little hop). */
const DEATH_STYLES: Record<string, { angle: number; ms: number; ease: string; hop: number }> = {
  topple: { angle: 88, ms: 540, ease: 'Quad.in', hop: 0 }, // stiff, straight back
  crumple: { angle: 40, ms: 640, ease: 'Sine.out', hop: 0 }, // knees give, folds forward
  slump: { angle: 24, ms: 760, ease: 'Sine.out', hop: 0 }, // sinks to its knees behind the shield
  spin: { angle: 450, ms: 640, ease: 'Cubic.out', hop: 70 }, // turned round by the blow
  tumble: { angle: 200, ms: 640, ease: 'Quad.out', hop: 40 },
  heavy: { angle: 80, ms: 1000, ease: 'Cubic.in', hop: 0 }, // a slow, heavy fall
  flip: { angle: 180, ms: 380, ease: 'Back.out', hop: 90 }, // beasts flip onto their backs
  spiral: { angle: 720, ms: 720, ease: 'Quad.in', hop: 30 },
  boss: { angle: 84, ms: 1500, ease: 'Cubic.in', hop: 0 },
};
/** Death style by enemy kind. */
const STYLE_OF: Record<string, string> = {
  husk: 'topple',
  archer: 'crumple',
  wallarcher: 'crumple',
  crossbow: 'crumple',
  shield: 'slump',
  spear: 'slump',
  raider: 'spin',
  pourer: 'tumble',
  brute: 'heavy',
  hound: 'flip',
  swarm: 'spiral',
  turret: 'tumble',
};

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite implements Holder {
  hp: number;
  ai: AiState = 'idle';
  facing: 1 | -1 = -1;
  art: CharArt;
  readonly home: { x: number; y: number };
  protected until = 0;
  protected currentAnim = '';
  /** Elite: armored, faster, one extra move, a gold diamond over the head (World 2 on). */
  elite = false;
  /** Which elite this is (difficulty.json `archetypes`); null for a champion's phase-2 follow-up. */
  archetype: Archetype | null = null;
  /** A colour the rig always carries (elites are steel-blue, the Crossbowman too). */
  baseTint: number | null = null;
  protected followed = false;
  /** A cutscene moves this foe: no thinking, it only shows the pose it is given. */
  scripted = false;
  /** A name a cutscene can call this foe by (level object property `tag`). */
  tag = '';
  scriptAnim = 'idle';
  /** The rig is drawn this much larger (a champion). */
  rigScale = 1;
  /** Cut apart by Lion's Strike: no body is left behind. */
  cutDown = false;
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
  get isBoss(): boolean {
    return this.def.kind === 'boss' || this.def.kind === 'gatekeeper' || this.def.kind === 'champion' || this.def.kind === 'duelist';
  }

  /** An elite's extra strike or shot: only the Duelist (a Veteran trades it for armor). */
  protected hasExtraMove(): boolean {
    return this.elite && (this.archetype === null || ARCHETYPES[this.archetype].extra);
  }

  /** Coordinator: still committed to an attack (winding up or striking). */
  committed(): boolean {
    return this.ai === 'windup' || this.ai === 'attack';
  }

  /** Coordinator: alive and in the fight. */
  present(): boolean {
    return this.active && this.ai !== 'dead' && !this.scripted;
  }

  /** May this foe start an attack now? Bosses, raids and levels without a coordinator always may. */
  protected mayAttack(slot: 'melee' | 'ranged'): boolean {
    const c = this.lvl.coordinator;
    if (!c || this.isBoss || this.raid) return true;
    return c.request(this, slot, this.lvl.now);
  }

  /** For a cutscene: face a direction, whatever the AI says. */
  scriptFace(dir: 1 | -1): void {
    this.face(dir, true);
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

  protected showFrame(name: string, f: number): void {
    this.currentAnim = '';
    this.anims.stop();
    this.setTexture(`${this.art.prefix}_${name}`, f);
  }

  protected setAi(s: AiState, ms = 0): void {
    this.ai = s;
    this.until = this.lvl.now + ms;
  }

  /** Where this foe believes Rakan is: his real place, or the last place it SAW him while cover hides him. */
  protected knownX(): number {
    // bosses and arena foes always see; everyone else steers by what it has actually seen
    if (this.isBoss || this.def.sight >= 1000) return this.lvl.player.x;
    return knownTargetX(this.seenNow, this.lastSeenX, this.lvl.player.x);
  }

  protected dirToPlayer(): 1 | -1 {
    return this.knownX() >= this.x ? 1 : -1;
  }

  // ------------------------------------------------------------------ sight: range, then cover
  private losAt = -1e9;
  private losOk = true;
  /** In range and level, but solid cover is between: the foe walks to where it last saw Rakan. */
  protected occluded = false;
  protected lastSeenX = 0;
  /** Did the last sight check see Rakan (in range AND in the clear)? When not, the foe goes by lastSeenX. */
  protected seenNow = true;

  /** The eye of this foe: a little below the head. */
  protected eyeY(): number {
    return this.y - Math.min(this.def.body.h * 0.7, 22);
  }

  /** Is the straight line from this foe's eye to Rakan free of cover? Re-checked every 120 ms, not every frame. */
  protected hasLineOfSight(): boolean {
    const blocks = this.lvl.blocksSight;
    if (!blocks || this.isBoss || this.def.sight >= 1000) return true; // arenas are open; bosses always see
    const now = this.lvl.now;
    if (now - this.losAt >= 120) {
      this.losAt = now;
      const p = this.lvl.player;
      this.losOk = lineClear(this.x, this.eyeY(), p.x, p.y - 14, (x, y) => blocks.call(this.lvl, x, y));
    }
    return this.losOk;
  }

  protected sees(): boolean {
    const p = this.lvl.player;
    const mult = this.lvl.sightMult?.() ?? 1;
    const inRange = !p.dead && Math.abs(p.x - this.x) < this.def.sight * mult && Math.abs(p.y - this.y) < 56;
    if (!inRange) {
      this.occluded = false;
      this.seenNow = false;
      return false;
    }
    if (!this.hasLineOfSight()) {
      this.occluded = true;
      this.seenNow = false;
      return false;
    }
    this.occluded = false;
    this.seenNow = true;
    this.lastSeenX = p.x;
    return true;
  }

  // ------------------------------------------------------------------ awareness
  // In front: noticed at once. Behind: a "?" grows for a moment first (sneak up and strike).
  // Once alert, an enemy remembers Rakan for a while after losing sight of him.

  private suspicion = 0;
  private alertUntil = 0;
  private lastAwareCheck = 0;
  private alertMark?: Phaser.GameObjects.Text;

  get alert(): boolean {
    return this.lvl.now < this.alertUntil;
  }

  protected aware(): boolean {
    const p = this.lvl.player;
    const now = this.lvl.now;
    const dt = Math.min(50, now - this.lastAwareCheck);
    this.lastAwareCheck = now;
    if (p.dead) {
      this.alertUntil = 0;
      this.suspicion = 0;
      this.showAlert(null);
      return false;
    }
    if (!this.sees()) {
      this.suspicion = Math.max(0, this.suspicion - dt);
      if (this.suspicion <= 0 && !this.alert) this.showAlert(null);
      return this.alert;
    }
    const dx = p.x - this.x;
    const inFront = dx * this.facing >= 0 || Math.abs(dx) < 12;
    if (this.alert || inFront || this.def.sight >= 1000) {
      if (!this.alert) this.showAlert('!');
      this.alertUntil = now + T.enemyMemoryMs;
      this.suspicion = 0;
      return true;
    }
    // behind: build up suspicion (faster when Rakan is close or attacking)
    const close = Math.abs(dx) < 36 || p.mode === 'attack';
    this.suspicion += dt * (close ? 2 : 1);
    this.showAlert('?');
    if (this.suspicion >= T.enemyNoticeBehindMs) {
      this.face(dx >= 0 ? 1 : -1);
      this.showAlert('!');
      this.alertUntil = now + T.enemyMemoryMs;
      this.suspicion = 0;
      return true;
    }
    return false;
  }

  /** Sent by the camp defence: it goes for the tents first. */
  raid = false;

  /** Called by a pack mate: alert to Rakan without a sighting. */
  rouse(): void {
    if (this.ai === 'dead') return;
    this.alarm();
  }

  /** Being hit always alerts. */
  protected alarm(): void {
    if (!this.alert) this.showAlert('!');
    this.alertUntil = this.lvl.now + T.enemyMemoryMs;
    this.lastSeenX = this.lvl.player.x; // hit or called: it knows where Rakan is right now
  }

  private showAlert(t: '?' | '!' | null): void {
    if (t === null || this.ai === 'dead') {
      this.alertMark?.destroy();
      this.alertMark = undefined;
      return;
    }
    if (this.alertMark?.text === t) return;
    this.alertMark?.destroy();
    const m = this.scene.add
      .text(this.x, this.arcade.y - 6, t, {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: t === '!' ? '#FF6E28' : '#E8DEC4',
        stroke: '#0E101C',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.fx + 2);
    this.alertMark = m;
    if (t === '!') {
      sfx('alert');
      this.scene.tweens.add({ targets: m, scale: { from: 1.7, to: 1 }, duration: 140, ease: 'Back.out' });
      this.scene.time.delayedCall(650, () => {
        if (this.alertMark === m) {
          m.destroy();
          this.alertMark = undefined;
        }
      });
    }
  }

  protected floorAhead(): boolean {
    const b = this.arcade;
    return this.lvl.isSolidAt(this.x + this.facing * (this.def.body.w / 2 + 4), b.bottom + 4);
  }

  protected floorBehind(): boolean {
    return this.lvl.isSolidAt(this.x - this.facing * (this.def.body.w / 2 + 6), this.arcade.bottom + 4);
  }

  protected wallAhead(): boolean {
    const b = this.arcade;
    return this.facing > 0 ? b.blocked.right : b.blocked.left;
  }

  /** The telegraph: blink white, then ember, during the wind-up. */
  protected telegraph(ms: number): void {
    const k = this.def.kind;
    sfx(k === 'archer' || k === 'wallarcher' ? 'bow' : k === 'brute' || k === 'champion' || k === 'gatekeeper' ? 'roar' : k === 'hound' ? 'screech' : k === 'swarm' ? 'screech' : 'telegraph');
    if (!T.enemyFlashBeforeAttack) return;
    const blinks = Math.max(2, Math.floor(ms / 140));
    let i = 0;
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.addEvent({
      delay: ms / blinks,
      repeat: blinks - 1,
      callback: () => {
        if (!this.active || !(this.ai === 'windup' || this.ai === 'ember')) return;
        if (i++ % 2 === 0) this.lvl.feel.flash(this, 55, i > blinks - 2 ? 0xff6e28 : 0xffffff);
      },
    });
  }

  hitboxRect(hb: Box): Phaser.Geom.Rectangle {
    const b = this.arcade;
    const x = this.facing > 0 ? b.center.x + hb.x : b.center.x - hb.x - hb.w;
    return new Phaser.Geom.Rectangle(x, b.bottom + hb.y, hb.w, hb.h);
  }

  activeHitbox(): Phaser.Geom.Rectangle | null {
    return this.ai === 'attack' && this.def.hitbox.w > 0 ? this.hitboxRect(this.def.hitbox) : null;
  }

  tick(): void {
    if (this.ai === 'dead') return;
    if (this.scripted) {
      this.arcade.setVelocityX(0);
      this.anim(this.scriptAnim);
      return;
    }
    const hb = this.activeHitbox();
    if (hb) {
      const p = this.lvl.player;
      const pb = p.arcade;
      if (Phaser.Geom.Intersects.RectangleToRectangle(hb, new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height))) {
        if (p.parrying) this.lvl.onParry(this);
        else if (this.lvl.shieldBlocks?.(this)) {
          // the carried gate takes the blow
        } else p.hurt(this.def.damage, this.x);
      }
    }
    this.alertMark?.setPosition(this.x, this.arcade.y - 6);
    if (this.mark) {
      if (this.ai === 'stunned' || this.lvl.now <= this.vulnerableUntil) this.mark.setPosition(this.x, this.arcade.y - 8);
      else this.clearMark();
    }
    if (this.ai === 'stunned') {
      if (this.lvl.now >= this.until) {
        this.clearMark();
        this.arcade.setDragX(0);
        this.setAi('chase');
        this.onStunEnd();
      }
      return;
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

  // ------------------------------------------------------------------ parry: stun + bonus hit

  /** The next hit before this time does T.parryBonusMult damage. */
  private vulnerableUntil = 0;
  private mark?: Phaser.GameObjects.Text;

  /** The last damage came from a trap (for the "lure" achievement). */
  lastHitByTrap = false;

  get stunned(): boolean {
    return this.ai === 'stunned';
  }

  /** Parried: reel back, stunned, with a "!" over the head; the next hit is a critical. */
  stun(ms: number): void {
    if (this.ai === 'dead') return;
    const now = this.lvl.now;
    this.lvl.coordinator?.release(this);
    this.flashTimer?.remove();
    this.clearTint();
    const away = this.lvl.player.x >= this.x ? -1 : 1;
    this.arcade.setVelocity(this.arcade.allowGravity ? away * 90 : away * 40, this.arcade.allowGravity ? -60 : 0);
    this.arcade.setDragX(400);
    this.anim('hurt', true);
    this.setAi('stunned', ms);
    this.vulnerableUntil = now + ms + T.parryBonusGraceMs;
    this.clearMark();
    this.mark = this.scene.add
      .text(this.x, this.arcade.y - 8, '!', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#FFC060',
        stroke: '#0E101C',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.fx + 2);
    this.scene.tweens.add({ targets: this.mark, scale: { from: 1.8, to: 1 }, duration: 160, ease: 'Back.out' });
  }

  /** Applies the parry bonus to a hit's damage (once). */
  bonusDamage(damage: number): { damage: number; crit: boolean } {
    if (this.lvl.now > this.vulnerableUntil) return { damage, crit: false };
    this.vulnerableUntil = 0;
    this.clearMark();
    return { damage: Math.ceil(damage * T.parryBonusMult), crit: true };
  }

  protected clearMark(): void {
    this.mark?.destroy();
    this.mark = undefined;
  }

  /** Alert to Rakan right now (the health bar shows while it hunts him). */
  isAlert(): boolean {
    return this.lvl.now < this.alertUntil;
  }

  /** Hook for enemies that need to re-plan after a stun (the boss). */
  protected onStunEnd(): void {}

  /** Ember Khopesh: burning ticks for 1 damage a second without stunning (bosses use takeHit). */
  burnUntil = 0;
  private burnNext = 0;

  ignite(now: number): void {
    if (this.burnUntil < now) this.burnNext = now + 1000;
    this.burnUntil = now + 3000;
  }

  get burning(): boolean {
    return this.alive && this.lvl.now < this.burnUntil;
  }

  /** Returns true if the burn killed it. */
  burnTick(now: number): boolean {
    if (!this.alive || now > this.burnUntil || now < this.burnNext) return false;
    this.burnNext = now + 1000;
    if (this.isBoss) return this.takeHit(1, this.x, 0, 0);
    this.hp -= 1;
    this.lvl.feel.flash(this, 80, 0xff6e28);
    this.lvl.feel.number(this.x, this.y - this.def.body.h - 4, 1, '#ff8a50');
    if (this.hp <= 0) {
      this.flashTimer?.remove();
      this.die(this.facing);
      return true;
    }
    return false;
  }

  /** Returns true if this killed it. */
  takeHit(damage: number, fromX: number, knockback: number, launch: number, _guardBreak = false): boolean {
    if (this.ai === 'dead') return false;
    if (this.elite) damage = Math.max(0.5, damage * (this.archetype ? ARCHETYPES[this.archetype].armor : ELITE.armor));
    this.hp -= damage;
    this.lastHitByTrap = false;
    this.alarm();
    const dir: 1 | -1 = this.x >= fromX ? 1 : -1;
    const k = 1 - this.def.knockbackResist;
    this.lvl.feel.flash(this);
    this.lvl.feel.number(this.x, this.y - this.def.body.h - 4, damage);
    this.lvl.onEnemyHit?.(this);
    if (this.hp <= 0) {
      this.flashTimer?.remove();
      this.die(dir, knockback);
      return true;
    }
    if (this.def.hitstunMs <= 0) return false; // super armour
    this.flashTimer?.remove();
    this.arcade.setVelocity(dir * knockback * k, this.arcade.allowGravity ? -Math.max(40, launch) * k : -20);
    this.arcade.setDragX(500);
    this.face((-dir) as 1 | -1);
    this.anim('hurt', true);
    this.lvl.coordinator?.release(this);
    this.setAi('hurt', this.def.hitstunMs);
    return false;
  }

  /**
   * The end: knocked back the way the killing blow came from, a short hit-stop (the caller), then a
   * collapse that suits the foe (see DEATH_STYLES), its weapon / shield / helm flying off, and finally it
   * crumbles into sand and dust. No blood, and no body is left behind. Bosses take longer, in slow motion.
   */
  die(dir: 1 | -1 = 1, power = 100): void {
    this.ai = 'dead';
    this.lvl.coordinator?.release(this);
    this.clearMark();
    this.showAlert(null);
    this.flashTimer?.remove();
    const boss = this.isBoss;
    this.arcade.setAllowGravity(true);
    this.arcade.setVelocity(dir * (70 + Math.min(150, power * 0.45)), boss ? -40 : -95);
    this.arcade.setDragX(300);
    this.anim('death', true);
    sfx('kill');
    this.lvl.onEnemyKilled(this);
    if (this.cutDown) return; // Lion's Strike: the halves crumbled, nothing is left
    const style = DEATH_STYLES[boss ? 'boss' : (STYLE_OF[this.def.kind] ?? 'topple')]!;
    this.lvl.debris?.(this, dir);
    this.scene.tweens.add({ targets: this, angle: style.angle * dir, duration: style.ms, ease: style.ease });
    if (style.hop) this.arcade.setVelocityY(-style.hop);
    const f = this.lvl.feel;
    if (boss) {
      this.lvl.hitSlow?.(0.22, 1700);
      f.shake(T.shakeHeavy * 1.4, 700);
      for (let i = 1; i <= 4; i++) this.scene.time.delayedCall(i * 260, () => this.active && f.burst('sand', this.x + Phaser.Math.Between(-10, 10), this.y - 10 - i * 4, 8));
    }
    this.scene.time.delayedCall(style.ms + (boss ? 600 : 140), () => this.crumble());
  }

  /** The body gives way to sand: a burst, a few more as it fades in steps, then it is gone. */
  private crumble(): void {
    if (!this.active) return;
    const f = this.lvl.feel;
    const boss = this.isBoss;
    f.burst('sand', this.x, this.y - 6, boss ? 26 : 12);
    f.burst('dust', this.x, this.y - 2, boss ? 14 : 6);
    if (boss) f.fx('poof', this.x, this.arcade.bottom + 2, this.facing, DEPTH.fx - 1);
    for (const ms of [90, 180, 270]) this.scene.time.delayedCall(ms, () => this.active && f.burst('sand', this.x, this.y - 8 + ms / 30, 4));
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: boss ? 900 : 420,
      ease: 'Stepped',
      easeParams: [5],
      onComplete: () => {
        this.arcade.enable = false;
        this.setVisible(false);
        this.setAngle(0);
      },
    });
  }

  /** A body left on the ground after death. */
  corpse = false;
  corpseAt = 0;

  /** Rakan hits the body: it is flung away, spinning, and lands somewhere else. */
  knockCorpse(fromX: number): void {
    if (!this.corpse) return;
    const dir = this.x >= fromX ? 1 : -1;
    this.arcade.setVelocity(dir * Phaser.Math.Between(150, 210), -Phaser.Math.Between(150, 200));
    this.arcade.setDragX(140);
    this.scene.tweens.add({ targets: this, angle: this.angle + dir * 360, duration: 520, ease: 'Cubic.out', onComplete: () => this.setAngle(0) });
    this.lvl.feel.burst('sand', this.x, this.y - 4, 5);
  }

  /** Bodies sink into the sand after a while, so a long fight does not pile them up forever. */
  fadeCorpse(now: number): void {
    if (!this.corpse || now - this.corpseAt < 30000) return;
    this.corpse = false;
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 600, onComplete: () => ((this.arcade.enable = false), this.setVisible(false)) });
  }

  /** Removed without a death (a summoned foe when its summoner is reset): no kill, no loot, no body. */
  vanish(): void {
    if (this.ai === 'dead') return;
    this.lvl.coordinator?.release(this);
    this.clearMark();
    this.showAlert(null);
    this.flashTimer?.remove();
    this.ai = 'dead';
    this.arcade.enable = false;
    this.setVisible(false).setActive(false);
  }

  /** Back to the spawn point (player respawn). Dead enemies stay dead. */
  reset(): void {
    if (this.ai === 'dead') return;
    this.clearMark();
    this.showAlert(null);
    this.alertUntil = 0;
    this.suspicion = 0;
    this.vulnerableUntil = 0;
    this.occluded = false;
    this.seenNow = true;
    this.losAt = -1e9;
    this.lvl.coordinator?.release(this);
    this.hp = this.def.hp;
    this.arcade.reset(this.home.x, this.home.y);
    this.clearTint();
    this.setAi('idle');
    this.anim('idle', true);
  }
}

// =========================================================================== melee chaser (Husk, Scorpion)

export class Husk extends Enemy {
  private raidGoal: { x: number } | null = null;

  /** Team play: a subclass may take over the chase (true = it did). */
  protected tactics(): boolean {
    return false;
  }

  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    const p = this.lvl.player;
    const dx = p.x - this.x;

    switch (this.ai) {
      case 'idle':
      case 'patrol': {
        if (this.aware() || (this.raid && this.lvl.raidTarget?.(this.x))) {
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
        const tent = this.raid ? (this.lvl.raidTarget?.(this.x) ?? null) : null;
        if (tent && Math.abs(dx) > 70) {
          // far from Rakan: the raid goes for the nearest tent
          this.face(tent.x >= this.x ? 1 : -1);
          if (Math.abs(tent.x - this.x) < d.attackRange - 4) {
            b.setVelocityX(0);
            this.raidGoal = tent;
            this.setAi('windup', d.windupMs);
            this.anim('windup', true);
            this.telegraph(d.windupMs);
          } else {
            b.setVelocityX(this.facing * d.chaseSpeed);
            this.anim('move');
          }
          break;
        }
        if (!this.aware()) {
          this.setAi('patrol');
          break;
        }
        this.face(this.dirToPlayer());
        if (!this.seenNow && !this.isBoss && this.def.sight < 1000 && Math.abs(this.lastSeenX - this.x) < 10) {
          // Rakan is out of sight and this is where it last saw him: it waits here until it loses interest
          b.setVelocityX(0);
          this.anim('idle');
          break;
        }
        if (this.tactics()) break;
        if (this.seenNow && Math.abs(dx) < d.attackRange + 14 && Math.abs(p.y - this.y) < 30 && !this.mayAttack('melee')) {
          // another foe has the attack: hold the line (a step back if crowding Rakan) and wait for a turn
          const crowd = Math.abs(dx) < d.attackRange - 4 && this.floorBehind();
          b.setVelocityX(crowd ? -this.facing * d.chaseSpeed * 0.5 : 0);
          this.anim(crowd ? 'move' : 'idle');
          break;
        }
        if (this.seenNow && Math.abs(dx) < d.attackRange && Math.abs(p.y - this.y) < 30) {
          b.setVelocityX(0);
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
          break;
        }
        // an alert chaser is reckless: it follows Rakan over an edge (into pits, sand and traps)
        const lured = Math.abs(dx) > 24 && p.arcade.bottom >= b.bottom - 8;
        const blocked = this.wallAhead() || (!this.floorAhead() && !lured);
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
          if (this.raidGoal) {
            this.lvl.hitTent?.(this.raidGoal.x, d.damage);
            this.raidGoal = null;
          }
        }
        break;
      case 'attack':
        if (!this.floorAhead()) b.setVelocityX(0);
        if (now >= this.until) {
          b.setVelocityX(0);
          // an elite's extra move: a second swing right behind the first, with a shorter (still visible) warning
          if (this.hasExtraMove() && !this.followed && Math.abs(dx) < d.attackRange + 14 && !this.raid) {
            this.followed = true;
            this.face(this.dirToPlayer());
            const quick = readableWindup(d.windupMs, 0.65); // shorter than the first, never below the readable minimum
            this.setAi('windup', quick);
            this.anim('windup', true);
            this.telegraph(quick);
            break;
          }
          this.setAi('recover', d.recoverMs);
          this.anim('idle', true);
        }
        break;
      case 'recover':
        b.setVelocityX(approach0(b.velocity.x, 20));
        if (now >= this.until) {
          this.followed = false;
          this.setAi('chase');
        }
        break;
      default:
        break;
    }
  }
}

// =========================================================================== Shieldbearer

export class Shield extends Husk {
  /** Frontal blows turned so far: a shield is not a wall, it breaks under repeated blows (combat/rules.ts). */
  private shieldState: ShieldState = { blocks: 0, resetAt: 0 };

  /** Shields protect archers: a shield near a shooter steps in front of him (on Rakan's side) and holds the line. */
  protected override tactics(): boolean {
    const p = this.lvl.player;
    if (Math.abs(p.x - this.x) < 70) return false; // close: fight
    const ally = this.lvl.liveEnemies?.().find((o) => o !== this && o.alive && (o.def.kind === 'archer' || o.def.kind === 'wallarcher' || o.def.kind === 'crossbow') && Math.abs(o.x - this.x) < 190 && Math.abs(o.y - this.y) < 40);
    if (!ally) return false;
    const b = this.arcade;
    const off = ally.x + Math.sign(p.x - ally.x) * 30 - this.x;
    if (Math.abs(off) < 8 || !this.floorAheadToward(Math.sign(off))) {
      b.setVelocityX(0);
      this.anim('idle');
      return true;
    }
    b.setVelocityX(Math.sign(off) * this.def.chaseSpeed * 0.8);
    this.anim('move');
    return true;
  }

  private floorAheadToward(dir: number): boolean {
    return this.lvl.isSolidAt(this.x + dir * (this.def.body.w / 2 + 4), this.arcade.bottom + 4);
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number, guardBreak = false): boolean {
    const front = (fromX - this.x) * this.facing > 0;
    const guarding = this.ai !== 'windup' && this.ai !== 'attack' && this.ai !== 'hurt' && this.ai !== 'stunned' && this.ai !== 'dead';
    if (front && guarding && !guardBreak) {
      const r = shieldBlock(this.shieldState, this.lvl.now);
      this.shieldState = r.state;
      if (r.broken) {
        // the guard gives way: sparks, a stagger and the parry mark; the next hit is a critical
        this.lvl.feel.fx('spark', this.x + this.facing * 13, this.y - 4, this.facing === 1 ? -1 : 1);
        this.lvl.feel.burst('embers', this.x + this.facing * 13, this.y - 16, 8);
        sfx('block');
        this.stun(SHIELD_BREAK_STUN_MS);
        return false;
      }
      this.anim('block', true);
      this.arcade.setVelocityX(-this.facing * 60);
      this.lvl.feel.fx('spark', this.x + this.facing * 13, this.y - 4, this.facing === 1 ? -1 : 1);
      this.lvl.feel.burst('embers', this.x + this.facing * 13, this.y - 16, 4);
      sfx('block');
      this.setAi('recover', 200);
      return false;
    }
    return super.takeHit(damage, fromX, knockback, launch, guardBreak);
  }
}

// =========================================================================== Cursed Archer

export class Archer extends Enemy {
  private volley: VolleyState = { fired: 0, nextAt: 0 };
  private plan: VolleyPlan | null = null;
  /** The aim is frozen (a crossbow): the shot goes where the line pointed, from where the line started. */
  protected aimFrozen = false;
  protected lockX = 0;
  protected lockY = 0;

  /** Where the bolt leaves the weapon: the aim line and the shot share this one point. */
  protected muzzle(): { x: number; y: number } {
    return { x: this.x + this.facing * 13, y: this.y - (this.def.shootY ?? 19) };
  }

  /** Where shot number `i` of `n` is aimed (an archer follows Rakan; a crossbow overrides it with its locked aim). */
  protected shotTarget(i: number, n: number): { x: number; y: number } {
    const p = this.lvl.player;
    const spread = n > 1 ? (i - (n - 1) / 2) * 11 : 0;
    return { x: p.x, y: p.y - 15 + spread };
  }

  /** Hook: draws the aim line during the wind-up (the Crossbowman). */
  protected aimTelegraph(): void {}

  /** Drops any frozen aim (a new wind-up, a stun, a respawn). */
  protected clearAim(): void {
    this.aimFrozen = false;
    this.plan = null;
  }

  override reset(): void {
    this.clearAim();
    super.reset();
  }

  override stun(ms: number): void {
    this.clearAim();
    super.stun(ms);
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number, guardBreak = false): boolean {
    // a hit that staggers an archer interrupts the draw: no frozen aim carries over to the next shot
    const killed = super.takeHit(damage, fromX, knockback, launch, guardBreak);
    if (this.ai === 'hurt' || this.ai === 'dead') this.clearAim();
    return killed;
  }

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
        // no new draw while solid cover is in the way: the bolt would only strike the stone
        if (this.aware() && this.hasLineOfSight() && this.mayAttack('ranged')) {
          this.clearAim();
          this.face(this.dirToPlayer());
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
        }
        break;
      case 'windup':
        if (!this.aimFrozen) this.face(this.dirToPlayer());
        this.aimTelegraph();
        if (now >= this.until) {
          // the shots of this volley (an elite adds one) and a real gap between them
          this.plan = planVolley(d.volley ?? 1, this.hasExtraMove(), d.volleyGapMs, d.attackMs);
          this.volley = { fired: 0, nextAt: now };
          this.setAi('attack', this.plan.activeMs);
          this.anim('attack', true);
        }
        break;
      case 'attack': {
        const plan = this.plan ?? planVolley(d.volley ?? 1, this.hasExtraMove(), d.volleyGapMs, d.attackMs);
        const step = stepVolley(this.volley, now, plan);
        this.volley = step.state;
        if (step.fire) {
          const m = this.muzzle();
          const t = this.shotTarget(step.state.fired - 1, plan.count);
          this.lvl.spawnArrow(m.x, m.y, t.x, t.y, d.arrowSpeed ?? 170, d.damage, d.shotTint, d.heavy);
          sfx('arrow');
        }
        if (this.aimFrozen) this.aimTelegraph(); // the line stays until the last bolt has left
        // after a long frame the volley still finishes: shots owed are fired (one per tick) before recovering
        if (volleyOver(this.volley, plan, now, this.until)) {
          this.clearAim();
          this.setAi('recover', d.recoverMs);
          this.anim('idle', true);
        }
        break;
      }
      case 'recover':
        if (now >= this.until) this.setAi('idle');
        break;
      default:
        break;
    }
  }
}

// =========================================================================== Crossbowman and the wall turret

/**
 * Crossbowman: slower than an archer, heavy bolts flying straight. A red aim line follows Rakan while he
 * draws and freezes a third of a second before the shot. From then on the line IS the shot: the bolt leaves
 * the same muzzle along the same line (an elite's second bolt follows the same line a beat later), so the
 * warning is honest: move after the lock and it misses, or parry it.
 */
export class Crossbowman extends Archer {
  protected override shotTarget(): { x: number; y: number } {
    return this.aimFrozen ? { x: this.lockX, y: this.lockY } : super.shotTarget(0, 1);
  }

  protected override aimTelegraph(): void {
    const p = this.lvl.player;
    if (!this.aimFrozen) {
      if (aimLocked(this.lvl.now, this.until)) this.aimFrozen = true;
      else {
        this.lockX = p.x;
        this.lockY = p.y - 15;
      }
    }
    const m = this.muzzle();
    this.lvl.aimLine?.(m.x, m.y, this.lockX, this.lockY, this.aimFrozen);
  }
}

/**
 * Wall crossbow turret: bolted to a wall, it cannot move. It turns toward Rakan, a red line shows where it aims
 * (following him, then frozen just before it fires), one heavy bolt, a long reload. It can be broken.
 */
export class Turret extends Enemy {
  private lockX = 0;
  private lockY = 0;
  private nextShot = 0;

  constructor(lvl: EnemyWorld, scene: Phaser.Scene, x: number, feetY: number, id: string, def: EnemyDef) {
    super(lvl, scene, x, feetY, id, def);
    this.arcade.setImmovable(true);
    this.arcade.setAllowGravity(false);
  }

  protected think(): void {
    const d = this.def;
    const now = this.lvl.now;
    const p = this.lvl.player;
    this.arcade.setVelocity(0, 0);
    switch (this.ai) {
      case 'idle':
      case 'patrol':
      case 'chase':
        this.anim('idle');
        this.face(this.dirToPlayer());
        if (now >= this.nextShot && this.aware() && this.hasLineOfSight()) {
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
          this.lockX = p.x;
          this.lockY = p.y - 15;
        }
        break;
      case 'windup': {
        const locked = aimLocked(now, this.until);
        if (!locked) this.face(this.dirToPlayer()); // once locked, the turret keeps its side: the bolt leaves where the line starts
        if (!locked) {
          this.lockX = p.x;
          this.lockY = p.y - 15;
        }
        this.lvl.aimLine?.(this.x + this.facing * 14, this.y - (d.shootY ?? 14), this.lockX, this.lockY, locked);
        if (now >= this.until) {
          this.setAi('attack', d.attackMs);
          this.anim('attack', true);
          this.lvl.spawnArrow(this.x + this.facing * 14, this.y - (d.shootY ?? 14), this.lockX, this.lockY, d.arrowSpeed ?? 240, d.damage, d.shotTint, true);
          sfx('arrow');
        }
        break;
      }
      case 'attack':
        if (now >= this.until) {
          this.setAi('recover', d.recoverMs);
          this.anim('idle', true);
          this.nextShot = now + d.recoverMs;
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

// =========================================================================== Carrion Swarm (flyer)

export class Swarm extends Enemy {
  private target = { x: 0, y: 0 };
  private nextAttack = 0;

  constructor(lvl: EnemyWorld, scene: Phaser.Scene, x: number, y: number, id: string, def: EnemyDef) {
    super(lvl, scene, x, y, id, def);
    this.arcade.setAllowGravity(false);
  }

  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    const p = this.lvl.player;
    switch (this.ai) {
      case 'idle':
      case 'patrol':
      case 'chase': {
        // hover and drift above the player, keeping the home height
        const bob = Math.sin(now / 260 + this.home.x) * 10;
        const near = this.aware();
        const tx = near ? Phaser.Math.Clamp(p.x - this.facing * 40, this.home.x - 120, this.home.x + 120) : this.home.x;
        b.setVelocity(Phaser.Math.Clamp((tx - this.x) * 2, -d.chaseSpeed, d.chaseSpeed), (this.home.y + bob - this.y) * 3);
        if (near) this.face(this.dirToPlayer());
        this.anim('move');
        if (near && now >= this.nextAttack && Math.abs(p.x - this.x) < 110 && this.mayAttack('melee')) {
          b.setVelocity(0, 0);
          this.target = { x: p.x, y: p.y - 12 };
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
          sfx('roar');
        }
        break;
      }
      case 'windup':
        b.setVelocity(0, -8);
        if (now >= this.until) {
          const a = Math.atan2(this.target.y - this.y, this.target.x - this.x);
          b.setVelocity(Math.cos(a) * d.lungeSpeed, Math.sin(a) * d.lungeSpeed);
          this.face(Math.cos(a) >= 0 ? 1 : -1);
          this.setAi('attack', d.attackMs);
          this.anim('attack', true);
        }
        break;
      case 'attack':
        if (now >= this.until || b.blocked.down || b.blocked.left || b.blocked.right || this.y > this.target.y + 20) {
          this.setAi('recover', d.recoverMs);
          this.anim('move', true);
        }
        break;
      case 'recover':
        b.setVelocity((this.home.x - this.x) * 0.8, Math.min(-50, (this.home.y - this.y) * 2));
        if (Math.abs(this.y - this.home.y) < 6 || now >= this.until + 1500) {
          this.nextAttack = now + 900;
          this.setAi('idle');
        }
        break;
      default:
        break;
    }
  }

  override reset(): void {
    super.reset();
    this.arcade.setAllowGravity(false);
  }
}

// =========================================================================== World 2: the pact-bound forces

/** Pact Raider: fast, light; hops back out of a swing now and then (then it is open to a counter). */
export class Raider extends Husk {
  private nextDodge = 0;
  private nextVault = 0;
  private vaultUntil = 0;
  /** When the current hop began (the short window in which a blow whiffs). */
  private dodgeAt = -1e9;
  private sawSwing = false;
  /** The last time ANY raider dodged (shared: raiders do not all hop together). */
  /** Used only when a level has no coordinator; otherwise the per-level one on the coordinator is used. */
  private soloDodgeAt = -1e9;

  protected override think(): void {
    // mid-vault the leap carries him: no steering
    if (this.lvl.now < this.vaultUntil && !this.arcade.blocked.down) return;
    super.think();
  }

  override reset(): void {
    this.dodgeAt = -1e9;
    this.nextDodge = 0;
    this.sawSwing = false;
    super.reset();
  }

  /**
   * Flanking and evasion. Both happen BEFORE a blow lands and are readable: the hop starts when Rakan begins a swing
   * (a short anticipation, then a back-step), it has a cooldown, and it ends in a recovery in which he is open.
   */
  protected override tactics(): boolean {
    const now = this.lvl.now;
    const p = this.lvl.player;
    const dx = p.x - this.x;

    // swing edge: dodge only a swing that has just begun (never a blow already landing)
    const swinging = p.mode === 'attack';
    const started = swinging && !this.sawSwing;
    this.sawSwing = swinging;
    if (
      shouldRaiderDodge({
        now,
        nextDodgeAt: this.nextDodge,
        free: this.ai === 'chase',
        grounded: this.arcade.blocked.down,
        hp: this.hp,
        playerSwingStarted: started,
        distance: Math.abs(dx),
        playerInFront: dx * this.facing > 0,
        lastGroupDodgeAt: this.lvl.coordinator?.lastGroupDodgeAt ?? this.soloDodgeAt,
        roomBehind: this.lvl.isSolidAt(this.x - this.facing * (this.def.body.w / 2 + 6), this.arcade.bottom + 4),
      })
    ) {
      this.nextDodge = now + RAIDER_DODGE_COOLDOWN_MS;
      if (this.lvl.coordinator) this.lvl.coordinator.lastGroupDodgeAt = now;
      else this.soloDodgeAt = now;
      this.dodgeAt = now;
      this.arcade.setVelocity(-this.facing * 150, -110);
      this.anim('dodge', true);
      this.lvl.feel.burst('sand', this.x, this.y - 2, 4);
      this.setAi('recover', RAIDER_DODGE_RECOVER_MS); // open to a counter once the hop is over
      return true;
    }

    if (now < this.nextVault || Math.abs(dx) > 52 || Math.abs(dx) < 14 || !this.arcade.blocked.down) return false;
    const busy = this.lvl.liveEnemies?.().some((o) => o !== this && o.alive && (o.x - p.x) * dx > 0 && Math.abs(o.x - p.x) < 72 && (o.ai === 'windup' || o.ai === 'attack' || o.ai === 'chase'));
    if (!busy) return false;
    this.nextVault = now + 5000;
    this.vaultUntil = now + 650;
    this.arcade.setVelocity(Math.sign(dx) * 185, -255);
    this.anim('dodge', true);
    sfx('jump');
    this.lvl.feel.burst('dust', this.x, this.arcade.bottom, 4);
    return true;
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number, guardBreak = false): boolean {
    // only the first moments of the hop slip a blow; recovery and everything else is a clean, punishable hit
    if (this.ai === 'recover' && dodgeEvades(this.lvl.now, this.dodgeAt)) {
      this.lvl.feel.burst('sand', this.x, this.y - 2, 3);
      return false;
    }
    return super.takeHit(damage, fromX, knockback, launch, guardBreak);
  }
}

/** Spear Guard: a long thrust, and the spear shaft turns away a frontal blow (parry or break it). */
export class SpearGuard extends Shield {
  private nextStep = 0;
  private backUntil = 0;

  /**
   * Its own fighting style (not the Shieldbearer's): it does not shelter archers. It keeps a thrusting distance
   * and takes a cautious step back when Rakan closes inside the shaft, then thrusts again (the base chase).
   */
  protected override tactics(): boolean {
    const now = this.lvl.now;
    const dist = Math.abs(this.lvl.player.x - this.x);
    if (now < this.backUntil) {
      this.arcade.setVelocityX(-this.facing * this.def.chaseSpeed * 1.8);
      this.anim('move');
      return true;
    }
    if (spearShouldStepBack(dist, now, this.nextStep, this.ai === 'chase', this.floorBehind())) {
      this.nextStep = now + SPEAR_STEP_BACK_COOLDOWN_MS;
      this.backUntil = now + SPEAR_STEP_BACK_MS;
      return true;
    }
    return false;
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number, guardBreak = false): boolean {
    // the shaft turns a blow from a distance only: inside its close range the guard is open
    return super.takeHit(damage, fromX, knockback, launch, guardBreak || !spearGuards(Math.abs(fromX - this.x)));
  }
}

/** Wall Archer: a volley of arrows from the battlements (def.volley). */
export class WallArcher extends Archer {
  private nextStep = 0;
  private backUntil = 0;

  protected override think(): void {
    const now = this.lvl.now;
    super.think();
    // threatened on a wide ledge: a short step back to keep shooting distance (never on a narrow turret perch)
    const dist = Math.abs(this.lvl.player.x - this.x);
    const wide = [14, 28, 42].every((o) => this.lvl.isSolidAt(this.x - this.facing * o, this.arcade.bottom + 4));
    if ((this.ai === 'idle' || this.ai === 'recover') && dist < 46 && wide && now >= this.nextStep) {
      this.nextStep = now + 2600;
      this.backUntil = now + 300;
    }
    if (now < this.backUntil && (this.ai === 'idle' || this.ai === 'recover')) {
      this.arcade.setVelocityX(-this.facing * 55); // an archer stands still (chaseSpeed 0): a fixed short step
      this.anim('move');
    }
  }
}

/** Oil Pourer: stands on the wall and tips a cauldron: a burning column falls in front of it. */
export class OilPourer extends Enemy {
  private spilled = 0;

  protected think(): void {
    const d = this.def;
    const now = this.lvl.now;
    this.arcade.setVelocityX(0);
    switch (this.ai) {
      case 'idle':
      case 'patrol':
      case 'chase':
        this.anim('idle');
        if (this.aware() && Math.abs(this.lvl.player.x - this.x) < d.attackRange) {
          this.face(this.dirToPlayer());
          this.setAi('windup', d.windupMs);
          this.anim('windup', true);
          this.telegraph(d.windupMs);
          // the oil lands where the cauldron is aimed: mark it
          this.lvl.markDanger(this.x + this.facing * 20, this.arcade.bottom, d.windupMs);
        }
        break;
      case 'windup':
        if (now >= this.until) {
          this.setAi('attack', d.attackMs);
          this.anim('attack', true);
          sfx('swing');
        }
        break;
      case 'attack':
        if (now >= this.spilled) {
          this.spilled = now + 70;
          this.lvl.feel.burst('embers', this.x + this.facing * 20, this.arcade.bottom + Phaser.Math.Between(-10, 40), 2);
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

/** Siege Brute: big and slow; a long wind-up, then a charge that smashes cracked stone. */
export class Brute extends Husk {
  override tick(): void {
    super.tick();
    if (this.ai === 'attack' && this.wallAhead()) {
      this.lvl.smash?.(this.x + this.facing * (this.def.body.w / 2 + 6), this.arcade.bottom - 10);
      this.lvl.feel.shake(T.shakeLight * 2, 140);
      // it hits the wall at full tilt: dazed, and the next blow is a critical (a clear punish window)
      this.arcade.setVelocityX(0);
      this.stun(900);
    }
  }
}

/** Ember Hound: fast pack animal; when one notices Rakan the whole pack comes. */
export class Hound extends Husk {
  private called = false;
  /** No new pounce before this: a pounce is followed by a back-off, and pack mates pounce in turn. */
  private nextPounce = 0;
  private prevAi: AiState = 'idle';

  protected override tactics(): boolean {
    const now = this.lvl.now;
    if (now >= this.nextPounce) return false;
    // between pounces: keep a leaping distance (back off if Rakan is close), face him, wait for the turn
    const close = Math.abs(this.lvl.player.x - this.x) < 56 && this.floorBehind();
    this.arcade.setVelocityX(close ? -this.facing * this.def.chaseSpeed * 0.7 : 0);
    this.anim(close ? 'move' : 'idle');
    return true;
  }

  protected override think(): void {
    const now = this.lvl.now;
    const was = this.prevAi;
    super.think();
    if (was === 'chase' && this.ai === 'windup') {
      // the pack goes one at a time: nearby hounds hold their pounce a beat
      for (const o of this.lvl.liveEnemies?.() ?? []) {
        if (o !== this && o instanceof Hound && Math.abs(o.x - this.x) < 220) o.nextPounce = Math.max(o.nextPounce, now + 450);
      }
    }
    if (this.ai === 'recover') {
      // after the pounce it backs off (still open to a counter), then circles before the next one
      if (this.floorBehind()) this.arcade.setVelocityX(-this.facing * this.def.chaseSpeed * 0.8);
      if (was !== 'recover') this.nextPounce = now + this.def.recoverMs + 700;
    }
    this.prevAi = this.ai;
    if (!this.called && this.ai === 'chase') {
      this.called = true;
      for (const o of this.lvl.liveEnemies?.() ?? []) {
        if (o !== this && o instanceof Hound && Math.abs(o.x - this.x) < 220) o.rouse();
      }
    }
    if (this.ai === 'patrol' || this.ai === 'idle') this.called = false;
  }

  override reset(): void {
    this.nextPounce = 0;
    this.prevAi = 'idle';
    super.reset();
  }
}

// =========================================================================== The Gatekeeper (mini-boss of 2-5)

/**
 * Heavy halberd (long overhead slam, telegraphed) and a shield bash (short and fast). At half health he calls
 * two Spear Guards. Super armour, but a parry stuns him like anything else.
 */
export class Gatekeeper extends Enemy {
  private started = false;
  private summoned = false;
  /** The guard he called: removed when the fight is reset, so a retry does not stack guards. */
  private guards: Enemy[] = [];
  private nextAttack = 0;
  private move: 'slam' | 'bash' = 'slam';

  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    const p = this.lvl.player;
    const dist = Math.abs(p.x - this.x);
    switch (this.ai) {
      case 'idle':
      case 'patrol':
        this.anim('idle');
        if (!this.started && !p.dead && dist < 220) {
          this.started = true;
          this.setAi('intro', 1100);
          this.lvl.onBoss(this, 'start');
          sfx('roar');
          this.lvl.feel.shake(T.shakeHeavy, 400);
        } else if (this.started) this.setAi('chase');
        break;
      case 'intro':
      case 'transform':
        b.setVelocityX(0);
        this.anim('idle');
        if (now >= this.until) {
          this.nextAttack = now + 400;
          this.setAi('chase');
        }
        break;
      case 'chase': {
        this.face(this.dirToPlayer());
        if (p.dead) {
          b.setVelocityX(0);
          this.anim('idle');
          break;
        }
        if (now >= this.nextAttack && dist < d.attackRange) {
          this.move = dist < 44 ? 'bash' : 'slam';
          b.setVelocityX(0);
          const ms = this.move === 'slam' ? d.windupMs : 520;
          this.setAi('windup', ms);
          this.anim(this.move === 'slam' ? 'windup' : 'bashwind', true);
          this.telegraph(ms);
          break;
        }
        const go = dist > 40 && this.floorAhead() && !this.wallAhead();
        b.setVelocityX(go ? this.facing * d.chaseSpeed : 0);
        this.anim(go ? 'move' : 'idle');
        break;
      }
      case 'windup':
        b.setVelocityX(0);
        this.face(this.dirToPlayer());
        if (now >= this.until) {
          const slam = this.move === 'slam';
          this.setAi('attack', slam ? d.attackMs : 220);
          this.anim(slam ? 'attack' : 'bash', true);
          b.setVelocityX(this.floorAhead() ? this.facing * (slam ? d.lungeSpeed : 120) : 0);
          sfx('swingHeavy');
          this.lvl.feel.shake(T.shakeLight * 2, 120);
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
        if (now >= this.until) {
          this.nextAttack = now + 450;
          this.setAi('chase');
        }
        break;
      default:
        break;
    }
  }

  override activeHitbox(): Phaser.Geom.Rectangle | null {
    if (this.ai !== 'attack') return null;
    return this.hitboxRect(this.move === 'bash' ? { x: 0, y: -32, w: 36, h: 30 } : this.def.hitbox);
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number): boolean {
    if (this.ai === 'intro' || this.ai === 'transform' || this.ai === 'dead') return false;
    const killed = super.takeHit(damage, fromX, knockback, launch);
    this.lvl.onBoss(this, 'hit');
    if (!killed && !this.summoned && this.hp <= this.def.hp / 2) {
      this.summoned = true;
      this.setAi('transform', 1300);
      this.arcade.setVelocityX(0);
      this.anim('idle', true);
      sfx('roar');
      this.lvl.feel.shake(T.shakeHeavy, 500);
      this.lvl.feel.burst('embers', this.x, this.y - 20, 24);
      this.lvl.toast?.('The Gatekeeper calls the guard!');
      for (const off of [-70, 70]) {
        const g = this.lvl.spawnEnemy?.('spear_guard', this.x + off, this.home.y);
        if (g) this.guards.push(g);
      }
    }
    return killed;
  }

  protected override onStunEnd(): void {
    this.nextAttack = this.lvl.now + 500;
  }

  override reset(): void {
    this.started = false;
    this.summoned = false;
    for (const g of this.guards) g.vanish();
    this.guards = [];
    super.reset();
  }
}

// =========================================================================== The Stone-Helm Champion (boss of 2-10)

/**
 * Three phases (the helm is his armour and his pact):
 *  1. the duel: an overhead sword blow and a shield charge, both telegraphed (parry the blow, Forked Strike or
 *     a counter after the charge hits a wall);
 *  2. the pact (2/3 health): ember cracks run across the helm; his blows throw fire along the ground, he slams
 *     the floor and calls ember rain;
 *  3. the helm splits (1/3 health): faster, desperate, more rain and slams.
 */
export class Champion extends Enemy {
  private started = false;
  private phase = 1;
  private nextAttack = 0;
  private move: 'over' | 'charge' | 'slam' | 'cast' | 'leap' = 'over';
  /** The last few moves chosen: no move more than twice in a row (combat/rules.ts). Cleared on retry. */
  private moveHistory: Champion['move'][] = [];
  private atkStart = 0;
  private fired = false;
  /** the Champion of the Trench (1-10): no ember, a giant with leaping slams; he waits for the cutscene (begin()) */
  begun = false;
  private rematch = false;
  private leapAt = 0;
  private landedAt = -1;

  private get trench(): boolean {
    return this.id === 'trench_champion';
  }

  begin(): void {
    if (this.begun || !this.alive) return;
    this.begun = true;
    this.scripted = false;
    this.arcade.setAllowGravity(true);
    this.started = true;
    this.setAi('chase');
    this.nextAttack = this.lvl.now + 700;
    this.lvl.onBoss(this, 'start');
  }

  private get rate(): number {
    return this.phase === 1 ? 1 : this.phase === 2 ? 1.15 : 1.4;
  }

  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    const p = this.lvl.player;
    const dist = Math.abs(p.x - this.x);
    switch (this.ai) {
      case 'idle':
      case 'patrol':
        this.anim('idle');
        if (this.trench) {
          this.face(this.dirToPlayer());
          if (this.rematch && dist < 170) {
            this.rematch = false;
            this.begin();
          }
          break;
        }
        if (!this.started && !p.dead && dist < 240) {
          this.started = true;
          this.setAi('intro', 900);
          this.lvl.onBoss(this, 'start');
          this.lvl.beginBossTalk?.('valley10_boast');
          sfx('roar');
          this.lvl.feel.shake(T.shakeHeavy, 500);
        } else if (this.started) this.setAi('chase');
        break;
      case 'intro':
      case 'transform':
        b.setVelocityX(0);
        this.anim('idle');
        if (now >= this.until && !this.lvl.isTalking?.()) {
          this.nextAttack = now + 500;
          this.setAi('chase');
        }
        break;
      case 'chase': {
        this.face(this.dirToPlayer());
        if (p.dead) {
          b.setVelocityX(0);
          this.anim('idle');
          break;
        }
        if (now >= this.nextAttack) {
          this.pick(dist);
          if (this.ai !== 'chase') break;
        }
        const go = dist > 44 && this.floorAhead() && !this.wallAhead();
        b.setVelocityX(go ? this.facing * d.chaseSpeed * this.rate : 0);
        this.anim(go ? 'move' : 'idle');
        break;
      }
      case 'windup':
      case 'attack':
      case 'recover':
        this.runMove(now);
        break;
      default:
        break;
    }
  }

  private pick(dist: number): void {
    const r = Math.random();
    let m: Champion['move'];
    if (this.trench) {
      // 1: the blow and the charge (parry, or step aside and strike); 2: he leaps; 3: faster, leaps and slams
      if (this.phase === 1) m = dist > 130 || r < 0.35 ? 'charge' : 'over';
      else if (this.phase === 2) m = r < 0.35 ? 'leap' : dist > 130 || r < 0.55 ? 'charge' : 'over';
      else m = r < 0.35 ? 'leap' : r < 0.55 && dist < 110 ? 'slam' : r < 0.75 ? 'charge' : 'over';
      if ((m === 'over' || m === 'slam') && dist > 120) m = 'leap';
      const far = dist > 120;
      const opts: Champion['move'][] = this.phase === 1 ? (far ? ['charge'] : ['charge', 'over']) : far ? ['leap', 'charge'] : this.phase === 2 ? ['leap', 'charge', 'over'] : dist < 110 ? ['leap', 'slam', 'charge', 'over'] : ['leap', 'charge', 'over'];
      const t = this.remember(m, opts);
      if (!t) return; // the same move a third time with nothing else to use at this range: walk in first
      m = t;
      this.move = m;
      this.atkStart = this.lvl.now;
      this.fired = false;
      this.landedAt = -1;
      this.arcade.setVelocityX(0);
      this.setAi('windup');
      this.telegraph(this.windupMs());
      return;
    }
    if (this.phase === 1) m = dist > 120 || r < 0.3 ? 'charge' : dist < 100 ? 'over' : 'charge';
    else if (this.phase === 2) m = r < 0.3 ? 'cast' : r < 0.5 && dist < 90 ? 'slam' : dist > 130 || r < 0.65 ? 'charge' : 'over';
    else m = r < 0.35 ? 'cast' : r < 0.6 && dist < 100 ? 'slam' : r < 0.78 ? 'charge' : 'over';
    if ((m === 'over' || m === 'slam') && dist > 110) m = 'charge';
    const near = dist <= 110;
    const t = this.remember(m, this.phase === 1 ? (near ? ['charge', 'over'] : ['charge']) : near ? ['cast', 'slam', 'charge', 'over'] : ['cast', 'charge']);
    if (!t) return; // the same move a third time with nothing else to use at this range: walk in first
    m = t;
    this.move = m;
    this.atkStart = this.lvl.now;
    this.fired = false;
    this.arcade.setVelocityX(0);
    this.setAi('windup');
    const ms = this.windupMs();
    this.telegraph(ms);
  }

  private remember(m: Champion['move'], options: Champion['move'][]): Champion['move'] | null {
    const pick = limitRepeats(m, this.moveHistory, options);
    if (this.moveHistory.length >= 2 && this.moveHistory.slice(-2).every((h) => h === pick)) {
      this.nextAttack = this.lvl.now + 600; // close the distance; the next choice will have other moves to pick from
      return null;
    }
    this.moveHistory = [...this.moveHistory, pick].slice(-4);
    return pick;
  }

  private windupMs(): number {
    const base = this.move === 'over' ? 800 : this.move === 'charge' ? 650 : this.move === 'slam' ? 900 : this.move === 'leap' ? 800 : 1000;
    return base / this.rate;
  }

  private runMove(now: number): void {
    const d = this.def;
    const b = this.arcade;
    const t = now - this.atkStart;
    const w = this.windupMs();
    const m = this.move;
    if (m === 'over') {
      if (this.ai === 'windup') {
        this.anim('windup');
        this.face(this.dirToPlayer());
        if (t >= w) {
          this.setAi('attack', d.attackMs);
          this.anim('attack', true);
          b.setVelocityX(this.floorAhead() ? this.facing * d.lungeSpeed : 0);
          sfx('swingHeavy');
          this.lvl.feel.shake(T.shakeLight * 2, 120);
          if (this.phase >= 2 && !this.trench) {
            // fire runs along the ground from the blade
            this.lvl.spawnFireball(this.x + this.facing * 22, this.arcade.bottom - 7, this.facing * 140, 0, 20, true);
          }
        }
      } else if (this.ai === 'attack') {
        if (!this.floorAhead()) b.setVelocityX(0);
        if (now >= this.until) {
          b.setVelocityX(0);
          this.setAi('recover', d.recoverMs / this.rate);
          this.anim('idle', true);
        }
      } else if (now >= this.until) this.endMove();
      return;
    }
    if (m === 'charge') {
      if (this.ai === 'windup') {
        this.anim('chargewind');
        this.face(this.dirToPlayer());
        if (t >= w) {
          this.setAi('attack', 760);
          this.anim('charge', true);
          sfx('swingHeavy');
        }
      } else if (this.ai === 'attack') {
        const wall = this.wallAhead() || !this.floorAhead();
        if (wall) {
          // the charge hits a wall (or the edge): he is stunned and open
          b.setVelocityX(0);
          this.lvl.feel.shake(T.shakeHeavy, 260);
          this.lvl.feel.burst('sand', this.x + this.facing * 14, this.arcade.bottom - 10, 14);
          sfx('wallBreak');
          this.lvl.smash?.(this.x + this.facing * (d.body.w / 2 + 6), this.arcade.bottom - 10);
          this.stun(1100);
          return;
        }
        b.setVelocityX(this.facing * 230 * this.rate);
        if (now >= this.until) {
          b.setVelocityX(0);
          this.setAi('recover', d.recoverMs / this.rate);
          this.anim('idle', true);
        }
      } else if (now >= this.until) this.endMove();
      return;
    }
    if (m === 'leap') {
      // a standing leap onto Rakan: crouch (warning), spring, and a landing blow
      if (this.ai === 'windup') {
        this.anim('chargewind');
        this.face(this.dirToPlayer());
        if (t >= w) {
          const p = this.lvl.player;
          this.leapAt = now;
          this.landedAt = -1;
          this.setAi('attack', 1500);
          b.setVelocity(Phaser.Math.Clamp((p.x - this.x) * 1.15, -250, 250), -330);
          this.showFrame('slam', 0);
          sfx('swingHeavy');
        }
      } else if (this.ai === 'attack') {
        if (this.landedAt < 0) {
          this.showFrame('slam', 1);
          if (now - this.leapAt > 220 && b.blocked.down) {
            this.landedAt = now;
            b.setVelocityX(0);
            this.showFrame('slam', 2);
            sfx('quake');
            this.lvl.feel.shake(T.shakeHeavy * 1.3, 320);
            this.lvl.feel.burst('dust', this.x, this.arcade.bottom - 2, 18);
            this.until = now + 300;
          }
        } else if (now >= this.until) {
          this.setAi('recover', d.recoverMs / this.rate);
          this.anim('idle', true);
        }
      } else if (now >= this.until) this.endMove();
      return;
    }
    if (m === 'slam') {
      const hit = w * 0.7;
      this.showFrame('slam', t < hit ? 0 : t < hit + 140 ? 1 : 2);
      if (this.ai === 'windup' && t >= hit) {
        this.ai = 'attack';
        this.until = now + 260;
        sfx('quake');
        this.lvl.feel.shake(T.shakeHeavy * 1.3, 320);
        this.lvl.feel.burst('dust', this.x, this.arcade.bottom - 2, 16);
        if (!this.trench) {
          this.lvl.spawnFireball(this.x + 14, this.arcade.bottom - 7, 160, 0, 20, true);
          this.lvl.spawnFireball(this.x - 14, this.arcade.bottom - 7, -160, 0, 20, true);
        }
      }
      if (this.ai === 'attack' && now >= this.until) this.setAi('recover', d.recoverMs / this.rate);
      else if (this.ai === 'recover' && now >= this.until) this.endMove();
      return;
    }
    // cast: ember rain where Rakan stands (marked first)
    this.showFrame('cast', t < w * 0.4 ? 0 : t < w * 0.7 ? 1 : 2);
    if (!this.fired && t >= w * 0.7) {
      this.fired = true;
      sfx('roar');
      this.lvl.feel.shake(T.shakeHeavy, 260);
      this.lvl.feel.burst('embers', this.x, this.arcade.bottom - 24, 24);
      const p = this.lvl.player;
      const offs = this.phase === 2 ? [-56, 0, 56] : [-80, -40, 0, 40, 80];
      for (const off of offs) {
        const x = p.x + off;
        this.lvl.markDanger(x, this.home.y, 700);
        this.scene.time.delayedCall(700, () => {
          if (this.active && this.alive) this.lvl.spawnFireball(x, this.home.y - 170, 0, 260, 20, false);
        });
      }
    }
    if (t >= w + 300 / this.rate) this.endMove();
  }

  private endMove(): void {
    this.nextAttack = this.lvl.now + (this.phase === 1 ? 650 : this.phase === 2 ? 450 : 250);
    this.setAi('chase');
    this.currentAnim = '';
  }

  override activeHitbox(): Phaser.Geom.Rectangle | null {
    if (this.ai !== 'attack') return null;
    if (this.move === 'charge') return this.hitboxRect({ x: 0, y: -34, w: 34, h: 32 });
    if (this.move === 'slam') return this.hitboxRect({ x: -26, y: -20, w: 52, h: 20 });
    if (this.move === 'cast') return null;
    if (this.move === 'leap') return this.landedAt >= 0 && this.lvl.now - this.landedAt < 220 ? this.hitboxRect({ x: -34, y: -26, w: 68, h: 30 }) : null;
    return this.hitboxRect(this.def.hitbox);
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number): boolean {
    if (this.ai === 'intro' || this.ai === 'transform' || this.ai === 'dead') return false;
    if (this.trench && !this.begun) return false;
    const killed = super.takeHit(damage, fromX, knockback, launch);
    this.lvl.onBoss(this, 'hit');
    if (killed) return true;
    const f = this.hp / this.def.hp;
    if (this.phase === 1 && f <= 2 / 3) this.enterPhase(2);
    else if (this.phase === 2 && f <= 1 / 3) this.enterPhase(3);
    return false;
  }

  private enterPhase(n: 2 | 3): void {
    this.phase = n;
    if (this.trench) {
      this.baseTint = n === 2 ? 0xe4aa98 : 0xd88a78;
      this.currentAnim = '';
      this.arcade.setVelocityX(0);
      this.setAi('transform', 1200);
      sfx('roar');
      this.lvl.feel.shake(T.shakeHeavy * 1.5, 600);
      this.lvl.feel.burst('sand', this.x, this.y - 28, 26);
      this.lvl.toast?.(n === 2 ? 'He crouches. He is going to leap!' : 'He is done playing. Parry, and strike back!');
      return;
    }
    this.art = n === 2 ? CHAMPION2 : CHAMPION3;
    this.currentAnim = '';
    this.arcade.setVelocityX(0);
    this.setAi('transform', n === 2 ? 1500 : 1700);
    sfx('roar');
    this.lvl.feel.shake(T.shakeHeavy * 1.5, 700);
    this.lvl.feel.burst('embers', this.x, this.y - 22, 36);
    if (n === 3) {
      this.lvl.feel.burst('sand', this.x, this.y - 28, 22);
      this.lvl.feel.burst('ash', this.x, this.y - 26, 12);
    }
    this.lvl.toast?.(n === 2 ? 'Ember cracks run across the stone helm!' : 'The helm splits apart!');
  }

  protected override onStunEnd(): void {
    this.nextAttack = this.lvl.now + 400;
    this.currentAnim = '';
  }

  override reset(): void {
    this.started = false;
    this.phase = 1;
    this.moveHistory = [];
    this.art = ENEMY_ART.stone_helm_champion as CharArt;
    this.currentAnim = '';
    if (this.trench) {
      this.begun = false;
      this.rematch = true;
      this.baseTint = W1_WASH.trench_champion!;
    }
    super.reset();
  }
}

// =========================================================================== The Hollow Warden (boss)

interface Step {
  at: number;
  frame: number;
}
const SWORD: Step[] = [
  { at: 0, frame: 0 },
  { at: 0.5, frame: 1 },
  { at: 1, frame: 2 },
  { at: 1.15, frame: 3 },
  { at: 1.3, frame: 4 },
  { at: 1.6, frame: 5 },
];

export class Warden extends Enemy {
  phase2 = false;
  private started = false;
  private nextAttack = 0;
  private atkStart = 0;
  private fired = false;

  protected think(): void {
    const d = this.def;
    const b = this.arcade;
    const now = this.lvl.now;
    const p = this.lvl.player;
    const dist = Math.abs(p.x - this.x);
    const speed = this.phase2 ? 1.35 : 1;

    switch (this.ai) {
      case 'idle':
      case 'patrol':
        this.anim('idle');
        if (!this.started && !p.dead && dist < 200) {
          this.started = true;
          this.setAi('intro', 1300);
          this.lvl.onBoss(this, 'start');
          sfx('roar');
          this.lvl.feel.shake(T.shakeHeavy, 500);
        } else if (this.started) this.setAi('chase');
        break;
      case 'intro':
      case 'transform':
        b.setVelocityX(0);
        this.anim('idle');
        if (now >= this.until) {
          this.nextAttack = now + 500;
          this.setAi('chase');
        }
        break;
      case 'chase':
        this.face(this.dirToPlayer());
        if (p.dead) {
          b.setVelocityX(0);
          this.anim('idle');
          break;
        }
        if (now >= this.nextAttack) {
          if (this.phase2 && (dist > 70 || Math.random() < 0.35)) this.startAttack('ember');
          else if (dist < d.attackRange + 6) this.startAttack('sword');
        }
        if (this.ai === 'chase') {
          const go = dist > d.attackRange - 8 && this.floorAhead();
          b.setVelocityX(go ? this.facing * d.chaseSpeed * speed : 0);
          this.anim(go ? 'move' : 'idle');
        }
        break;
      case 'windup':
      case 'attack':
      case 'recover':
        this.runSword(now);
        break;
      case 'ember':
        this.runEmber(now);
        break;
      default:
        break;
    }
  }

  private startAttack(kind: 'sword' | 'ember'): void {
    this.atkStart = this.lvl.now;
    this.fired = false;
    this.arcade.setVelocityX(0);
    if (kind === 'sword') {
      this.setAi('windup');
      this.telegraph(this.windup());
    } else {
      this.setAi('ember');
      this.telegraph(700);
      sfx('roar');
    }
  }

  private windup(): number {
    return this.def.windupMs * (this.phase2 ? 0.72 : 1);
  }

  private runSword(now: number): void {
    const w = this.windup();
    const t = (now - this.atkStart) / w; // 0..1 windup, 1..1.6 strike/recover (in windup units)
    let frame = 0;
    for (const s of SWORD) if (t >= s.at) frame = s.frame;
    this.showFrame('sword', frame);
    const b = this.arcade;
    if (t >= 1 && t < 1.3) {
      if (this.ai !== 'attack') {
        this.ai = 'attack';
        b.setVelocityX(this.floorAhead() ? this.facing * this.def.lungeSpeed : 0);
        sfx('swingHeavy');
        this.lvl.feel.shake(T.shakeLight * 2, 120);
      }
    } else if (t >= 1.3) {
      this.ai = 'recover';
      b.setVelocityX(approach0(b.velocity.x, 20));
      const end = 1.3 + this.def.recoverMs / w;
      if (t >= end) {
        this.nextAttack = now + (this.phase2 ? 350 : 700);
        this.setAi('chase');
        this.currentAnim = '';
      }
    }
  }

  private runEmber(now: number): void {
    const t = now - this.atkStart;
    const frame = t < 230 ? 0 : t < 470 ? 1 : t < 700 ? 2 : t < 820 ? 3 : t < 950 ? 4 : 5;
    this.showFrame('ember', frame);
    if (!this.fired && t >= 700) {
      this.fired = true;
      const y = this.arcade.bottom - 7;
      this.lvl.spawnFireball(this.x + 14, y, 150, 0, 20, true);
      this.lvl.spawnFireball(this.x - 14, y, -150, 0, 20, true);
      // three embers fall where the player stands (marked first)
      const p = this.lvl.player;
      for (const off of [-48, 0, 48]) {
        const x = p.x + off;
        this.lvl.markDanger(x, this.home.y, 650);
        this.scene.time.delayedCall(650, () => {
          if (this.active && this.alive) this.lvl.spawnFireball(x, this.home.y - 150, 0, 260, 20, false);
        });
      }
      this.lvl.feel.shake(T.shakeHeavy, 260);
      this.lvl.feel.burst('embers', this.x, this.arcade.bottom - 6, 24);
      sfx('wallBreak');
    }
    if (t >= 1250) {
      this.nextAttack = now + 600;
      this.setAi('chase');
      this.currentAnim = '';
    }
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number): boolean {
    if (this.ai === 'intro' || this.ai === 'transform' || this.ai === 'dead') return false;
    const killed = super.takeHit(damage, fromX, knockback, launch);
    this.lvl.onBoss(this, 'hit');
    if (!killed && !this.phase2 && this.hp <= this.def.hp / 2) {
      this.phase2 = true;
      this.art = WARDEN2;
      this.currentAnim = '';
      this.setAi('transform', 1400);
      this.lvl.onBoss(this, 'phase2');
      sfx('roar');
      this.lvl.feel.shake(T.shakeHeavy * 1.5, 700);
      this.lvl.feel.burst('embers', this.x, this.y - 20, 40);
    }
    return killed;
  }

  override activeHitbox(): Phaser.Geom.Rectangle | null {
    return this.ai === 'attack' ? this.hitboxRect(this.def.hitbox) : null;
  }

  protected override onStunEnd(): void {
    this.nextAttack = this.lvl.now + (this.phase2 ? 300 : 500);
    this.currentAnim = '';
  }
}

// =========================================================================== The duel of champions (mini-boss of 1-3)

/**
 * One champion of the other army, a head taller than the rest. Phase 1: slow, readable sword blows (parry or
 * step back). Phase 2 (half health): faster, and a second blow right behind the first. He waits (and cannot be
 * hurt) until the cutscene ends and `begin()` is called; after a defeat the rematch starts when Rakan comes near.
 */
export class DuelChampion extends Husk {
  begun = false;
  private rematch = false;
  private phase2 = false;
  private readonly base: EnemyDef;

  constructor(lvl: EnemyWorld, scene: Phaser.Scene, x: number, feetY: number, id: string, def: EnemyDef) {
    super(lvl, scene, x, feetY, id, def);
    this.base = def;
  }

  begin(): void {
    if (this.begun || !this.alive) return;
    this.begun = true;
    this.scripted = false;
    this.arcade.setAllowGravity(true);
    this.setAi('chase');
    this.lvl.onBoss(this, 'start');
  }

  protected override think(): void {
    if (!this.begun) {
      this.anim('idle');
      this.face(this.dirToPlayer());
      if (this.rematch && Math.abs(this.lvl.player.x - this.x) < 150) {
        this.rematch = false;
        this.begin();
      }
      return;
    }
    this.elite = this.phase2; // the second blow right behind the first (Husk's follow-up)
    super.think();
    this.elite = false;
  }

  override takeHit(damage: number, fromX: number, knockback: number, launch: number, guardBreak = false): boolean {
    if (!this.begun || this.ai === 'dead') return false;
    const killed = super.takeHit(damage, fromX, knockback, launch, guardBreak);
    this.lvl.onBoss(this, 'hit');
    if (!killed && !this.phase2 && this.hp <= this.base.hp / 2) {
      this.phase2 = true;
      (this as unknown as { def: EnemyDef }).def = { ...this.base, windupMs: this.base.windupMs * 0.78, recoverMs: this.base.recoverMs * 0.75, chaseSpeed: this.base.chaseSpeed * 1.3 };
      this.arcade.setVelocityX(0);
      this.lvl.feel.burst('sand', this.x, this.y - 20, 12);
      this.lvl.toast?.('He fights in earnest now.');
      sfx('roar');
    }
    return killed;
  }

  override reset(): void {
    this.phase2 = false;
    (this as unknown as { def: EnemyDef }).def = this.base;
    this.begun = false;
    this.rematch = true;
    super.reset();
  }
}

function approach0(v: number, step: number): number {
  return Math.abs(v) <= step ? 0 : v - Math.sign(v) * step;
}

/** World 1's soldiers are recoloured from World 2's roster: sand, dust and rust, never the valley's steel and violet. */
const W1_WASH: Record<string, number> = { pact_raider: 0xffbc78, spear_guard: 0xf2c890, wall_archer: 0xf2cc98, shieldbearer: 0xeab88a, crossbowman: 0xd8c0a0, duel_champion: 0xd89078, trench_champion: 0xd8c0b0 };

export function createEnemy(w: EnemyWorld, scene: Phaser.Scene, id: string, x: number, feetY: number, base: EnemyDef): Enemy {
  const elite = canBeElite(base.kind) && !!w.rollElite?.(id, x);
  const def = applyDifficulty(base, w.worldNum?.() ?? 1, elite);
  const e = make(w, scene, id, x, feetY, def);
  if (elite) {
    e.elite = true;
    e.archetype = eliteArchetype(def.kind);
    e.baseTint = e.archetype === 'veteran' ? 0xb4c6ee : 0xe6d8bc; // the Veteran a steel-blue cast, the Duelist a pale gold one
  } else if (def.kind === 'crossbow') e.baseTint = 0xd4dae6;
  else if ((w.worldNum?.() ?? 1) === 1 && W1_WASH[id] !== undefined) e.baseTint = W1_WASH[id]!;
  e.rigScale = def.scale ?? 1; // drawn at its height-table size (docs/ART_STYLE.md)
  return e;
}

function make(w: EnemyWorld, scene: Phaser.Scene, id: string, x: number, feetY: number, def: EnemyDef): Enemy {
  switch (def.kind) {
    case 'archer':
      return new Archer(w, scene, x, feetY, id, def);
    case 'shield':
      return new Shield(w, scene, x, feetY, id, def);
    case 'champion':
      return new Champion(w, scene, x, feetY, id, def);
    case 'gatekeeper':
      return new Gatekeeper(w, scene, x, feetY, id, def);
    case 'raider':
      return new Raider(w, scene, x, feetY, id, def);
    case 'spear':
      return new SpearGuard(w, scene, x, feetY, id, def);
    case 'wallarcher':
      return new WallArcher(w, scene, x, feetY, id, def);
    case 'crossbow':
      return new Crossbowman(w, scene, x, feetY, id, def);
    case 'turret':
      return new Turret(w, scene, x, feetY, id, def);
    case 'pourer':
      return new OilPourer(w, scene, x, feetY, id, def);
    case 'brute':
      return new Brute(w, scene, x, feetY, id, def);
    case 'hound':
      return new Hound(w, scene, x, feetY, id, def);
    case 'husk':
      // the jackal is a small pack animal: it backs off after a pounce, like the hound
      return id === 'desert_jackal' ? new Hound(w, scene, x, feetY, id, def) : new Husk(w, scene, x, feetY, id, def);
    case 'swarm':
      return new Swarm(w, scene, x, feetY, id, def);
    case 'boss':
      return new Warden(w, scene, x, feetY, id, def);
    case 'duelist':
      return new DuelChampion(w, scene, x, feetY, id, def);
    default:
      return new Husk(w, scene, x, feetY, id, def);
  }
}
