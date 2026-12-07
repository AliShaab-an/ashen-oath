import { keys, mix, type Fx, type Pose, type PoseOut, type RigSpec } from './rig';

/**
 * HD style test rigs: Rakan, the Sand Husk and the Cursed Archer. Angles in degrees; limbs point
 * down when 0, + swings them backward (the rig faces right; the puppet mirrors it). Hip offsets in
 * HD px (4 per world px): hipY + moves the hip down, hipR rotates the whole body round the hip.
 */
const TAU = Math.PI * 2;
const pos = (v: number): number => Math.max(0, v);

// ------------------------------------------------------------------------------------------ Rakan
const R_IDLE: Pose = { hipY: 2, torso: 4, head: -2, cape: 8, tails: 10, thighF: -16, shinF: 14, thighB: 14, shinB: 8, uarmF: -18, farmF: -62, weapon: 50, uarmB: 18, farmB: -24 };
const R_STANCE: Pose = { thighF: -28, shinF: 22, thighB: 24, shinB: 10 };
const R_AIRLEGS: Pose = { thighF: -60, shinF: 75, thighB: 15, shinB: 45 };

function rakanAttack(state: string, t: number): [Pose, Fx] {
  const smear = (from: number, to: number, flip = false, s = 1.35): Fx => {
    const on = t >= from && t <= to;
    return { show: { smear: on }, alpha: { smear: on ? 1 - ((t - from) / (to - from)) * 0.6 : 0 }, scale: { smear: [s, flip ? -s : s] }, heads: { head: t < 0.95 ? 'r_head_shout' : 'r_head_idle' } };
  };
  if (state === 'attack2') {
    const p = keys(t, [
      [0, { ...R_IDLE, ...R_STANCE, hipY: 5, torso: 10, uarmF: -10, farmF: -10, weapon: 160, uarmB: 20, farmB: -40, cape: 14 }],
      [0.34, { ...R_IDLE, ...R_STANCE, hipY: 2, torso: -6, head: -8, uarmF: -165, farmF: 0, weapon: 90, uarmB: 40, farmB: -20, cape: 30 }],
      [0.67, { ...R_IDLE, ...R_STANCE, torso: -8, head: -6, uarmF: -175, farmF: 25, weapon: 60, uarmB: 30, farmB: -30, cape: 26 }],
      [1, { ...R_IDLE }],
    ]);
    return [{ ...p, smear: -10 }, smear(0.2, 0.7, true)];
  }
  if (state === 'attack3' || state === 'maul') {
    const p = keys(t, [
      [0, { ...R_IDLE, hipY: -2, torso: -14, head: -8, thighF: -20, shinF: 10, thighB: 20, shinB: 5, uarmF: 175, farmF: 10, weapon: 80, uarmB: 160, farmB: 10, cape: 4 }],
      [0.25, { ...R_IDLE, hipY: -4, torso: -16, head: -10, thighF: -20, shinF: 10, thighB: 20, shinB: 5, uarmF: 180, farmF: 15, weapon: 70, uarmB: 165, farmB: 15, cape: 2 }],
      [0.5, { ...R_IDLE, hipY: 12, torso: 26, head: 10, thighF: -55, shinF: 70, thighB: 35, shinB: 40, uarmF: -50, farmF: -30, weapon: 120, uarmB: -60, farmB: -20, cape: 50 }],
      [0.75, { ...R_IDLE, hipY: 11, torso: 24, head: 8, thighF: -55, shinF: 70, thighB: 35, shinB: 40, uarmF: -45, farmF: -30, weapon: 120, uarmB: -50, farmB: -20, cape: 40 }],
      [1, { ...R_IDLE }],
    ]);
    return [{ ...p, smear: 30 }, smear(0.3, 0.8, false, 1.55)];
  }
  // attack1 / airattack / throw / ash: a wide forward cut
  const air = state === 'airattack';
  const legs = air ? R_AIRLEGS : R_STANCE;
  const p = keys(t, [
    [0, { ...R_IDLE, ...legs, hipY: air ? 0 : 4, torso: -6, head: -4, uarmF: 150, farmF: 30, weapon: 60, uarmB: -30, farmB: -40, cape: 10 }],
    [0.33, { ...R_IDLE, ...legs, hipY: air ? 0 : 6, torso: 14, head: 4, uarmF: -85, farmF: -10, weapon: 95, uarmB: 40, farmB: -20, cape: 30 }],
    [0.67, { ...R_IDLE, ...legs, hipY: air ? 0 : 6, torso: 18, head: 6, uarmF: -40, farmF: -30, weapon: 110, uarmB: 45, farmB: -20, cape: 34 }],
    [1, { ...R_IDLE, ...(air ? R_AIRLEGS : {}) }],
  ]);
  return [{ ...p, smear: 0 }, smear(0.22, 0.7)];
}

export const RAKAN_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -64 },
    { name: 'thighB', parent: 'hip', x: -3, y: 0, tex: 'r_thigh', back: true },
    { name: 'shinB', parent: 'thighB', x: 0, y: 30, tex: 'r_shin', back: true },
    { name: 'thighF', parent: 'hip', x: 3, y: 0, tex: 'r_thigh' },
    { name: 'shinF', parent: 'thighF', x: 0, y: 30, tex: 'r_shin' },
    { name: 'torso', parent: 'hip', x: 0, y: 0, tex: 'r_torso' },
    { name: 'cape', parent: 'torso', x: -10, y: -44, tex: 'r_cape' },
    { name: 'uarmB', parent: 'torso', x: -7, y: -40, tex: 'r_uarm_b', back: true },
    { name: 'farmB', parent: 'uarmB', x: 0, y: 26, tex: 'r_farm_b', back: true },
    { name: 'head', parent: 'torso', x: 2, y: -47, tex: 'r_head_idle' },
    { name: 'tails', parent: 'head', x: -23, y: -36, tex: 'r_tails' },
    { name: 'uarmF', parent: 'torso', x: 5, y: -40, tex: 'r_uarm_f' },
    { name: 'farmF', parent: 'uarmF', x: 0, y: 26, tex: 'r_farm_f' },
    { name: 'weapon', parent: 'farmF', x: 0, y: 27, tex: 'r_khopesh' },
    { name: 'glow', parent: 'farmF', x: 0, y: 14, tex: 'r_glow', add: true },
    { name: 'smear', parent: 'torso', x: 6, y: -38, tex: 'r_smear' },
  ],
  order: ['cape', 'uarmB', 'farmB', 'thighB', 'shinB', 'thighF', 'shinF', 'torso', 'tails', 'head', 'weapon', 'uarmF', 'farmF', 'glow', 'smear'],
  pose(state, t, clock): PoseOut {
    const blink = clock % 3.4 < 0.12;
    const fx: Fx = { heads: { head: blink ? 'r_head_blink' : 'r_head_idle' }, show: { smear: false }, alpha: { glow: 0.45 + Math.sin(clock * 7) * 0.15 }, scale: { glow: [0.55, 0.55] } };
    const merge = (f: Fx): Fx => ({ heads: { ...fx.heads, ...f.heads }, show: { ...fx.show, ...f.show }, alpha: { ...fx.alpha, ...f.alpha }, scale: { ...fx.scale, ...f.scale } });
    const b = Math.sin(clock * 2.4);
    switch (state) {
      case 'idle':
        return { pose: { ...R_IDLE, hipY: 2 + b * 1.5, head: -2 + b, cape: 8 + b * 3, tails: 10 + b * 6, uarmB: 18 + b * 2 }, fx };
      case 'run': {
        const ph = clock * TAU * 1.8;
        const s = Math.sin(ph);
        const c = Math.cos(ph);
        return {
          pose: {
            hipY: 2 - Math.abs(c) * 4, torso: 12, head: -6, cape: 34 + s * 6, tails: 32 + s * 10,
            thighF: -42 * s, shinF: 16 + 50 * pos(-c), thighB: 42 * s, shinB: 16 + 50 * pos(c),
            uarmF: 18 - s * 10, farmF: -70, weapon: 45, uarmB: 40 * s + 4, farmB: -55,
          },
          fx,
        };
      }
      case 'jump':
        return { pose: { ...R_IDLE, ...R_AIRLEGS, hipY: 0, torso: 6, head: -4, cape: 40, tails: 34, uarmF: -40, farmF: -50, weapon: 50, uarmB: 50, farmB: -30 }, fx };
      case 'fall':
        return { pose: { ...R_IDLE, hipY: 0, thighF: -30, shinF: 40, thighB: 25, shinB: 55, torso: 2, cape: 120 + b * 8, tails: -25, uarmF: -80, farmF: -40, weapon: 60, uarmB: -130, farmB: -20 }, fx };
      case 'land':
        return { pose: mix({ ...R_IDLE, hipY: 12, torso: 16, thighF: -45, shinF: 70, thighB: 32, shinB: 52, cape: 30 }, R_IDLE, t), fx, snap: 0.6 };
      case 'attack1':
      case 'attack2':
      case 'attack3':
      case 'airattack':
      case 'maul':
      case 'throw':
      case 'ash': {
        const [p, f] = rakanAttack(state, t);
        return { pose: p, fx: merge(f), snap: 0.5 };
      }
      case 'dodge':
        return {
          pose: { hipY: 30, hipR: 360 * t, torso: 30, head: 20, cape: 60, tails: 40, thighF: -110, shinF: 140, thighB: -90, shinB: 140, uarmF: -60, farmF: -90, weapon: 90, uarmB: -60, farmB: -90 },
          fx,
          snap: 1,
        };
      case 'hurt':
        return { pose: { ...R_IDLE, hipY: 4, torso: -18, head: -14, uarmF: 30, farmF: -30, weapon: 70, uarmB: 50, farmB: -10, thighF: -20, shinF: 20, thighB: 20, shinB: 20, cape: 40, tails: 30 }, fx: merge({ heads: { head: 'r_head_hurt' } }), snap: 0.7 };
      case 'death': {
        const fall = keys(t, [
          [0, { ...R_IDLE, hipY: 4, torso: -18, head: -14, uarmF: 30, farmF: -30, weapon: 70, uarmB: 50, thighF: -20, shinF: 30, thighB: 20, shinB: 30, cape: 40 }],
          [0.45, { ...R_IDLE, hipY: 22, torso: -10, head: -10, uarmF: 60, farmF: -10, weapon: 90, uarmB: 70, thighF: -60, shinF: 100, thighB: -20, shinB: 100, cape: 30 }],
          [1, { hipY: 54, hipR: -86, torso: -4, head: -6, uarmF: 100, farmF: -10, weapon: 90, uarmB: 120, farmB: -10, thighF: -10, shinF: 10, thighB: 6, shinB: 8, cape: 10, tails: 5 }],
        ]);
        return { pose: fall, fx: merge({ heads: { head: 'r_head_hurt' } }) };
      }
      case 'parry':
      case 'parry_maul':
      case 'parry_jav':
        return { pose: { ...R_IDLE, ...R_STANCE, hipY: 5, torso: -4, head: -4, uarmF: -60, farmF: -80, weapon: 50, uarmB: 30, farmB: -40, cape: 16 }, fx: merge({ heads: { head: 'r_head_shout' } }), snap: 0.6 };
      case 'plunge':
      case 'plunge_maul':
      case 'plunge_jav':
        return { pose: { ...R_IDLE, thighF: -70, shinF: 90, thighB: -40, shinB: 90, torso: 14, head: 8, uarmF: -10, farmF: 10, weapon: 90, uarmB: -120, farmB: -20, cape: 150, tails: -30 }, fx: merge({ heads: { head: 'r_head_shout' } }) };
      case 'dash':
      case 'dash_maul':
      case 'dash_jav':
        return { pose: { hipY: 6, torso: 28, head: 8, thighF: -55, shinF: 35, thighB: 55, shinB: 35, uarmF: 50, farmF: -30, weapon: 20, uarmB: 50, farmB: -30, cape: 75, tails: 60 }, fx: merge({ heads: { head: 'r_head_shout' } }), snap: 0.6 };
      case 'hang':
      case 'climb':
        return { pose: { hipY: 0, torso: 0, head: -10, uarmF: 175, farmF: 0, weapon: 60, uarmB: 170, farmB: 0, thighF: -10 + b * 4, shinF: 10, thighB: 10, shinB: 12, cape: 4, tails: 8 }, fx };
      default:
        return { pose: R_IDLE, fx };
    }
  },
};

// -------------------------------------------------------------------------------------- Sand Husk
const H_IDLE: Pose = { hipY: 3, torso: 8, head: -6, thighF: -10, shinF: 12, thighB: 12, shinB: 8, uarmF: -10, farmF: -30, weapon: 40, uarmB: 10, farmB: -20 };
const H_STANCE: Pose = { thighF: -25, shinF: 16, thighB: 22, shinB: 10 };

export const HUSK_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -46 },
    { name: 'thighB', parent: 'hip', x: -2, y: 0, tex: 'h_thigh', back: true },
    { name: 'shinB', parent: 'thighB', x: 0, y: 22, tex: 'h_shin', back: true },
    { name: 'thighF', parent: 'hip', x: 3, y: 0, tex: 'h_thigh' },
    { name: 'shinF', parent: 'thighF', x: 0, y: 22, tex: 'h_shin' },
    { name: 'torso', parent: 'hip', x: 0, y: 0, tex: 'h_torso' },
    { name: 'uarmB', parent: 'torso', x: 2, y: -40, tex: 'h_uarm', back: true },
    { name: 'farmB', parent: 'uarmB', x: 0, y: 24, tex: 'h_farm', back: true },
    { name: 'head', parent: 'torso', x: 22, y: -44, tex: 'h_head_idle' },
    { name: 'uarmF', parent: 'torso', x: 14, y: -38, tex: 'h_uarm' },
    { name: 'farmF', parent: 'uarmF', x: 0, y: 24, tex: 'h_farm' },
    { name: 'weapon', parent: 'farmF', x: 0, y: 26, tex: 'h_blade' },
  ],
  order: ['uarmB', 'farmB', 'thighB', 'shinB', 'thighF', 'shinF', 'torso', 'head', 'weapon', 'uarmF', 'farmF'],
  pose(state, t, clock): PoseOut {
    const b = Math.sin(clock * 1.9);
    const fx: Fx = { heads: { head: 'h_head_idle' } };
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.25;
        const s = Math.sin(ph);
        const c = Math.cos(ph);
        return {
          pose: {
            hipY: 4 - Math.abs(s) * 3, torso: 16 + Math.sin(ph * 2) * 4, head: -10 + Math.sin(ph * 2 + 1) * 6,
            thighF: -26 * s, shinF: 14 + 28 * pos(-c), thighB: 26 * s, shinB: 14 + 28 * pos(c),
            uarmF: -24 + 10 * s, farmF: -40, weapon: 50, uarmB: -50 - 10 * s, farmB: -30,
          },
          fx,
        };
      }
      case 'windup':
        return { pose: keys(t, [[0, { ...H_IDLE, ...H_STANCE, torso: 0, head: -12, uarmF: 120, farmF: 30, weapon: 50, uarmB: -40, farmB: -40 }], [1, { ...H_IDLE, ...H_STANCE, hipY: 1, torso: -10, head: -16, uarmF: 165, farmF: 20, weapon: 45, uarmB: -60, farmB: -40 }]]), fx: { heads: { head: 'h_head_atk' } }, snap: 0.5 };
      case 'attack':
        return {
          pose: keys(t, [
            [0, { ...H_IDLE, hipY: 8, torso: 30, head: 10, thighF: -40, shinF: 40, thighB: 30, shinB: 15, uarmF: -80, farmF: -20, weapon: 100, uarmB: 30, farmB: -20 }],
            [1, { ...H_IDLE, hipY: 9, torso: 34, head: 12, thighF: -40, shinF: 40, thighB: 30, shinB: 15, uarmF: -40, farmF: -30, weapon: 110, uarmB: 40, farmB: -20 }],
          ]),
          fx: { heads: { head: 'h_head_atk' } },
          snap: 0.6,
        };
      case 'hurt':
        return { pose: { ...H_IDLE, torso: -15, head: -22, uarmF: 30, farmF: -10, weapon: 70, uarmB: 40, farmB: -10 }, fx: { heads: { head: 'h_head_hurt' } }, snap: 0.7 };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...H_IDLE, torso: -15, head: -22, uarmF: 30, uarmB: 40 }],
            [1, { hipY: 34, hipR: 70, torso: 30, head: 30, thighF: -80, shinF: 90, thighB: -40, shinB: 80, uarmF: -100, farmF: -10, weapon: 60, uarmB: -80, farmB: -10 }],
          ]),
          fx: { heads: { head: 'h_head_hurt' } },
        };
      default:
        return { pose: { ...H_IDLE, hipY: 3 + b, torso: 8 + b * 2, head: -6 + b * 3, uarmF: -10 + b * 4 }, fx };
    }
  },
};

// --------------------------------------------------------------------------------- Cursed Archer
const A_IDLE: Pose = { hipY: 0, robe: 4, head: 0, shinF: -8, shinB: 8, uarmF: -20, farmF: -20, bow: 10, uarmB: 10, farmB: -10 };
const A_AIM: Pose = { ...A_IDLE, robe: -4, head: -2, shinF: -14, shinB: 12, uarmF: -86, farmF: -4, bow: 90, uarmB: -72, farmB: -70 };

export const ARCHER_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -32 },
    { name: 'shinB', parent: 'hip', x: -4, y: 10, tex: 'a_shin', back: true },
    { name: 'shinF', parent: 'hip', x: 4, y: 10, tex: 'a_shin' },
    { name: 'robe', parent: 'hip', x: 0, y: 0, tex: 'a_robe' },
    { name: 'uarmB', parent: 'robe', x: -4, y: -40, tex: 'a_uarm', back: true },
    { name: 'farmB', parent: 'uarmB', x: 0, y: 22, tex: 'a_farm', back: true },
    { name: 'head', parent: 'robe', x: 2, y: -46, tex: 'a_head_idle' },
    { name: 'uarmF', parent: 'robe', x: 6, y: -40, tex: 'a_uarm' },
    { name: 'farmF', parent: 'uarmF', x: 0, y: 22, tex: 'a_farm' },
    { name: 'bow', parent: 'farmF', x: 0, y: 23, tex: 'a_bow' },
    { name: 'arrow', parent: 'bow', x: 0, y: 0, tex: 'a_arrow' },
  ],
  order: ['uarmB', 'farmB', 'shinB', 'shinF', 'robe', 'head', 'bow', 'arrow', 'uarmF', 'farmF'],
  pose(state, t, clock): PoseOut {
    const b = Math.sin(clock * 2.1);
    const rest: Fx = { heads: { head: 'a_head_idle', bow: 'a_bow' }, show: { arrow: false } };
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.6;
        const s = Math.sin(ph);
        return { pose: { ...A_IDLE, hipY: -Math.abs(s) * 3, robe: 8, shinF: -24 * s, shinB: 24 * s, uarmB: 20 * s, uarmF: -20 - 6 * s }, fx: rest };
      }
      case 'windup': {
        const drawn = t > 0.3;
        return {
          pose: keys(t, [[0, { ...A_IDLE, uarmF: -60, farmF: -20, bow: 70 }], [0.34, A_AIM], [1, { ...A_AIM, robe: -6, uarmB: -76, farmB: -80 }]]),
          fx: { heads: { head: 'a_head_aim', bow: drawn ? 'a_bow_drawn' : 'a_bow' }, show: { arrow: drawn } },
          snap: 0.5,
        };
      }
      case 'attack':
        return { pose: { ...A_AIM, robe: -10, head: -6, uarmB: -30, farmB: 10 }, fx: { heads: { head: 'a_head_aim', bow: 'a_bow' }, show: { arrow: false } }, snap: 0.8 };
      case 'hurt':
        return { pose: { ...A_IDLE, robe: -14, head: -16, uarmF: 20, uarmB: 30 }, fx: { ...rest, heads: { head: 'a_head_hurt', bow: 'a_bow' } }, snap: 0.7 };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...A_IDLE, robe: -14, head: -16 }],
            [1, { hipY: 24, hipR: -80, robe: -6, head: -10, shinF: 10, shinB: 20, uarmF: 120, farmF: -20, bow: 40, uarmB: 140, farmB: -10 }],
          ]),
          fx: { ...rest, heads: { head: 'a_head_hurt', bow: 'a_bow' } },
        };
      default:
        return { pose: { ...A_IDLE, robe: 4 + b * 1.5, head: b * 2, hipY: b }, fx: rest };
    }
  },
};
