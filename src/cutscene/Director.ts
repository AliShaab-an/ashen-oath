import { sfx, type SfxName } from '../core/Sfx';
import type { Actor, ActorSpec } from './actors';
import type { CutsceneUI } from './CutsceneUI';

/**
 * Plays a cutscene script (src/data/cutscenes.json). Steps run on a clock of real milliseconds; a
 * step with `wait` (dialogue lines, walks) holds the clock until it is done. Skipping jumps to the
 * end but still runs the steps marked `essential` (the ones that change the game, like tearing the
 * gate off), so a skipped cutscene leaves the world exactly as a watched one would.
 *
 * The host (CutsceneScene for the stand-alone stage, GameScene for a cutscene inside a level)
 * supplies the camera, the slow motion, and the actors; the Director only sequences.
 */
export interface Step {
  /** start time in ms */
  at: number;
  do: string;
  essential?: boolean;
  wait?: boolean;
  [k: string]: unknown;
}

export interface CutsceneDef {
  id: string;
  title: string;
  /** shown in the Chronicles list */
  blurb: string;
  /** a stage preset for stand-alone playback (Prologue, Chronicles replays of level scenes) */
  stage?: { preset: string; actors?: Record<string, ActorSpec> };
  steps: Step[];
}

export interface Cam {
  x: number;
  y: number;
  zoom: number;
}

export interface CutsceneHost {
  ui: CutsceneUI;
  /** a point of the world (an actor position plus an offset) */
  actor(id: string): Actor | undefined;
  spawn(id: string, spec: ActorSpec): Actor;
  /** the camera while a cutscene runs: null gives it back */
  setCam(c: Cam | null): void;
  currentCam(): Cam;
  setSlow(f: number): void;
  burst(kind: 'dust' | 'embers' | 'sand', x: number, y: number, n: number): void;
  shake(amount: number, ms: number): void;
  flash(ms: number, r: number, g: number, b: number): void;
  /** game hooks: 'gateTear' and the like (essential steps) */
  call(name: string, step: Step): void;
}

const num = (v: unknown, d = 0): number => (typeof v === 'number' ? v : d);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);

const EASE: Record<string, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inout: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

interface Tween {
  t: number;
  ms: number;
  ease: (t: number) => number;
  step: (k: number) => void;
  done?: () => void;
}

export class Director {
  private clock = 0;
  private idx = 0;
  private blocked = 0;
  private tweens: Tween[] = [];
  private spawned: Actor[] = [];
  private cam: Cam | null = null;
  private slowFrom = 1;
  private slow = 1;
  private finished = false;
  private readonly steps: Step[];
  private walks = new Map<string, { x: number; speed: number; dir: 1 | -1; resolve: () => void; age: number; max: number }>();

  constructor(
    private readonly host: CutsceneHost,
    readonly def: CutsceneDef,
    private readonly onDone: (skipped: boolean) => void,
  ) {
    this.steps = [...def.steps].sort((a, b) => a.at - b.at);
    host.ui.setSkipHandler(() => this.skip());
  }

  get running(): boolean {
    return !this.finished;
  }

  /** Call every frame with REAL milliseconds. */
  update(realMs: number): void {
    if (this.finished) return;
    for (const a of this.spawned) a.update(realMs);
    this.host.actor('rakan')?.update(realMs);
    this.updateWalks(realMs);
    this.tweens = this.tweens.filter((t) => {
      t.t += realMs;
      const k = Math.min(1, t.t / Math.max(1, t.ms));
      t.step(t.ease(k));
      if (k >= 1) {
        t.done?.();
        return false;
      }
      return true;
    });
    if (this.cam) this.host.setCam(this.cam);
    if (this.blocked === 0) {
      this.clock += realMs;
      while (this.idx < this.steps.length && this.blocked === 0 && this.steps[this.idx]!.at <= this.clock) this.run(this.steps[this.idx++]!, false);
      if (this.idx >= this.steps.length && this.tweens.length === 0 && this.walks.size === 0 && this.blocked === 0) this.end(false);
    }
  }

  skip(): void {
    if (this.finished) return;
    // the steps that change the game still happen
    while (this.idx < this.steps.length) {
      const s = this.steps[this.idx++]!;
      if (s.essential) this.run(s, true);
    }
    this.end(true);
  }

  private end(skipped: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.host.ui.setSkipHandler(null);
    this.host.ui.clear();
    this.host.setSlow(1);
    this.host.setCam(null);
    for (const a of this.spawned) a.destroy();
    this.spawned = [];
    this.walks.clear();
    this.onDone(skipped);
  }

  // ------------------------------------------------------------------ steps

  private point(s: Step): { x: number; y: number } {
    const ref = str(s.ref);
    const a = ref ? this.host.actor(ref) : undefined;
    return { x: (a ? a.x : num(s.x)) + num(s.dx), y: (a ? a.y : num(s.y)) + num(s.dy) };
  }

  private tween(ms: number, ease: string, step: (k: number) => void, done?: () => void): void {
    this.tweens.push({ t: 0, ms: Math.max(1, ms), ease: EASE[ease] ?? EASE.inout!, step, done });
  }

  private run(s: Step, skipping: boolean): void {
    const h = this.host;
    const ui = h.ui;
    const actor = (): Actor | undefined => h.actor(str(s.actor));
    switch (s.do) {
      case 'bars':
        ui.bars(!!s.on, skipping ? 1 : num(s.ms, 500));
        break;
      case 'fade':
        ui.fade(str(s.to) === 'black' ? 'black' : 'clear', skipping ? 1 : num(s.ms, 600), num(s.color, 0));
        break;
      case 'caption':
        ui.say(str(s.text), num(s.ms, 3000));
        break;
      case 'line': {
        if (skipping) break;
        this.blocked++;
        void ui.line(str(s.who, 'sefa'), str(s.text)).then(() => {
          this.blocked--;
          if (s.last) ui.hideLine();
        });
        break;
      }
      case 'hideLine':
        ui.hideLine();
        break;
      case 'cam': {
        if (skipping) break;
        const cur = this.cam ?? h.currentCam();
        const to = s.ref || s.x !== undefined ? this.point(s) : { x: cur.x, y: cur.y };
        const from = { ...cur };
        const zoom = num(s.zoom, cur.zoom);
        this.cam = { ...cur };
        this.tween(num(s.ms, 800), str(s.ease, 'inout'), (k) => {
          this.cam = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, zoom: from.zoom + (zoom - from.zoom) * k };
        });
        break;
      }
      case 'camRelease':
        this.cam = null;
        h.setCam(null);
        break;
      case 'spawn': {
        if (h.actor(str(s.id))) break;
        const p = this.point(s);
        const spec = { ...(s.spec as ActorSpec), x: p.x, y: p.y };
        this.spawned.push(h.spawn(str(s.id), spec));
        break;
      }
      case 'destroy': {
        const a = actor();
        if (!a) break;
        a.destroy();
        this.spawned = this.spawned.filter((x) => x !== a);
        break;
      }
      case 'show':
        actor()?.show(!!s.on);
        break;
      case 'face':
        actor()?.face(num(s.dir, 1) < 0 ? -1 : 1);
        break;
      case 'pose':
        actor()?.pose(str(s.name));
        break;
      case 'place': {
        const a = actor();
        if (a) {
          const p = this.point(s);
          a.x = p.x;
          a.y = p.y;
        }
        break;
      }
      case 'move': {
        // a straight move over `ms` (the ram rushing the gate); no walking pose
        const a = actor();
        if (!a) break;
        const p = this.point(s);
        const from = { x: a.x, y: a.y };
        if (skipping) {
          a.x = p.x;
          a.y = p.y;
          break;
        }
        this.tween(num(s.ms, 800), str(s.ease, 'inout'), (k) => {
          a.x = from.x + (p.x - from.x) * k;
          a.y = from.y + (p.y - from.y) * k;
        });
        break;
      }
      case 'walk': {
        const a = actor();
        if (!a) break;
        const p = this.point(s);
        if (skipping) {
          a.x = p.x;
          break;
        }
        const dir: 1 | -1 = p.x >= a.x ? 1 : -1;
        a.walking(true, dir);
        const id = str(s.actor);
        if (s.wait) this.blocked++;
        this.walks.set(id, {
          x: p.x,
          speed: num(s.speed, 70),
          dir,
          age: 0,
          max: (Math.abs(p.x - a.x) / num(s.speed, 70)) * 1000 * 1.8 + 1200, // a walk that is blocked gives up
          resolve: () => {
            if (s.wait) this.blocked--;
          },
        });
        break;
      }
      case 'slow': {
        if (skipping) break;
        this.slowFrom = this.slow;
        const to = num(s.factor, 1);
        this.tween(num(s.ms, 300), 'out', (k) => {
          this.slow = this.slowFrom + (to - this.slowFrom) * k;
          h.setSlow(this.slow);
        });
        break;
      }
      case 'shake':
        if (!skipping) h.shake(num(s.amount, 2), num(s.ms, 300));
        break;
      case 'flash':
        if (!skipping) h.flash(num(s.ms, 200), num(s.r, 255), num(s.g, 250), num(s.b, 235));
        break;
      case 'sound':
        if (!skipping) sfx(str(s.name) as SfxName);
        break;
      case 'burst': {
        if (skipping) break;
        const p = this.point(s);
        h.burst(str(s.kind, 'dust') as 'dust' | 'embers' | 'sand', p.x, p.y, num(s.n, 8));
        break;
      }
      case 'call':
        h.call(str(s.name), s);
        break;
      case 'end':
        this.end(false);
        break;
      default:
        break;
    }
  }

  private updateWalks(realMs: number): void {
    for (const [id, w] of this.walks) {
      const a = this.host.actor(id);
      if (!a) {
        this.walks.delete(id);
        w.resolve();
        continue;
      }
      w.age += realMs;
      const step = (w.speed * realMs) / 1000;
      const d = w.x - a.x;
      // an actor that walks itself (the hero in a level) is only watched for arriving
      const arrived = w.age > w.max || (a.selfWalk ? Math.abs(d) <= 3 || Math.sign(d) !== w.dir : Math.abs(d) <= step);
      if (arrived) {
        if (!a.selfWalk) a.x = w.x;
        a.walking(false, w.dir);
        this.walks.delete(id);
        w.resolve();
      } else if (!a.selfWalk) a.x += Math.sign(d) * step;
    }
  }
}
