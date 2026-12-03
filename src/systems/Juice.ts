import Phaser from 'phaser';
import { DEPTH, TEXT_STYLE } from '../config/constants';
import type { GameScene } from '../scenes/GameScene';

/** "Game feel" helpers: hit-stop, screen shake, flashes, ember sparks, floating text. */
export class Juice {
  private arm?: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly gs: GameScene) {}

  shake(intensity: number, durationMs: number): void {
    this.gs.cameras.main.shake(durationMs, intensity);
  }

  /** Briefly freezes gameplay (physics + entity updates) for a punchy impact. */
  hitStop(ms: number): void {
    this.gs.freeze(ms);
  }

  /** White flash on a sprite; restores its base tint (data key 'tint') afterwards. */
  flash(sprite: Phaser.GameObjects.Sprite, ms = 70): void {
    sprite.setTintFill(0xffffff);
    this.gs.time.delayedCall(ms, () => {
      if (!sprite.active) return;
      sprite.clearTint();
      const base = sprite.getData('tint') as number | undefined;
      if (base !== undefined) sprite.setTint(base);
    });
  }

  /** Burst of ember sprites (fx_ember sheet). `tint` recolours them (e.g. per weapon). */
  spark(x: number, y: number, tint?: number, count = 6, speed = 60): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = speed * (0.4 + Math.random() * 0.6);
      const p = this.gs.add.sprite(x, y, 'fx_ember').setDepth(DEPTH.fx);
      if (tint !== undefined) p.setTint(tint);
      p.play('ember');
      this.gs.tweens.add({
        targets: p,
        x: x + Math.cos(a) * d * 0.4,
        y: y + Math.sin(a) * d * 0.4 - 8,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  /** One-shot FX sprite (fx sheets from scripts/gen-fx.py). Faces `dir` (art faces right). */
  hitFx(kind: 'slash' | 'dust' | 'spark', x: number, y: number, dir: 1 | -1 = 1): void {
    const sheet = { slash: 'fx_hit_slash', dust: 'fx_hit_dust', spark: 'fx_hit_spark' }[kind];
    const fx = this.gs.add.sprite(x, y, sheet).setDepth(DEPTH.fx).setFlipX(dir < 0);
    fx.play(`hit_${kind}`);
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  }

  /** Coin pickup twinkle. */
  sparkle(x: number, y: number): void {
    const fx = this.gs.add.sprite(x, y, 'fx_coin_sparkle').setDepth(DEPTH.fx);
    fx.play('coin_sparkle');
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  }

  /**
   * Enemy death: the body turns to sand (flash of sand colour, then fades) while a dust cloud and
   * falling sand/ash grains burst from its silhouette. `w`/`h` = body size in px.
   */
  deathDissolve(s: Phaser.GameObjects.Sprite, w: number, h: number): void {
    const gs = this.gs;
    s.setTintFill(0xb08048);
    gs.tweens.add({
      targets: s,
      alpha: 0,
      duration: 380,
      delay: 90,
      ease: 'Stepped',
      easeParams: [5],
    });
    const puffs = h > 30 ? 3 : 1;
    for (let i = 0; i < puffs; i++) {
      const puff = gs.add
        .sprite(s.x + (i - (puffs - 1) / 2) * 14, s.y + 2, 'fx_death_puff')
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.fx);
      puff.play('death_puff');
      puff.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => puff.destroy());
    }
    const grains = Math.min(40, Math.round((w * h) / 18));
    for (let i = 0; i < grains; i++) {
      const gx = s.x + (Math.random() - 0.5) * w;
      const gy = s.y - Math.random() * h;
      const p = gs.add
        .image(gx, gy, 'fx_particles', [0, 0, 1, 2, 7][i % 5])
        .setDepth(DEPTH.fx);
      gs.tweens.add({
        targets: p,
        x: gx + (Math.random() - 0.3) * 22,
        y: gy + 6 + Math.random() * 14,
        alpha: 0,
        duration: 450 + Math.random() * 450,
        ease: 'Quad.easeIn',
        onComplete: () => p.destroy(),
      });
    }
  }

  /** Ambient desert: wind-blown sand motes + embers rising off the cursed land (screen space). */
  startAmbient(): void {
    const { width, height } = this.gs.cameras.main;
    this.gs.add
      .particles(0, 0, 'fx_particles', {
        frame: [0, 0, 1, 2, 6],
        x: { min: 0, max: width },
        y: { min: 0, max: height },
        lifespan: { min: 3500, max: 6500 },
        speedX: { min: 18, max: 42 },
        speedY: { min: -4, max: 6 },
        alpha: { start: 0.8, end: 0 },
        frequency: 150,
        quantity: 1,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.fx);
    this.gs.add
      .particles(0, 0, 'fx_particles', {
        frame: [3, 3, 5, 4],
        x: { min: 0, max: width },
        y: { min: height * 0.45, max: height + 4 },
        lifespan: { min: 2500, max: 5000 },
        speedX: { min: -8, max: 14 },
        speedY: { min: -34, max: -14 },
        alpha: { start: 0.9, end: 0 },
        frequency: 420,
        quantity: 1,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.fx);
  }

  /** Embers lifting off Rakan's cursed (front) arm. Call `updateArm` every frame. */
  startArmEmbers(target: Phaser.GameObjects.Sprite): void {
    this.arm = this.gs.add
      .particles(0, 0, 'fx_particles', {
        frame: [3, 5, 3, 4],
        follow: target,
        followOffset: { x: 5, y: -11 },
        lifespan: { min: 500, max: 900 },
        speedX: { min: -6, max: 6 },
        speedY: { min: -24, max: -8 },
        alpha: { start: 1, end: 0 },
        frequency: 150,
        quantity: 1,
      })
      .setDepth(DEPTH.player + 1);
  }

  updateArm(facing: 1 | -1, alive: boolean): void {
    if (!this.arm) return;
    this.arm.followOffset.x = facing * 5;
    this.arm.emitting = alive;
  }

  /** Rising text popup in world space. */
  floatText(x: number, y: number, text: string, color = '#ffffff'): void {
    const t = this.gs.add
      .text(x, y, text, { ...TEXT_STYLE, color, stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5)
      .setDepth(DEPTH.fx);
    this.gs.tweens.add({
      targets: t,
      y: y - 18,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => t.destroy(),
    });
  }
}
