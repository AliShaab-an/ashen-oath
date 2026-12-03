import Phaser from 'phaser';

/** One synthesized blip: frequency sweep f -> f2 over `d` seconds. */
interface Tone {
  f: number;
  f2?: number;
  d: number;
  type: OscillatorType;
  v: number;
  /** Start delay in seconds. */
  at?: number;
}

/**
 * Placeholder sound effects synthesized with WebAudio so the game ships zero audio files.
 * To use real audio later, load files in PreloadScene and play them from here by name.
 */
const SFX = {
  jump: [{ f: 280, f2: 560, d: 0.12, type: 'square', v: 0.06 }],
  doubleJump: [{ f: 420, f2: 800, d: 0.12, type: 'square', v: 0.06 }],
  swingLight: [{ f: 600, f2: 200, d: 0.08, type: 'sawtooth', v: 0.05 }],
  swingHeavy: [{ f: 300, f2: 70, d: 0.2, type: 'sawtooth', v: 0.08 }],
  throw: [{ f: 500, f2: 250, d: 0.12, type: 'triangle', v: 0.08 }],
  hit: [
    { f: 160, f2: 60, d: 0.1, type: 'square', v: 0.09 },
    { f: 900, f2: 300, d: 0.05, type: 'sawtooth', v: 0.05 },
  ],
  hurt: [{ f: 220, f2: 70, d: 0.3, type: 'sawtooth', v: 0.1 }],
  enemyDie: [{ f: 400, f2: 80, d: 0.25, type: 'square', v: 0.08 }],
  coin: [
    { f: 880, d: 0.06, type: 'square', v: 0.05 },
    { f: 1320, d: 0.1, type: 'square', v: 0.05, at: 0.06 },
  ],
  checkpoint: [
    { f: 520, d: 0.1, type: 'triangle', v: 0.08 },
    { f: 780, d: 0.18, type: 'triangle', v: 0.08, at: 0.1 },
  ],
  chest: [
    { f: 392, d: 0.1, type: 'triangle', v: 0.08 },
    { f: 523, d: 0.1, type: 'triangle', v: 0.08, at: 0.1 },
    { f: 784, d: 0.2, type: 'triangle', v: 0.08, at: 0.2 },
  ],
  secret: [
    { f: 660, d: 0.1, type: 'sine', v: 0.1 },
    { f: 880, d: 0.1, type: 'sine', v: 0.1, at: 0.1 },
    { f: 1100, d: 0.1, type: 'sine', v: 0.1, at: 0.2 },
    { f: 1320, d: 0.25, type: 'sine', v: 0.1, at: 0.3 },
  ],
  ash: [
    { f: 90, f2: 40, d: 0.5, type: 'sawtooth', v: 0.14 },
    { f: 400, f2: 1200, d: 0.35, type: 'triangle', v: 0.08 },
  ],
  shoot: [{ f: 300, f2: 150, d: 0.15, type: 'square', v: 0.05 }],
  switch: [{ f: 700, d: 0.05, type: 'square', v: 0.04 }],
  click: [{ f: 500, d: 0.04, type: 'square', v: 0.04 }],
  win: [
    { f: 523, d: 0.12, type: 'square', v: 0.07 },
    { f: 659, d: 0.12, type: 'square', v: 0.07, at: 0.12 },
    { f: 784, d: 0.12, type: 'square', v: 0.07, at: 0.24 },
    { f: 1046, d: 0.4, type: 'square', v: 0.07, at: 0.36 },
  ],
  lose: [
    { f: 300, f2: 200, d: 0.25, type: 'triangle', v: 0.1 },
    { f: 200, f2: 100, d: 0.5, type: 'triangle', v: 0.1, at: 0.25 },
  ],
} satisfies Record<string, Tone[]>;

export type SfxName = keyof typeof SFX;

/**
 * Central audio control. Muting has several independent reasons (user toggle, tab hidden,
 * ad playing); sound is audible only if none is active.
 */
export class AudioManager {
  private readonly ctx?: AudioContext;
  private readonly master?: GainNode;
  private userMuted: boolean;
  private readonly holds = new Set<string>();

  constructor(
    private readonly game: Phaser.Game,
    initiallyMuted: boolean,
  ) {
    this.userMuted = initiallyMuted;
    if (game.sound instanceof Phaser.Sound.WebAudioSoundManager) {
      this.ctx = game.sound.context;
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    this.apply();
  }

  get muted(): boolean {
    return this.userMuted;
  }

  setMuted(m: boolean): void {
    this.userMuted = m;
    this.apply();
  }

  /** Temporarily silence audio for a named reason ('hidden', 'ad', ...). */
  hold(reason: string, on: boolean): void {
    if (on) this.holds.add(reason);
    else this.holds.delete(reason);
    this.apply();
  }

  private get silent(): boolean {
    return this.userMuted || this.holds.size > 0;
  }

  private apply(): void {
    this.game.sound.mute = this.silent;
    if (this.master) this.master.gain.value = this.silent ? 0 : 1;
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.silent) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const tone of SFX[name] as Tone[]) {
      const start = t0 + (tone.at ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.f, start);
      if (tone.f2) osc.frequency.exponentialRampToValueAtTime(tone.f2, start + tone.d);
      gain.gain.setValueAtTime(tone.v, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.d);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + tone.d + 0.02);
    }
  }
}
