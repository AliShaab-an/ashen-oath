/**
 * Sound hooks. Every game event calls sfx('<name>'); right now each name plays a tiny synthesized
 * placeholder (WebAudio, no files). Phase 5 swaps these for real sounds without touching callers.
 */
export type SfxName =
  | 'swing'
  | 'swingHeavy'
  | 'hit'
  | 'hitHeavy'
  | 'kill'
  | 'hurt'
  | 'death'
  | 'jump'
  | 'land'
  | 'dodge'
  | 'coin'
  | 'pot'
  | 'checkpoint'
  | 'arrow'
  | 'telegraph'
  | 'deflect'
  | 'wallBreak'
  | 'secret'
  | 'win';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function ac(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean): void {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.35;
}

function tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
  const c = ac();
  if (!c || !master || muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, hp = 400, delay = 0): void {
  const c = ac();
  if (!c || !master || muted) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(master);
  s.start(t);
}

const BANK: Record<SfxName, () => void> = {
  swing: () => noise(0.09, 0.25, 2200),
  swingHeavy: () => (noise(0.16, 0.3, 900), tone(180, 90, 0.15, 'triangle', 0.15)),
  hit: () => (noise(0.06, 0.4, 1200), tone(260, 120, 0.08, 'square', 0.12)),
  hitHeavy: () => (noise(0.12, 0.5, 500), tone(140, 50, 0.18, 'square', 0.2)),
  kill: () => (noise(0.25, 0.35, 300), tone(300, 60, 0.3, 'sawtooth', 0.1)),
  hurt: () => (tone(420, 140, 0.18, 'square', 0.2), noise(0.08, 0.3, 800)),
  death: () => (tone(300, 40, 0.6, 'sawtooth', 0.2), noise(0.5, 0.3, 200)),
  jump: () => tone(220, 420, 0.09, 'triangle', 0.12),
  land: () => noise(0.05, 0.18, 300),
  dodge: () => noise(0.14, 0.2, 600),
  coin: () => (tone(988, 988, 0.05, 'square', 0.08), tone(1319, 1319, 0.12, 'square', 0.08, 0.05)),
  pot: () => (noise(0.12, 0.4, 1500), tone(600, 300, 0.06, 'triangle', 0.1)),
  checkpoint: () => [392, 523, 659].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.12, i * 0.08)),
  arrow: () => (noise(0.07, 0.2, 3000), tone(700, 300, 0.08, 'triangle', 0.06)),
  telegraph: () => tone(160, 220, 0.14, 'sawtooth', 0.07),
  deflect: () => (tone(1500, 900, 0.07, 'square', 0.1), noise(0.04, 0.2, 3000)),
  wallBreak: () => (noise(0.35, 0.5, 150), tone(90, 40, 0.3, 'triangle', 0.25)),
  secret: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.1, i * 0.07)),
  win: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.1)),
};

export function sfx(name: SfxName): void {
  BANK[name]();
}
