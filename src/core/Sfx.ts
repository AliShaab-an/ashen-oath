/**
 * All audio, zero files: synthesized SFX hooks + a procedural soundtrack (desert Hijaz mode:
 * drone, frame drum, plucked oud-like melody). Every game event calls sfx('<name>').
 *
 * Mute layers (any one silences): player settings (music / sfx), the portal's muteAudio flag,
 * and "an ad is playing". iOS needs the context resumed inside a touch/click: unlockAudio().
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
  | 'win'
  | 'throw'
  | 'pickup'
  | 'ash'
  | 'ashReady'
  | 'click'
  | 'buy'
  | 'block'
  | 'switch'
  | 'roar'
  | 'crumble'
  | 'step'
  | 'bow'
  | 'screech'
  | 'burn'
  | 'boom'
  | 'quake'
  | 'heal'
  | 'gate'
  | 'equip'
  | 'gold'
  | 'tally'
  | 'spawn'
  | 'waveStart'
  | 'waveClear'
  | 'hover'
  | 'jump2'
  | 'parry'
  | 'parryWhiff'
  | 'crit'
  | 'plunge'
  | 'plungeLand'
  | 'alert'
  | 'flame'
  | 'stone'
  | 'sink';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
const flags = { sfx: true, music: true, platformMuted: false, ad: false };

function ac(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus = ctx.createGain();
      sfxBus.connect(master);
      musicBus.connect(master);
      master.connect(ctx.destination);
      applyGains();
    } catch {
      return null;
    }
  }
  return ctx;
}

function applyGains(): void {
  if (!master || !sfxBus || !musicBus) return;
  const off = flags.platformMuted || flags.ad;
  master.gain.value = off ? 0 : 0.5;
  sfxBus.gain.value = flags.sfx ? 0.7 : 0;
  musicBus.gain.value = flags.music ? 0.32 : 0;
}

export function setAudioFlags(f: Partial<typeof flags>): void {
  Object.assign(flags, f);
  applyGains();
}

/** Call from a click/touch/key handler (iOS/Safari audio unlock). */
export function unlockAudio(): void {
  const c = ac();
  if (c && c.state === 'suspended') void c.resume();
}

function tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0, bus = sfxBus, at?: number): void {
  const c = ac();
  if (!c || !bus || c.state !== 'running') return;
  const t = (at ?? c.currentTime) + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noise(dur: number, vol: number, hp = 400, delay = 0, bus = sfxBus, at?: number, lp = 12000): void {
  const c = ac();
  if (!c || !bus || c.state !== 'running') return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = (at ?? c.currentTime) + delay;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const l = c.createBiquadFilter();
  l.type = 'lowpass';
  l.frequency.value = lp;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(l).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

/** Slow-attack filtered noise (wind gusts, rumbles). */
function swell(dur: number, vol: number, lp: number, hp = 60, delay = 0, bus = sfxBus): void {
  const c = ac();
  if (!c || !bus || c.state !== 'running') return;
  if (!noiseBuf) noise(0.01, 0.0001);
  const t = c.currentTime + delay;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(lp * 0.6, t);
  f.frequency.linearRampToValueAtTime(lp, t + dur * 0.5);
  f.frequency.linearRampToValueAtTime(lp * 0.5, t + dur);
  f.Q.value = 0.7;
  const h = c.createBiquadFilter();
  h.type = 'highpass';
  h.frequency.value = hp;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.45);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(h).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

// coins picked up in quick succession climb the scale (a classic, very satisfying chain)
let coinChain = 0;
let lastCoinAt = 0;
const CHAIN = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
function coinSound(): void {
  const now = performance.now();
  coinChain = now - lastCoinAt < 450 ? Math.min(CHAIN.length - 1, coinChain + 1) : 0;
  lastCoinAt = now;
  const k = Math.pow(2, CHAIN[coinChain]! / 12);
  tone(988 * k, 988 * k, 0.05, 'square', 0.06);
  tone(1319 * k, 1319 * k, 0.12, 'square', 0.06, 0.05);
}

let stepAlt = false;

const BANK: Record<SfxName, () => void> = {
  swing: () => noise(0.09, 0.3, 2200),
  swingHeavy: () => (noise(0.2, 0.35, 700), tone(160, 70, 0.18, 'triangle', 0.18)),
  hit: () => (noise(0.07, 0.45, 1000), tone(240, 110, 0.09, 'square', 0.14)),
  hitHeavy: () => (noise(0.16, 0.6, 300), tone(120, 40, 0.22, 'square', 0.25)),
  kill: () => (noise(0.3, 0.4, 250, 0, sfxBus, undefined, 3000), tone(280, 50, 0.32, 'sawtooth', 0.12)),
  hurt: () => (tone(420, 130, 0.18, 'square', 0.22), noise(0.08, 0.3, 800)),
  death: () => (tone(300, 40, 0.7, 'sawtooth', 0.22), noise(0.6, 0.3, 150)),
  jump: () => tone(220, 440, 0.09, 'triangle', 0.13),
  land: () => noise(0.05, 0.2, 200, 0, sfxBus, undefined, 1500),
  dodge: () => noise(0.16, 0.24, 500, 0, sfxBus, undefined, 4000),
  coin: coinSound,
  pot: () => (noise(0.14, 0.45, 1500), tone(600, 280, 0.07, 'triangle', 0.12)),
  checkpoint: () => [293.7, 370, 440, 587.3].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.12, i * 0.09)),
  arrow: () => (noise(0.08, 0.22, 3000), tone(700, 300, 0.08, 'triangle', 0.06)),
  telegraph: () => tone(150, 230, 0.16, 'sawtooth', 0.08),
  parry: () => (tone(1800, 2400, 0.16, 'triangle', 0.16), tone(900, 1200, 0.2, 'square', 0.06), noise(0.08, 0.4, 3500)),
  parryWhiff: () => noise(0.09, 0.14, 1800, 0, sfxBus, undefined, 7000),
  crit: () => (noise(0.18, 0.6, 400), tone(160, 50, 0.24, 'square', 0.25), tone(1400, 700, 0.18, 'triangle', 0.12)),
  plunge: () => noise(0.22, 0.2, 700, 0, sfxBus, undefined, 5000),
  plungeLand: () => (noise(0.18, 0.5, 200, 0, sfxBus, undefined, 2500), tone(110, 45, 0.2, 'square', 0.2)),
  alert: () => (tone(700, 1100, 0.06, 'square', 0.07), tone(1100, 1100, 0.05, 'square', 0.06, 0.06)),
  flame: () => noise(0.5, 0.22, 300, 0, sfxBus, undefined, 2200),
  stone: () => (noise(0.28, 0.55, 150, 0, sfxBus, undefined, 1800), tone(90, 40, 0.25, 'square', 0.2)),
  sink: () => noise(0.25, 0.12, 200, 0, sfxBus, undefined, 900),
  deflect: () => (tone(1500, 900, 0.08, 'square', 0.1), noise(0.05, 0.25, 3000)),
  wallBreak: () => (noise(0.45, 0.6, 100, 0, sfxBus, undefined, 2500), tone(90, 35, 0.35, 'triangle', 0.3)),
  secret: () => [587.3, 740, 880, 1174.7].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.11, i * 0.08)),
  win: () => [293.7, 311.1, 370, 440, 587.3].forEach((f, i) => tone(f, f, 0.4, 'triangle', 0.13, i * 0.11)),
  throw: () => (noise(0.12, 0.25, 1800), tone(500, 900, 0.1, 'triangle', 0.08)),
  pickup: () => (tone(660, 660, 0.06, 'triangle', 0.12), tone(990, 990, 0.1, 'triangle', 0.1, 0.06)),
  ash: () => (noise(0.8, 0.6, 80, 0, sfxBus, undefined, 5000), tone(80, 30, 0.9, 'sawtooth', 0.3), tone(587, 1174, 0.5, 'triangle', 0.1)),
  ashReady: () => [440, 587.3, 740].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.09, i * 0.06)),
  click: () => tone(800, 800, 0.03, 'square', 0.06),
  buy: () => [587.3, 880].forEach((f, i) => tone(f, f, 0.12, 'square', 0.07, i * 0.07)),
  block: () => (tone(900, 500, 0.08, 'square', 0.14), noise(0.06, 0.3, 2500)),
  switch: () => (tone(300, 600, 0.12, 'square', 0.1), noise(0.08, 0.2, 2000)),
  roar: () => (tone(110, 55, 0.9, 'sawtooth', 0.3), noise(0.9, 0.35, 120, 0, sfxBus, undefined, 1200)),
  crumble: () => noise(0.3, 0.35, 200, 0, sfxBus, undefined, 2000),
  step: () => {
    stepAlt = !stepAlt;
    noise(0.035, 0.12, stepAlt ? 300 : 450, 0, sfxBus, undefined, 1800);
  },
  bow: () => (tone(220, 330, 0.35, 'triangle', 0.06), noise(0.3, 0.06, 2500, 0, sfxBus, undefined, 6000)),
  screech: () => (tone(1400, 900, 0.18, 'sawtooth', 0.05), tone(1700, 1100, 0.14, 'square', 0.03, 0.05)),
  burn: () => noise(0.18, 0.16, 3000, 0, sfxBus, undefined, 9000),
  boom: () => (noise(0.5, 0.65, 60, 0, sfxBus, undefined, 1800), tone(110, 30, 0.45, 'sine', 0.45), tone(300, 60, 0.2, 'square', 0.12)),
  quake: () => (swell(0.6, 0.5, 260, 30), tone(70, 30, 0.5, 'sine', 0.5), noise(0.25, 0.35, 120, 0, sfxBus, undefined, 900)),
  heal: () => [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, f, 0.25, 'sine', 0.12, i * 0.05)),
  gate: () => (swell(1.1, 0.35, 180, 40), tone(60, 50, 1.0, 'sawtooth', 0.06)),
  equip: () => (noise(0.05, 0.3, 4000), tone(1200, 1800, 0.06, 'square', 0.06), tone(1800, 1800, 0.18, 'triangle', 0.08, 0.06)),
  gold: () => [0, 4, 7, 12, 16].forEach((st, i) => {
    const f = 1046.5 * Math.pow(2, st / 12);
    tone(f, f, 0.1, 'square', 0.05, i * 0.045);
  }),
  tally: () => tone(1568, 1568, 0.03, 'square', 0.04),
  spawn: () => (swell(0.6, 0.25, 900, 200), tone(200, 600, 0.55, 'triangle', 0.05)),
  waveStart: () => (tone(146.8, 146.8, 0.5, 'sawtooth', 0.12), tone(220, 220, 0.6, 'sawtooth', 0.1, 0.18), tone(293.7, 293.7, 0.8, 'sawtooth', 0.1, 0.36), noise(0.4, 0.2, 150, 0.36, sfxBus, undefined, 1500)),
  waveClear: () => [293.7, 370, 440, 587.3, 740].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.07)),
  hover: () => tone(1200, 1200, 0.02, 'triangle', 0.035),
  jump2: () => (tone(330, 880, 0.12, 'triangle', 0.12), noise(0.12, 0.18, 1500, 0, sfxBus, undefined, 6000)),
};

// ===================================================================== ambience

export type Ambience = 'none' | 'tomb' | 'desert' | 'oasis';
let ambTimer: number | null = null;

/** Background atmosphere under the music: water drips + distant rumbles (tombs), wind gusts (desert). */
export function playAmbience(a: Ambience): void {
  if (ambTimer !== null) clearInterval(ambTimer);
  ambTimer = null;
  if (a === 'none') return;
  ambTimer = window.setInterval(() => {
    const c = ac();
    if (!c || c.state !== 'running' || !flags.sfx) return;
    const r = Math.random();
    if (a === 'tomb') {
      if (r < 0.3) {
        const f = 900 + Math.random() * 700;
        tone(f, f * 0.55, 0.09, 'sine', 0.05);
        if (Math.random() < 0.5) tone(f * 1.2, f * 0.7, 0.07, 'sine', 0.025, 0.22);
      } else if (r < 0.36) swell(2.5, 0.1, 120, 30);
    } else if (a === 'oasis') {
      // crickets and a little night wind over the valley
      if (r < 0.55) {
        const f = 3900 + Math.random() * 500;
        for (let i = 0; i < 3; i++) tone(f, f * 1.02, 0.025, 'sine', 0.014, i * 0.07);
      } else if (r < 0.62) swell(2.4, 0.05, 420, 180);
    } else if (r < 0.45) swell(2 + Math.random() * 2, 0.07 + Math.random() * 0.06, 500 + Math.random() * 700, 200);
  }, 900);
}

export function sfx(name: SfxName): void {
  BANK[name]();
}

// ===================================================================== procedural music

export type Track = 'none' | 'tomb' | 'battle' | 'boss' | 'menu' | 'trial' | 'oasis' | 'fortress';

// D Hijaz: D Eb F# G A Bb C
const SCALE = [0, 1, 4, 5, 7, 8, 10];
const ROOT = 146.83; // D3
const PHRASES = [
  [0, -1, 2, -1, 3, 2, 1, -1, 0, -1, -1, -1, 4, 3, 2, -1],
  [4, -1, 5, 4, 3, -1, 2, -1, 3, 2, 1, -1, 0, -1, -1, -1],
  [7, -1, 6, -1, 5, 4, 5, -1, 4, -1, 3, 2, 1, -1, 2, -1],
  [2, 3, 4, -1, 4, -1, 3, 2, 1, -1, 0, -1, -1, -1, -1, -1],
];

let track: Track = 'none';
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let bar = 0;

function note(deg: number, octave = 0): number {
  const o = Math.floor(deg / 7);
  const d = ((deg % 7) + 7) % 7;
  return ROOT * Math.pow(2, (SCALE[d]! + (o + octave) * 12) / 12);
}

function pluck(freq: number, at: number, vol: number): void {
  // oud-ish: bright attack, quick decay, tiny pitch fall
  tone(freq * 1.006, freq, 0.45, 'triangle', vol, 0, musicBus, at);
  tone(freq * 2, freq * 2, 0.12, 'square', vol * 0.18, 0, musicBus, at);
}

function schedule(): void {
  const c = ac();
  if (!c || c.state !== 'running' || track === 'none') return;
  const bpm = track === 'boss' ? 128 : track === 'trial' ? 116 : track === 'fortress' ? 112 : track === 'battle' ? 104 : track === 'oasis' ? 78 : 84;
  const stepDur = 60 / bpm / 4;
  while (nextTime < c.currentTime + 0.25) {
    const at = nextTime;
    const s = step % 16;
    // drone (every bar)
    if (s === 0) {
      tone(ROOT / 2, ROOT / 2, stepDur * 16, 'sawtooth', track === 'menu' ? 0.05 : 0.07, 0, musicBus, at);
      tone((ROOT / 2) * 1.5, (ROOT / 2) * 1.5, stepDur * 16, 'triangle', 0.035, 0, musicBus, at);
    }
    // frame drum: dum (low) / tek (noise)
    if ((track !== 'menu' && track !== 'oasis') || bar % 2 === 1) {
      const hard = track === 'boss' || track === 'trial' || track === 'fortress';
      const dum = hard ? [0, 3, 6, 8, 10, 12] : [0, 6, 8];
      const tek = hard ? [2, 4, 7, 11, 14, 15] : [4, 12, 14];
      if (dum.includes(s)) tone(95, 45, 0.22, 'sine', 0.45, 0, musicBus, at);
      if (tek.includes(s)) noise(0.05, 0.16, 2500, 0, musicBus, at);
    }
    // melody (tomb/battle/boss), sparse in menu
    const phrase = PHRASES[(bar + (track === 'boss' ? 2 : track === 'trial' ? 1 : track === 'oasis' ? 3 : track === 'fortress' ? 1 : 0)) % PHRASES.length]!;
    const deg = phrase[s]!;
    if (deg >= 0 && (track !== 'menu' || s % 4 === 0) && (track !== 'oasis' || s % 2 === 0) && (track !== 'tomb' || bar % 4 !== 3)) {
      pluck(note(deg, track === 'boss' || track === 'oasis' ? 1 : 0), at, track === 'menu' ? 0.06 : track === 'oasis' ? 0.07 : 0.09);
    }
    nextTime += stepDur;
    step++;
    if (step % 16 === 0) bar++;
  }
}

export function playMusic(t: Track): void {
  if (t === track) return;
  track = t;
  const c = ac();
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  if (t === 'none' || !c) return;
  nextTime = c.currentTime + 0.1;
  step = 0;
  bar = 0;
  timer = window.setInterval(schedule, 90);
}
