import Phaser from 'phaser';
import { services } from '../ads/services';
import { GAME_H, GAME_W, RENDER } from '../core/depth';
import { save } from '../core/Save';
import { playMusic, sfx } from '../core/Sfx';
import { LightActor, RigActor, SpriteActor, type Actor, type ActorSpec } from '../cutscene/actors';
import type { CutsceneUI } from '../cutscene/CutsceneUI';
import { Director, type Cam, type CutsceneDef, type CutsceneHost, type Step } from '../cutscene/Director';
import { STAGES, type Stage } from '../cutscene/stages';
import { Feel } from '../core/Feel';
import { CUTSCENES } from '../cutscene/data';

/**
 * A cutscene on its own stage (the Prologue, and every Chronicles replay). A level's own cutscenes
 * (the Great Gate) run inside GameScene through the same Director. Skippable; saved as seen.
 */
export class CutsceneScene extends Phaser.Scene implements CutsceneHost {
  ui!: CutsceneUI;
  private def!: CutsceneDef;
  private next?: { scene: string; data?: object };
  private director?: Director;
  private actors = new Map<string, Actor>();
  private stage!: Stage;
  private feel!: Feel;
  private cam: Cam = { x: GAME_W / 2, y: GAME_H / 2, zoom: 1 };
  private started = false;

  constructor() {
    super('Cutscene');
  }

  init(data: { id: string; next?: { scene: string; data?: object } }): void {
    this.def = CUTSCENES[data.id]!;
    this.next = data.next;
    this.started = false;
    this.actors = new Map();
  }

  create(): void {
    services.ads.gameplayStop();
    playMusic('oasis');
    this.feel = new Feel(Object.assign(this, { freeze: (_ms: number): void => {} }));
    this.cam = { x: GAME_W / 2, y: GAME_H / 2, zoom: 1 };
    this.setCam(this.cam);
    const build = STAGES[this.def.stage?.preset ?? 'camp']!;
    this.stage = build(this);
    for (const [id, a] of Object.entries(this.stage.props)) this.actors.set(id, a);
    // the stage's actors, placed relative to a prop and standing on the ground
    for (const [id, raw] of Object.entries(this.def.stage?.actors ?? {})) {
      const r = raw as ActorSpec & { ref?: string; dx?: number; dy?: number };
      const ref = r.ref ? this.actors.get(r.ref) : undefined;
      const spec = { ...r, x: (ref ? ref.x : (r.x ?? 0)) + (r.dx ?? 0), y: r.kind === 'light' ? (ref ? ref.y : 0) + (r.dy ?? 0) : this.stage.floorY + (r.dy ?? 0) };
      this.actors.set(id, this.spawn(id, spec));
    }
    this.scene.launch('CutsceneUI');
    this.ui = this.scene.get('CutsceneUI') as CutsceneUI;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop('CutsceneUI'));
  }

  override update(_t: number, delta: number): void {
    if (!this.started) {
      if (!this.ui.ready) return;
      this.started = true;
      this.director = new Director(this, this.def, (skipped) => this.finish(skipped));
    }
    this.director?.update(delta);
    for (const a of this.actors.values()) a.update(delta);
  }

  private finish(_skipped: boolean): void {
    if (!save.data.cutscenes.includes(this.def.id)) {
      save.data.cutscenes.push(this.def.id);
      save.save();
    }
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const n = this.next ?? { scene: 'Menu' };
      this.scene.start(n.scene, n.data);
    });
  }

  // ------------------------------------------------------------------ host

  actor(id: string): Actor | undefined {
    return this.actors.get(id);
  }

  spawn(id: string, spec: ActorSpec): Actor {
    const a: Actor =
      spec.kind === 'rig' ? new RigActor(this, id, spec) : spec.kind === 'light' ? new LightActor(this, id, spec) : new SpriteActor(this, id, spec);
    this.actors.set(id, a);
    return a;
  }

  setCam(c: Cam | null): void {
    if (!c) return;
    this.cam = c;
    const cam = this.cameras.main;
    cam.setZoom(RENDER.scale * c.zoom);
    cam.scrollX = c.x - GAME_W / (2 * c.zoom);
    cam.scrollY = c.y - GAME_H / (2 * c.zoom);
  }

  currentCam(): Cam {
    return { ...this.cam };
  }

  setSlow(f: number): void {
    this.tweens.timeScale = f;
    this.anims.globalTimeScale = f;
  }

  burst(kind: 'dust' | 'embers' | 'sand', x: number, y: number, n: number): void {
    this.feel.burst(kind, x, y, n);
  }

  shake(amount: number, ms: number): void {
    this.cameras.main.shake(ms, amount / 1000);
  }

  flash(ms: number, r: number, g: number, b: number): void {
    this.cameras.main.flash(ms, r, g, b);
  }

  call(name: string, _step: Step): void {
    if (name === 'gateTear') {
      // on the stage the gate comes off its hinges and rides on Rakan's arms
      const gate = this.actors.get('gate') as SpriteActor | undefined;
      const rakan = this.actors.get('rakan');
      if (gate && rakan) {
        gate.s.setOrigin(0.5, 0.5).setScale(0.55);
        gate.x = rakan.x + 13;
        gate.y = rakan.y - 22;
        sfx('wallBreak');
      }
    }
  }
}
