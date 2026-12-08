import type Phaser from 'phaser';
import type { Actor, ActorSpec } from './actors';
import { LightActor, RigActor, SpriteActor } from './actors';
import type { CutsceneUI } from './CutsceneUI';
import type { Cam, CutsceneHost, Step } from './Director';

/** What a cutscene inside a level needs from GameScene (kept narrow: GameScene's internals stay private). */
export interface LevelBridge {
  scene: Phaser.Scene;
  /** the live objects a script may name: 'rakan', 'gate', ... */
  named(id: string): Actor | undefined;
  setCam(c: Cam | null): void;
  currentCam(): Cam;
  setSlow(f: number): void;
  burst(kind: 'dust' | 'embers' | 'sand', x: number, y: number, n: number): void;
  shake(amount: number, ms: number): void;
  flash(ms: number, r: number, g: number, b: number): void;
  call(name: string, step: Step): void;
}

/** The Director's host inside a level: it drives the real hero and props through the bridge. */
export class LevelHost implements CutsceneHost {
  private extra = new Map<string, Actor>();
  constructor(
    private readonly b: LevelBridge,
    readonly ui: CutsceneUI,
  ) {}

  actor(id: string): Actor | undefined {
    return this.extra.get(id) ?? this.b.named(id);
  }
  spawn(id: string, spec: ActorSpec): Actor {
    const s = this.b.scene;
    const a: Actor = spec.kind === 'rig' ? new RigActor(s, id, spec) : spec.kind === 'light' ? new LightActor(s, id, spec) : new SpriteActor(s, id, spec);
    this.extra.set(id, a);
    return a;
  }
  setCam(c: Cam | null): void {
    this.b.setCam(c);
  }
  currentCam(): Cam {
    return this.b.currentCam();
  }
  setSlow(f: number): void {
    this.b.setSlow(f);
  }
  burst(kind: 'dust' | 'embers' | 'sand', x: number, y: number, n: number): void {
    this.b.burst(kind, x, y, n);
  }
  shake(amount: number, ms: number): void {
    this.b.shake(amount, ms);
  }
  flash(ms: number, r: number, g: number, b: number): void {
    this.b.flash(ms, r, g, b);
  }
  call(name: string, step: Step): void {
    this.b.call(name, step);
  }
}
