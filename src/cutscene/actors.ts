import Phaser from 'phaser';
import { RakanPreview } from '../hd/preview';
import { DEPTH } from '../core/depth';
import type { Enemy } from '../entities/Enemy';

/**
 * Things a cutscene moves around. The mentor is only ever a LightActor: a warm glow with soft
 * shafts of light, never a figure (docs/GAME_DESIGN.md, Story rules).
 */
export interface Actor {
  readonly id: string;
  x: number;
  y: number;
  /** face right (1) or left (-1) */
  face(dir: 1 | -1): void;
  /** a pose / animation name (see each actor) */
  pose(name: string): void;
  show(v: boolean): void;
  /** the actor starts or stops walking (the Director moves it) */
  walking(on: boolean, dir: 1 | -1): void;
  update(dtMs: number): void;
  destroy(): void;
  /** true when the actor moves itself while `walking` (the hero in a level): the Director only watches */
  readonly selfWalk?: boolean;
}

export interface ActorSpec {
  kind: 'rig' | 'sprite' | 'light';
  x?: number;
  y?: number;
  /** rig: an armor id for the outfit (palette); sprite: the texture key */
  skin?: string;
  texture?: string;
  frame?: number;
  anim?: string;
  /** rig: no weapon in hand */
  noWeapon?: boolean;
  /** rig: a child of the future (hair set a / b / c) */
  kid?: string;
  scale?: number;
  flip?: boolean;
  origin?: [number, number];
  /** light: radius in world px, colour, strength 0..1 */
  radius?: number;
  color?: number;
  intensity?: number;
  depth?: number;
}

/** A Rakan-rig puppet (the hero, or young listeners in other outfits). Poses: idle, run, shout, hurt, pull, carry. */
export class RigActor implements Actor {
  private p: RakanPreview;
  private dirSign: 1 | -1 = 1;

  constructor(scene: Phaser.Scene, readonly id: string, spec: ActorSpec) {
    this.p = new RakanPreview(scene, spec.x ?? 0, spec.y ?? 0, spec.skin ?? 'wanderer', spec.scale ?? 1);
    this.p.container.setDepth(spec.depth ?? DEPTH.player);
    this.p.noWeapon = !!spec.noWeapon;
    this.p.kid = spec.kid ?? '';
    if (spec.flip) this.face(-1);
  }
  get x(): number {
    return this.p.container.x;
  }
  set x(v: number) {
    this.p.container.x = v;
  }
  get y(): number {
    return this.p.container.y;
  }
  set y(v: number) {
    this.p.container.y = v;
  }
  face(dir: 1 | -1): void {
    this.dirSign = dir;
    this.p.container.scaleX = Math.abs(this.p.container.scaleX) * dir;
  }
  pose(name: string): void {
    const c = this.p.container;
    // 'bow': the head and shoulders lower (a lean forward, slowly); any other pose stands upright again
    if (c.scene) c.scene.tweens.add({ targets: c, angle: name === 'bow' ? 14 * this.dirSign : 0, duration: name === 'bow' ? 1800 : 400, ease: 'Sine.inOut' });
    if (name === 'bow') {
      this.p.state = 'idle';
      this.p.ctx = { ...this.p.ctx, carry: 'none' };
      return;
    }
    if (name === 'pull' || name === 'carry') {
      this.p.state = 'idle';
      this.p.ctx = { ...this.p.ctx, carry: name };
    } else {
      this.p.state = name;
      this.p.ctx = { ...this.p.ctx, carry: 'none' };
    }
  }
  show(v: boolean): void {
    this.p.container.setVisible(v);
  }
  walking(on: boolean, dir: 1 | -1): void {
    if (on) this.face(dir);
    this.p.state = on ? 'run' : 'idle';
  }
  update(): void {
    this.p.container.scaleX = Math.abs(this.p.container.scaleX) * this.dirSign;
  }
  destroy(): void {
    this.p.container.destroy();
  }
}

/** A real foe of the level (a champion) that a cutscene walks and poses; the game's AI sleeps meanwhile. */
export class EnemyActor implements Actor {
  readonly selfWalk = false;
  constructor(
    readonly id: string,
    private readonly e: Enemy,
  ) {
    e.scripted = true;
  }
  get x(): number {
    return this.e.x;
  }
  set x(v: number) {
    this.e.arcade.reset(v, this.e.y);
    this.e.arcade.setAllowGravity(false);
  }
  get y(): number {
    return this.e.y;
  }
  set y(v: number) {
    this.e.arcade.reset(this.e.x, v);
    this.e.arcade.setAllowGravity(false);
  }
  face(dir: 1 | -1): void {
    this.e.scriptFace(dir);
  }
  pose(name: string): void {
    this.e.scriptAnim = name === 'run' || name === 'walk' ? 'move' : name;
  }
  show(v: boolean): void {
    this.e.setVisible(v);
  }
  walking(on: boolean, dir: 1 | -1): void {
    if (on) this.e.scriptFace(dir);
    this.e.scriptAnim = on ? 'move' : 'idle';
  }
  update(): void {}
  destroy(): void {}
}

/** A sprite or image (Sefa, the gate, the ram). Pose = an animation key, or `frame:<n>`. */
export class SpriteActor implements Actor {
  readonly s: Phaser.GameObjects.Sprite;
  constructor(scene: Phaser.Scene, readonly id: string, spec: ActorSpec, existing?: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image) {
    this.s = (existing as Phaser.GameObjects.Sprite) ?? scene.add.sprite(spec.x ?? 0, spec.y ?? 0, spec.texture ?? 'sefa', spec.frame ?? (scene.textures.get(spec.texture ?? 'sefa').has('0') ? 0 : '__BASE'));
    if (!existing) {
      const o = spec.origin ?? [0.5, 1];
      this.s.setOrigin(o[0], o[1]).setDepth(spec.depth ?? DEPTH.player).setScale(spec.scale ?? 1).setFlipX(!!spec.flip);
      if (spec.anim) this.s.play(spec.anim);
    }
  }
  get x(): number {
    return this.s.x;
  }
  set x(v: number) {
    this.s.x = v;
  }
  get y(): number {
    return this.s.y;
  }
  set y(v: number) {
    this.s.y = v;
  }
  face(dir: 1 | -1): void {
    this.s.setFlipX(dir < 0);
  }
  pose(name: string): void {
    if (name.startsWith('frame:')) this.s.setFrame(Number(name.slice(6)));
    else if (this.s.anims) this.s.play(name, true);
  }
  show(v: boolean): void {
    this.s.setVisible(v);
  }
  walking(): void {}
  update(): void {}
  destroy(): void {
    this.s.destroy();
  }
}

/**
 * The mentor, as light: a soft warm glow with a few slow shafts falling from above. Never a body.
 * The voice, when there is one, is a caption or a line with no portrait.
 */
export class LightActor implements Actor {
  private glow: Phaser.GameObjects.Image;
  private shafts: Phaser.GameObjects.Graphics;
  private t = Math.random() * 6;
  private k = 1;
  private cur = 0;
  private px = 0;
  private py = 0;
  constructor(scene: Phaser.Scene, readonly id: string, private readonly spec: ActorSpec) {
    this.px = spec.x ?? 0;
    this.py = spec.y ?? 0;
    this.glow = scene.add.image(this.px, this.py, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(spec.color ?? 0xffe9a8).setDepth(spec.depth ?? DEPTH.glow);
    this.shafts = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth((spec.depth ?? DEPTH.glow) - 1);
    this.redraw();
  }
  get x(): number {
    return this.px;
  }
  set x(v: number) {
    this.px = v;
  }
  get y(): number {
    return this.py;
  }
  set y(v: number) {
    this.py = v;
  }
  face(): void {}
  /** 'on' / 'off' fade the light in or out; a number string sets its strength */
  pose(name: string): void {
    this.k = name === 'off' ? 0 : name === 'on' ? 1 : Number(name) || 1;
  }
  show(v: boolean): void {
    this.glow.setVisible(v);
    this.shafts.setVisible(v);
  }
  walking(): void {}
  private redraw(): void {
    const r = this.spec.radius ?? 70;
    const a = (this.spec.intensity ?? 0.8) * this.cur * (0.85 + 0.15 * Math.sin(this.t * 1.7));
    this.glow.setPosition(this.px, this.py).setScale((r * 2) / 64 * (0.95 + 0.05 * Math.sin(this.t * 2.1))).setAlpha(a);
    const g = this.shafts;
    g.clear();
    const col = this.spec.color ?? 0xffe9a8;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(this.t * 0.7 + i) * 6;
      const x0 = this.px + i * (r * 0.18) + sway;
      const w = r * (0.07 + 0.03 * Math.abs(i % 2));
      g.fillStyle(col, 0.1 * a).fillPoints(
        [new Phaser.Math.Vector2(x0 - w * 0.4, this.py - r * 1.6), new Phaser.Math.Vector2(x0 + w * 0.4, this.py - r * 1.6), new Phaser.Math.Vector2(x0 + w * 2 + i * 6, this.py + r * 1.4), new Phaser.Math.Vector2(x0 - w * 2 + i * 6, this.py + r * 1.4)],
        true,
      );
    }
  }
  update(dtMs: number): void {
    this.t += dtMs / 1000;
    this.cur += (this.k - this.cur) * Math.min(1, dtMs / 900); // the light swells and fades slowly
    this.redraw();
  }
  destroy(): void {
    this.glow.destroy();
    this.shafts.destroy();
  }
}
