import Phaser from 'phaser';

/**
 * HD style test: a small cutout rig. A character is a flat list of bones (parents first); each bone
 * may carry one image (an SVG part rasterised at 4x, pivot at the joint). Poses are local angles in
 * degrees per bone (0 = the part as drawn, + = clockwise) plus hip offsets; the rig eases toward the
 * target pose every frame and lays the images out with plain forward kinematics.
 *
 * The rig never drives gameplay: a Puppet reads the game sprite it shadows (texture key = animation,
 * frame index = phase, flip, alpha, tint) and copies it, so physics and hitboxes stay the sprite's.
 */
export interface PartInfo {
  w: number;
  h: number;
  ox: number;
  oy: number;
}

export interface BoneDef {
  name: string;
  parent?: string;
  x: number;
  y: number;
  tex?: string;
  /** cool darkening for limbs on the far side */
  back?: boolean;
  add?: boolean;
}

export type Pose = Record<string, number>;
export interface Fx {
  heads?: Record<string, string>;
  show?: Record<string, boolean>;
  alpha?: Record<string, number>;
  scale?: Record<string, [number, number]>;
  /** base tint per bone (a weapon version's colour); hit flashes still override it */
  tints?: Record<string, number>;
}

/** Game state a rig may read besides the sprite's animation (Rakan: weapon, mode, gate carry). */
export type RigCtx = Record<string, string | number | undefined>;

export interface PoseOut {
  pose: Pose;
  fx?: Fx;
  snap?: number;
}

export interface RigSpec {
  bones: BoneDef[];
  order: string[];
  scale: number;
  /** a pose for the sprite's animation: state, phase 0..1, clock in seconds */
  pose(state: string, t: number, clock: number, frames: number, ctx: RigCtx): PoseOut;
}

const BACK_TINT = 0xa8a4bc;

interface Bone {
  def: BoneDef;
  p: number;
  img?: Phaser.GameObjects.Image;
  a: number;
  wx: number;
  wy: number;
  wa: number;
  tint: number;
}

export class Rig {
  readonly c: Phaser.GameObjects.Container;
  private bones: Bone[] = [];
  private byName = new Map<string, Bone>();
  private cur: Pose = {};
  private textures: Phaser.Textures.TextureManager;
  /** armor id: parts with a recoloured twin (`hd_<part>@<skin>`) use it */
  private skin = '';
  private keyCache = new Map<string, string>();
  private cacheAge = 0;

  constructor(
    scene: Phaser.Scene,
    readonly spec: RigSpec,
    parts: Record<string, PartInfo>,
  ) {
    this.c = scene.add.container(0, 0);
    this.textures = scene.textures;
    for (const def of spec.bones) {
      const b: Bone = {
        def,
        p: def.parent ? this.bones.indexOf(this.byName.get(def.parent)!) : -1,
        a: 0,
        wx: 0,
        wy: 0,
        wa: 0,
        tint: def.back ? BACK_TINT : 0xffffff,
      };
      if (def.tex) {
        const pi = parts[def.tex]!;
        b.img = scene.add.image(0, 0, this.key(def.tex)).setOrigin(pi.ox, pi.oy);
        if (def.back) b.img.setTint(BACK_TINT);
        if (def.add) b.img.setBlendMode(Phaser.BlendModes.ADD);
      }
      this.bones.push(b);
      this.byName.set(def.name, b);
    }
    for (const n of spec.order) {
      const img = this.byName.get(n)?.img;
      if (img) this.c.add(img);
    }
    this.parts = parts;
  }

  private parts: Record<string, PartInfo>;

  /** Texture key of a part for the current skin. */
  private key(part: string): string {
    let k = this.keyCache.get(part);
    if (k === undefined) {
      const sk = `hd_${part}@${this.skin}`;
      k = this.skin && this.textures.exists(sk) ? sk : `hd_${part}`;
      this.keyCache.set(part, k);
    }
    return k;
  }

  /** Switch armor skin ('' = the base colours). */
  setSkin(skin: string): void {
    // re-resolve now and then too: an armor's parts may finish loading after the rig is made
    if (skin === this.skin && ++this.cacheAge < 60) return;
    this.cacheAge = 0;
    this.skin = skin;
    this.keyCache.clear();
  }

  /** Ease toward a pose (k = 1 snaps), apply fx, lay the parts out. */
  apply(target: Pose, k: number, fx?: Fx): void {
    for (const key of new Set([...Object.keys(this.cur), ...Object.keys(target)])) {
      const to = target[key] ?? 0;
      const from = this.cur[key] ?? to;
      this.cur[key] = from + (to - from) * k;
    }
    for (const b of this.bones) {
      if (!b.img) continue;
      const part = fx?.heads?.[b.def.name] ?? b.def.tex!;
      const key = this.key(part);
      if (b.img.texture.key !== key) {
        const pi = this.parts[part]!;
        b.img.setTexture(key).setOrigin(pi.ox, pi.oy);
      }
      b.tint = fx?.tints?.[b.def.name] ?? (b.def.back ? BACK_TINT : 0xffffff);
      b.img.setVisible(fx?.show?.[b.def.name] ?? true);
      if (fx?.alpha?.[b.def.name] !== undefined) b.img.setAlpha(fx.alpha[b.def.name]!);
      const s = fx?.scale?.[b.def.name];
      b.img.setScale(s ? s[0] : 1, s ? s[1] : 1);
    }
    const D = Math.PI / 180;
    for (const b of this.bones) {
      const local = (this.cur[b.def.name] ?? 0) + (b.def.name === 'hip' ? (this.cur.hipR ?? 0) : 0);
      let ox = b.def.x;
      const oy = b.def.y + (b.def.name === 'hip' ? (this.cur.hipY ?? 0) : 0);
      if (b.def.name === 'hip') ox += this.cur.hipX ?? 0;
      if (b.p < 0) {
        b.wx = ox;
        b.wy = oy;
        b.wa = local * D;
      } else {
        const p = this.bones[b.p]!;
        const cs = Math.cos(p.wa);
        const sn = Math.sin(p.wa);
        b.wx = p.wx + ox * cs - oy * sn;
        b.wy = p.wy + ox * sn + oy * cs;
        b.wa = p.wa + local * D;
      }
      b.img?.setPosition(b.wx, b.wy).setRotation(b.wa);
    }
  }

  /** The images of the bones whose name or part matches (death debris copies them). */
  partsMatching(re: RegExp): { name: string; img: Phaser.GameObjects.Image }[] {
    return this.bones.filter((b) => b.img && b.img.visible && re.test(`${b.def.name} ${b.def.tex ?? ''}`)).map((b) => ({ name: b.def.name, img: b.img! }));
  }

  /** Mirror the game sprite's tint (hit flashes are fills, a corpse is a multiply tint). */
  tint(fill: boolean, color: number | null): void {
    for (const b of this.bones) {
      if (!b.img || b.def.add) continue;
      if (fill && color !== null) b.img.setTintFill(color);
      else if (color !== null) b.img.setTint(mul(b.tint, color));
      else b.img.setTint(b.tint);
    }
  }

  destroy(): void {
    this.c.destroy(true);
  }
}

function mul(a: number, b: number): number {
  const ch = (s: number): number => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255) << s;
  return ch(16) | ch(8) | ch(0);
}

/** Linear mix of two poses. */
export function mix(a: Pose, b: Pose, f: number): Pose {
  const out: Pose = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    out[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * f;
  return out;
}

/** Pose along keyframes [[t, pose], ...] (t ascending), smoothstepped between keys. */
export function keys(t: number, list: [number, Pose][]): Pose {
  if (t <= list[0]![0]) return list[0]![1];
  for (let i = 1; i < list.length; i++) {
    const [t1, p1] = list[i]!;
    const [t0, p0] = list[i - 1]!;
    if (t <= t1) {
      const f = (t - t0) / Math.max(1e-6, t1 - t0);
      return mix(p0, p1, f * f * (3 - 2 * f));
    }
  }
  return list[list.length - 1]![1];
}

/** The sprite a Puppet shadows (Player / Enemy are Arcade sprites). */
export type Shadowed = Phaser.Physics.Arcade.Sprite;

/**
 * Binds a rig to a game sprite. The sprite stays in the game (physics, logic, hitboxes) but is not
 * drawn; the rig copies its position, facing, depth, alpha, tint and reads its animation.
 */
export class Puppet {
  readonly rig: Rig;
  private clock = Math.random() * 10;
  private lastState = '';
  /** `<prefix><variant>_<state>`: a boss's phases are variants (champion, champion2, champion3) */
  private readonly keyRe: RegExp;

  constructor(
    scene: Phaser.Scene,
    readonly sprite: Shadowed,
    spec: RigSpec,
    parts: Record<string, PartInfo>,
    prefix: string,
    /** extra game state for the pose (see RigCtx) */
    private readonly ctx: () => RigCtx = () => ({}),
  ) {
    this.keyRe = new RegExp(`^${prefix}([0-9]*)_(.+)$`);
    this.rig = new Rig(scene, spec, parts);
    (sprite as unknown as { willRender: () => boolean }).willRender = () => false;
  }

  /** bones that are hidden (their image flew off as debris) */
  readonly hidden = new Set<string>();

  get gone(): boolean {
    return !this.sprite.scene || !this.sprite.active;
  }

  update(dt: number): void {
    const s = this.sprite;
    this.clock += dt;
    const [key = '', skin = ''] = s.texture.key.split('@');
    this.rig.setSkin(skin);
    const m = this.keyRe.exec(key);
    const state = m ? m[2]! : 'idle';
    const variant = m ? m[1]! : '';
    const frames = Math.max(1, s.texture.frameTotal - 1);
    const idx = Number(s.frame.name) || 0;
    const t = frames > 1 ? idx / (frames - 1) : 1;
    const { pose, fx, snap } = this.rig.spec.pose(state, t, this.clock, frames, {
      ...this.ctx(),
      variant,
    });
    const k = state !== this.lastState && snap ? snap : 1 - Math.exp(-dt * 26);
    this.lastState = state;
    const shown = this.hidden.size ? { ...fx, show: { ...fx?.show, ...Object.fromEntries([...this.hidden].map((n) => [n, false])) } } : fx;
    this.rig.apply(pose, k, shown);
    const c = this.rig.c;
    const sc = this.rig.spec.scale * ((s as unknown as { rigScale?: number }).rigScale ?? 1);
    c.setPosition(s.x, s.y)
      .setScale(s.flipX ? -sc : sc, sc)
      .setDepth(s.depth)
      .setAlpha(s.alpha)
      .setAngle(s.angle)
      .setVisible(s.visible);
    this.rig.tint(s.tintFill, s.isTinted ? s.tintTopLeft : ((s as unknown as { baseTint?: number | null }).baseTint ?? null));
  }

  /** Stop shadowing: the sprite draws itself again. */
  release(): void {
    delete (this.sprite as unknown as { willRender?: unknown }).willRender;
    this.rig.destroy();
  }
}
