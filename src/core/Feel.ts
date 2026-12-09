import Phaser from 'phaser';
import { T } from '../config/tuning';
import { FX } from '../data/assets';
import { DEPTH } from './depth';

export interface Freezable {
  freeze(ms: number): void;
}

type Burst = 'dust' | 'embers' | 'shards' | 'ash' | 'sand' | 'glint';

/**
 * Game feel in one place: hit-stop, camera shake, white flash, pixelfx effects, particle bursts,
 * damage numbers. Entities call these; all strengths come from config/tuning.ts.
 */
export class Feel {
  private emitters = new Map<Burst, Phaser.GameObjects.Particles.ParticleEmitter>();

  constructor(
    private readonly scene: Phaser.Scene & Freezable,
  ) {
    const make = (b: Burst, cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig): void => {
      const e = scene.add.particles(0, 0, 'particles', { emitting: false, ...cfg });
      e.setDepth(DEPTH.fx);
      this.emitters.set(b, e);
    };
    make('dust', {
      frame: [0, 1, 1],
      lifespan: { min: 250, max: 450 },
      speed: { min: 15, max: 55 },
      angle: { min: 200, max: 340 },
      gravityY: 120,
      alpha: { start: 1, end: 0 },
    });
    make('sand', {
      frame: [0, 0, 1, 7],
      lifespan: { min: 400, max: 800 },
      speed: { min: 20, max: 80 },
      angle: { min: 180, max: 360 },
      gravityY: 380,
      alpha: { start: 1, end: 0.2 },
    });
    make('embers', {
      frame: [3, 3, 4, 5],
      lifespan: { min: 350, max: 750 },
      speed: { min: 30, max: 110 },
      gravityY: -30,
      alpha: { start: 1, end: 0 },
    });
    // Rakan's metal-on-metal spark: warm white and gold, quick and bright (ember red/orange belongs to the foe)
    make('glint', {
      frame: [3, 4, 5],
      tint: [0xfff4d0, 0xffe9a8, 0xf2c440],
      lifespan: { min: 180, max: 380 },
      speed: { min: 70, max: 190 },
      gravityY: 260,
      scale: { start: 1, end: 0.25 },
      alpha: { start: 1, end: 0 },
    });
    make('shards', {
      frame: [1, 2, 7, 6],
      lifespan: { min: 500, max: 900 },
      speed: { min: 60, max: 150 },
      angle: { min: 200, max: 340 },
      gravityY: 600,
      rotate: { min: 0, max: 360 },
    });
    make('ash', {
      frame: [2, 7, 2],
      lifespan: { min: 600, max: 1200 },
      speed: { min: 10, max: 40 },
      angle: { min: 240, max: 300 },
      gravityY: -25,
      alpha: { start: 0.9, end: 0 },
    });
  }

  hitStop(ms: number): void {
    if (ms > 0) this.scene.freeze(ms);
  }

  shake(intensity: number, ms = 140): void {
    if (intensity > 0) this.scene.cameras.main.shake(ms, intensity, true);
  }

  /** White flash on a sprite (keeps working during hit-stop: it uses the scene clock). */
  flash(s: Phaser.GameObjects.Sprite, ms = T.flashMs, color = 0xffffff): void {
    s.setTintFill(color);
    this.scene.time.delayedCall(ms, () => s.active && s.clearTint());
  }

  /** Plays a pixelfx sheet with its pivot at (x, y), mirrored for facing left. */
  fx(name: keyof typeof FX, x: number, y: number, facing: 1 | -1 = 1, depth = DEPTH.fx): Phaser.GameObjects.Sprite {
    const d = FX[name];
    const s = this.scene.add.sprite(x, y, d.key, 0).setDepth(depth);
    s.setOrigin((facing > 0 ? d.pivot[0] : d.fw - d.pivot[0]) / d.fw, d.pivot[1] / d.fh);
    s.setFlipX(facing < 0);
    s.play(d.key);
    s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
    return s;
  }

  burst(kind: Burst, x: number, y: number, count: number): void {
    this.emitters.get(kind)?.explode(count, x, y);
  }

  number(x: number, y: number, value: number, color = '#ffe6a8'): void {
    value = Math.round(value);
    if (!T.damageNumbers || value <= 0) return;
    const t = this.scene.add
      .text(x, y, String(value), {
        fontFamily: 'monospace',
        fontSize: value >= 20 ? '10px' : '8px',
        color,
        stroke: '#0E101C',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.fx + 3)
      .setScale(1.4);
    // pop, drift up, fade
    this.scene.tweens.add({ targets: t, scale: 1, duration: 120, ease: 'Back.out' });
    this.scene.tweens.add({ targets: t, x: x + Phaser.Math.Between(-6, 6), y: y - 16, alpha: 0, delay: 180, duration: 520, onComplete: () => t.destroy() });
  }

  /** Impact profile: hit-stop + shake for a light or heavy hit. */
  impact(kind: 'light' | 'heavy' | 'kill'): void {
    if (kind === 'heavy') {
      this.hitStop(T.hitStopHeavy);
      this.shake(T.shakeHeavy, 180);
    } else if (kind === 'kill') {
      this.hitStop(T.hitStopKill);
      this.shake(T.shakeHeavy * 0.8, 160);
    } else {
      this.hitStop(T.hitStopLight);
      this.shake(T.shakeLight, 100);
    }
  }
}
