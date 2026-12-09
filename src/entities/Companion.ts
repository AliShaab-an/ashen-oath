import Phaser from 'phaser';
import { DEPTH } from '../core/depth';
import { sfx } from '../core/Sfx';
import type { CompanionDef } from '../data/catalog';
import type { Enemy } from './Enemy';
import type { Player } from './Player';

export interface CompanionWorld {
  now: number;
  player: Player;
  liveEnemies(): Enemy[];
  /** A companion's hit on an enemy (goes through the parry bonus, fills ash a little). */
  companionHit(e: Enemy, damage: number, fromX: number): void;
  burst(kind: 'dust' | 'embers' | 'sand', x: number, y: number, n: number): void;
}

/**
 * Companions follow Rakan and help:
 *  - Desert Falcon circles above and dives at the nearest foe;
 *  - Saluki Hound runs along the ground behind him and leaps at the nearest foe;
 *  - Desert Fox trots behind him and gathers gold from further away (GameScene reads magnetRadius).
 */
export class Companion extends Phaser.GameObjects.Sprite {
  private nextAct = 0;
  private dive: { target: Enemy; back: boolean } | null = null;
  private vx = 0;
  private vy = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly cw: CompanionWorld,
    readonly def: CompanionDef,
    readonly level: number,
  ) {
    const p = cw.player;
    super(scene, p.x, p.y - 30, 'companions', Companion.baseFrame(def.id));
    scene.add.existing(this);
    // behind the foes and behind Rakan, never over them; sized by the height table (docs/ART_STYLE.md):
    // Saluki ~60% of Rakan, Fox ~45%, Falcon wingspan ~60% (the frames are 12 x 10 world px)
    this.setDepth(DEPTH.enemies - 1);
    this.setScale(def.id === 'saluki' ? 2.7 : def.id === 'fox' ? 1.95 : 2.1);
    this.nextAct = cw.now + 1200;
  }

  private static baseFrame(id: string): number {
    return id === 'falcon' ? 0 : id === 'saluki' ? 2 : 6;
  }

  /** The hound and the fox walk on the floor; only the falcon flies. */
  private static onGround(id: string): boolean {
    return id !== 'falcon';
  }

  get cooldown(): number {
    return Math.max(500, (this.def.cooldownMs ?? 2000) + (this.def.perLevelMs ?? 0) * (this.level - 1));
  }
  get damage(): number {
    return (this.def.damage ?? 1) + (this.def.perLevel ?? 0) * (this.level - 1);
  }
  /** Desert Fox: gold within this distance flies to Rakan. */
  get magnetRadius(): number {
    return this.def.id === 'fox' ? (this.def.radius ?? 90) + (this.def.perLevelRadius ?? 0) * (this.level - 1) : 0;
  }
  /** Desert Fox: chance that a slain foe drops extra gold. */
  get findChance(): number {
    return this.def.id === 'fox' ? (this.def.findChance ?? 0) + (this.def.perLevelChance ?? 0) * (this.level - 1) : 0;
  }

  /** Snap next to Rakan (respawn / level start). */
  home(): void {
    const p = this.cw.player;
    this.dive = null;
    this.setPosition(p.x - p.facing * 14, Companion.onGround(this.def.id) ? p.arcade.bottom : p.y - 32);
  }

  tick(dt: number): void {
    const now = this.cw.now;
    const p = this.cw.player;
    const base = Companion.baseFrame(this.def.id);
    this.setFrame(base + (Math.floor(now / (Companion.onGround(this.def.id) ? 120 : 160)) % 2));
    this.setVisible(!p.dead);
    this.fadeNear(p);
    if (Companion.onGround(this.def.id)) {
      this.setOrigin(0.5, 1);
      if (this.dive) {
        this.updateDive(dt);
        return;
      }
      // trot along the floor behind Rakan
      const tx = p.x - p.facing * 18;
      this.x += Phaser.Math.Clamp(tx - this.x, -190 * dt, 190 * dt);
      this.y += (p.arcade.bottom - this.y) * Math.min(1, dt * 12);
      this.setFlipX(Math.abs(tx - this.x) < 2 ? p.facing < 0 : tx < this.x);
      if (this.def.id === 'saluki' && now >= this.nextAct && !p.dead) {
        const target = this.nearest(this.def.range ?? 130);
        if (target) {
          this.nextAct = now + this.cooldown;
          this.dive = { target, back: false };
          sfx('screech');
        }
      }
      return;
    }
    if (this.dive) {
      this.updateDive(dt);
      return;
    }
    // hover near the shoulder with a gentle bob
    const tx = p.x - p.facing * (this.def.id === 'falcon' ? 18 : 12);
    const ty = p.y - (this.def.id === 'falcon' ? 40 : 32) + Math.sin(now / 280) * 3;
    this.vx += ((tx - this.x) * 9 - this.vx * 4) * dt;
    this.vy += ((ty - this.y) * 9 - this.vy * 4) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.setFlipX(p.facing < 0);
    if (now < this.nextAct || p.dead) return;
    const target = this.nearest(this.def.id === 'falcon' ? 150 : (this.def.range ?? 140));
    if (!target) return;
    this.nextAct = now + this.cooldown;
    this.dive = { target, back: false };
    sfx('screech');
  }

  /** Slightly see-through while it overlaps Rakan or a foe, so it never hides the fight. */
  private fadeNear(p: CompanionWorld['player']): void {
    let near = Math.abs(p.x - this.x) < 20 && Math.abs(p.arcade.center.y - this.y) < 26;
    if (!near) for (const e of this.cw.liveEnemies()) if (Math.abs(e.x - this.x) < 20 && Math.abs(e.arcade.center.y - this.y) < 26) near = true;
    this.setAlpha(Phaser.Math.Linear(this.alpha, near ? 0.45 : 1, 0.25));
  }

  private nearest(range: number): Enemy | undefined {
    let best: Enemy | undefined;
    let bd = range;
    for (const e of this.cw.liveEnemies()) {
      const d = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y - 12);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private updateDive(dt: number): void {
    const d = this.dive!;
    const p = this.cw.player;
    const goal = d.back || !d.target.alive ? { x: p.x, y: p.y - 40 } : { x: d.target.arcade.center.x, y: d.target.arcade.center.y };
    const ang = Math.atan2(goal.y - this.y, goal.x - this.x);
    const speed = d.back ? 220 : 340;
    this.x += Math.cos(ang) * speed * dt;
    this.y += Math.sin(ang) * speed * dt;
    this.setFlipX(Math.cos(ang) < 0);
    const dist = Phaser.Math.Distance.Between(this.x, this.y, goal.x, goal.y);
    if (!d.back && d.target.alive && dist < 10) {
      this.cw.companionHit(d.target, this.damage, this.x);
      this.cw.burst(this.def.id === 'falcon' ? 'sand' : 'dust', this.x, this.y, 6);
      d.back = true;
    } else if (!d.back && !d.target.alive) d.back = true;
    else if (d.back && dist < 12) this.dive = null;
  }
}
