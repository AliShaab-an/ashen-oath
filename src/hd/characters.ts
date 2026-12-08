import { keys, mix, type Fx, type Pose, type PoseOut, type RigCtx, type RigSpec } from './rig';

/**
 * HD style test rigs: Rakan, the Sand Husk and the Cursed Archer. Angles in degrees; limbs point
 * down when 0, + swings them backward (the rig faces right; the puppet mirrors it). Hip offsets in
 * HD px (4 per world px): hipY + moves the hip down, hipR rotates the whole body round the hip.
 */
const TAU = Math.PI * 2;
const pos = (v: number): number => Math.max(0, v);

// ------------------------------------------------------------------------------------------ Rakan
const R_IDLE: Pose = {
  hipY: 2,
  torso: 4,
  head: -2,
  cape: 8,
  tails: 10,
  thighF: -16,
  shinF: 14,
  thighB: 14,
  shinB: 8,
  uarmF: -18,
  farmF: -62,
  weapon: 50,
  uarmB: 18,
  farmB: -24,
};
const R_STANCE: Pose = { thighF: -28, shinF: 22, thighB: 24, shinB: 10 };
const R_AIRLEGS: Pose = { thighF: -60, shinF: 75, thighB: 15, shinB: 45 };

function rakanAttack(state: string, t: number): [Pose, Fx] {
  const smear = (from: number, to: number, flip = false, s = 1.35): Fx => {
    const on = t >= from && t <= to;
    return {
      show: { smear: on },
      alpha: { smear: on ? 1 - ((t - from) / (to - from)) * 0.6 : 0 },
      scale: { smear: [s, flip ? -s : s] },
      heads: { head: t < 0.95 ? 'r_head_shout' : 'r_head_idle' },
    };
  };
  if (state === 'attack2') {
    const p = keys(t, [
      [
        0,
        {
          ...R_IDLE,
          ...R_STANCE,
          hipY: 5,
          torso: 10,
          uarmF: -10,
          farmF: -10,
          weapon: 160,
          uarmB: 20,
          farmB: -40,
          cape: 14,
        },
      ],
      [
        0.34,
        {
          ...R_IDLE,
          ...R_STANCE,
          hipY: 2,
          torso: -6,
          head: -8,
          uarmF: -165,
          farmF: 0,
          weapon: 90,
          uarmB: 40,
          farmB: -20,
          cape: 30,
        },
      ],
      [
        0.67,
        {
          ...R_IDLE,
          ...R_STANCE,
          torso: -8,
          head: -6,
          uarmF: -175,
          farmF: 25,
          weapon: 60,
          uarmB: 30,
          farmB: -30,
          cape: 26,
        },
      ],
      [1, { ...R_IDLE }],
    ]);
    return [{ ...p, smear: -10 }, smear(0.2, 0.7, true)];
  }
  if (state === 'attack3' || state === 'maul') {
    const p = keys(t, [
      [
        0,
        {
          ...R_IDLE,
          hipY: -2,
          torso: -14,
          head: -8,
          thighF: -20,
          shinF: 10,
          thighB: 20,
          shinB: 5,
          uarmF: 175,
          farmF: 10,
          weapon: 80,
          uarmB: 160,
          farmB: 10,
          cape: 4,
        },
      ],
      [
        0.25,
        {
          ...R_IDLE,
          hipY: -4,
          torso: -16,
          head: -10,
          thighF: -20,
          shinF: 10,
          thighB: 20,
          shinB: 5,
          uarmF: 180,
          farmF: 15,
          weapon: 70,
          uarmB: 165,
          farmB: 15,
          cape: 2,
        },
      ],
      [
        0.5,
        {
          ...R_IDLE,
          hipY: 12,
          torso: 26,
          head: 10,
          thighF: -55,
          shinF: 70,
          thighB: 35,
          shinB: 40,
          uarmF: -50,
          farmF: -30,
          weapon: 120,
          uarmB: -60,
          farmB: -20,
          cape: 50,
        },
      ],
      [
        0.75,
        {
          ...R_IDLE,
          hipY: 11,
          torso: 24,
          head: 8,
          thighF: -55,
          shinF: 70,
          thighB: 35,
          shinB: 40,
          uarmF: -45,
          farmF: -30,
          weapon: 120,
          uarmB: -50,
          farmB: -20,
          cape: 40,
        },
      ],
      [1, { ...R_IDLE }],
    ]);
    return [{ ...p, smear: 30 }, smear(0.3, 0.8, false, 1.55)];
  }
  // attack1 / airattack / throw / ash: a wide forward cut
  const air = state === 'airattack';
  const legs = air ? R_AIRLEGS : R_STANCE;
  const p = keys(t, [
    [
      0,
      {
        ...R_IDLE,
        ...legs,
        hipY: air ? 0 : 4,
        torso: -6,
        head: -4,
        uarmF: 150,
        farmF: 30,
        weapon: 60,
        uarmB: -30,
        farmB: -40,
        cape: 10,
      },
    ],
    [
      0.33,
      {
        ...R_IDLE,
        ...legs,
        hipY: air ? 0 : 6,
        torso: 14,
        head: 4,
        uarmF: -85,
        farmF: -10,
        weapon: 95,
        uarmB: 40,
        farmB: -20,
        cape: 30,
      },
    ],
    [
      0.67,
      {
        ...R_IDLE,
        ...legs,
        hipY: air ? 0 : 6,
        torso: 18,
        head: 6,
        uarmF: -40,
        farmF: -30,
        weapon: 110,
        uarmB: 45,
        farmB: -20,
        cape: 34,
      },
    ],
    [1, { ...R_IDLE, ...(air ? R_AIRLEGS : {}) }],
  ]);
  return [{ ...p, smear: 0 }, smear(0.22, 0.7)];
}

// ---------------------------------------------------------------- Rakan's gear (weapons, shield, gate)
const WEAPON_PART: Record<string, string> = {
  khopesh: 'r_khopesh',
  maul: 'r_maul',
  javelins: 'r_javelin',
  sayf: 'r_sayf',
};
/** States where Rakan just holds his weapon (the maul rests on his shoulder, the javelin stands up). */
const HOLD_STATES = new Set(['idle', 'run', 'jump', 'fall', 'land', 'hurt', 'hang', 'climb']);
const MAUL_HOLD: Pose = { uarmF: -30, farmF: -100, weapon: -32, uarmB: -10, farmB: -95 };
const JAV_HOLD: Pose = { uarmF: -8, farmF: -82, weapon: 8 };
const MAUL_POSES: Record<string, Pose> = {
  parry_maul: {
    ...R_IDLE,
    ...R_STANCE,
    hipY: 6,
    torso: -4,
    uarmF: -50,
    farmF: -60,
    weapon: 20,
    uarmB: -40,
    farmB: -70,
    cape: 16,
  },
  dash_maul: {
    hipY: 6,
    torso: 26,
    head: 8,
    thighF: -55,
    shinF: 35,
    thighB: 55,
    shinB: 35,
    uarmF: 40,
    farmF: -20,
    weapon: 140,
    uarmB: 50,
    farmB: -30,
    cape: 75,
    tails: 60,
  },
};
const JAV_POSES: Record<string, Pose> = {
  parry_jav: {
    ...R_IDLE,
    ...R_STANCE,
    hipY: 6,
    torso: -4,
    uarmF: -40,
    farmF: -60,
    weapon: 40,
    uarmB: -30,
    farmB: -60,
    cape: 16,
  },
  dash_jav: {
    hipY: 6,
    torso: 26,
    head: 6,
    thighF: -55,
    shinF: 35,
    thighB: 55,
    shinB: 35,
    uarmF: -60,
    farmF: -30,
    weapon: 90,
    uarmB: 50,
    farmB: -30,
    cape: 75,
    tails: 60,
  },
};

/** Javelin throw (4 frames): wind back overhead, hurl; the javelin leaves the hand on release. */
function javelinThrow(t: number): PoseOut {
  const pose = keys(t, [
    [
      0,
      {
        ...R_IDLE,
        ...R_STANCE,
        hipY: 4,
        torso: -12,
        head: -6,
        uarmF: 150,
        farmF: 40,
        weapon: 160,
        uarmB: -60,
        farmB: -30,
        cape: 10,
      },
    ],
    [
      0.4,
      {
        ...R_IDLE,
        ...R_STANCE,
        hipY: 6,
        torso: 18,
        head: 6,
        uarmF: -85,
        farmF: -10,
        weapon: 95,
        uarmB: 40,
        farmB: -20,
        cape: 34,
      },
    ],
    [1, { ...R_IDLE, ...JAV_HOLD }],
  ]);
  return {
    pose,
    fx: { show: { weapon: t < 0.3 || t >= 1 }, heads: { head: 'r_head_shout' } },
    snap: 0.5,
  };
}

/** A cast (ability): gather, then thrust the cursed hand forward; the ember glow swells. */
function castPose(t: number): PoseOut {
  const gather = t < 0.5;
  return {
    pose: {
      ...R_IDLE,
      ...R_STANCE,
      hipY: 5,
      torso: gather ? -10 : 16,
      head: gather ? -6 : 4,
      uarmF: gather ? 60 : -95,
      farmF: gather ? -120 : 0,
      weapon: 90,
      uarmB: gather ? -20 : 40,
      farmB: -30,
      cape: gather ? 10 : 34,
    },
    fx: {
      heads: { head: 'r_head_shout' },
      alpha: { glow: 0.9 },
      scale: { glow: gather ? [0.8, 0.8] : [1.2, 1.2] },
    },
    snap: 0.5,
  };
}

/** Forked Strike (Sayf special): draw back low, then a long lunge with the twin ember trail. */
function forkedStrike(lunge: boolean, clock: number): PoseOut {
  return {
    pose: lunge
      ? {
          ...R_IDLE,
          hipX: 10,
          hipY: 12,
          torso: 22,
          head: 10,
          thighF: -75,
          shinF: 40,
          thighB: 55,
          shinB: 8,
          uarmF: -88,
          farmF: 0,
          weapon: 90,
          uarmB: 60,
          farmB: -10,
          cape: 70,
          tails: 60,
          fork: 180,
        }
      : {
          ...R_IDLE,
          hipY: 10,
          torso: -8,
          head: -6,
          thighF: -45,
          shinF: 50,
          thighB: 30,
          shinB: 30,
          uarmF: 40,
          farmF: -110,
          weapon: 70,
          uarmB: -40,
          farmB: -40,
          cape: 20,
        },
    fx: {
      heads: { head: 'r_head_shout' },
      show: { fork: lunge },
      alpha: { fork: 0.85 + Math.sin(clock * 40) * 0.15 },
      scale: { fork: [1.25, 1.4] },
    },
    snap: 0.7,
  };
}

/** Ash Strike (6 frames): gather the curse at the shoulder, then a blazing punch. */
function ashStrike(t: number, clock: number): PoseOut {
  const pose = keys(t, [
    [
      0,
      {
        ...R_IDLE,
        ...R_STANCE,
        hipY: 8,
        torso: -12,
        head: -6,
        uarmF: 50,
        farmF: -125,
        uarmB: -30,
        farmB: -50,
        cape: 10,
      },
    ],
    [
      0.42,
      {
        ...R_IDLE,
        ...R_STANCE,
        hipY: 10,
        torso: -16,
        head: -8,
        uarmF: 60,
        farmF: -130,
        uarmB: -40,
        farmB: -50,
        cape: 6,
      },
    ],
    [
      0.6,
      {
        ...R_IDLE,
        hipX: 8,
        hipY: 10,
        torso: 20,
        head: 8,
        thighF: -60,
        shinF: 40,
        thighB: 45,
        shinB: 10,
        uarmF: -88,
        farmF: -4,
        uarmB: 60,
        farmB: -20,
        cape: 50,
        tails: 50,
      },
    ],
    [
      1,
      {
        ...R_IDLE,
        hipX: 6,
        hipY: 8,
        torso: 16,
        head: 6,
        thighF: -50,
        shinF: 36,
        thighB: 40,
        shinB: 10,
        uarmF: -80,
        farmF: -10,
        uarmB: 50,
        farmB: -20,
        cape: 40,
      },
    ],
  ]);
  const s = (t < 0.5 ? 0.35 + t * 0.6 : t < 0.8 ? 1.25 : 1.0) * (1 + Math.sin(clock * 34) * 0.07);
  return {
    pose,
    fx: {
      heads: { head: 'r_head_shout' },
      show: { weapon: false, blaze: true },
      scale: { blaze: [s, s], glow: [1.1, 1.1] },
      alpha: { glow: 0.85 },
    },
    snap: 0.5,
  };
}

/** Block (shield on the far forearm, raised in front; for the new World 1). */
const BLOCK: Pose = {
  ...R_IDLE,
  hipY: 10,
  torso: 8,
  head: 0,
  thighF: -42,
  shinF: 40,
  thighB: 30,
  shinB: 24,
  uarmB: -80,
  farmB: -12,
  uarmF: -10,
  farmF: -45,
  weapon: 70,
  cape: 20,
};

/** Great Gate (2-9): pull it free, carry it at chest height, heave it. Legs keep the base animation. */
function gatePose(
  base: PoseOut,
  carry: string,
  thrown: number,
  state: string,
  clock: number,
): PoseOut {
  const legs = (p: Pose): Pose => ({
    hipY: p.hipY ?? 0,
    thighF: p.thighF ?? 0,
    shinF: p.shinF ?? 0,
    thighB: p.thighB ?? 0,
    shinB: p.shinB ?? 0,
  });
  const fx: Fx = { ...base.fx, show: { ...base.fx?.show, weapon: false } };
  if (carry === 'pull') {
    const strain = Math.sin(clock * 22) * 2;
    return {
      pose: {
        ...R_IDLE,
        ...(state === 'run'
          ? legs(base.pose)
          : { hipY: 8, thighF: -50, shinF: 22, thighB: 32, shinB: 20 }),
        hipX: -8,
        hipR: -10,
        torso: -12 + strain,
        head: -6,
        uarmF: -82,
        farmF: -8,
        uarmB: -82,
        farmB: -8,
        cape: 30,
        tails: 30,
      },
      fx: { ...fx, heads: { ...fx.heads, head: 'r_head_shout' } },
    };
  }
  const hold: Pose = { uarmF: -80, farmF: -22, uarmB: -80, farmB: -22, torso: -6, head: -2 };
  const heave: Pose = { uarmF: -130, farmF: -10, uarmB: -130, farmB: -10, torso: 16, head: 6 };
  const arms = thrown < 1 ? mix(hold, heave, Math.sin(Math.min(1, thrown) * Math.PI)) : hold;
  return {
    pose: { ...base.pose, ...arms, ...legs(base.pose) },
    fx: thrown < 1 ? { ...fx, heads: { ...fx.heads, head: 'r_head_shout' } } : fx,
  };
}

/**
 * Rakan's pose: the khopesh moves (rakanBase) plus the gear. ctx: weapon (khopesh / maul / javelins /
 * sayf), mode (the player's mode), carry (Great Gate: none / pull / carry), gateThrow (0..1 after a
 * heave), tint (the weapon version's colour), block (1 = shield up).
 */
/** Climbing a ladder: hands reach up in turn, the feet follow, the weapon is slung. `phase` grows with the distance climbed. */
function ladderPose(phase: number): PoseOut {
  const s = Math.sin(phase * Math.PI);
  return {
    pose: {
      hipY: 6,
      hipX: -2,
      torso: -6,
      head: -10,
      uarmF: -150 + s * 28,
      farmF: -14,
      uarmB: -150 - s * 28,
      farmB: -14,
      thighF: -34 + s * 36,
      shinF: 44 - s * 18,
      thighB: -34 - s * 36,
      shinB: 44 + s * 18,
      cape: 12,
      tails: 14,
    },
    fx: { show: { weapon: false } },
  };
}

function rakanPose(state: string, t: number, clock: number, ctx: RigCtx): PoseOut {
  const weapon = String(ctx.weapon ?? 'khopesh');
  const mode = String(ctx.mode ?? '');
  let out: PoseOut;
  if (mode === 'ladder') out = ladderPose(Number(ctx.climbPhase ?? 0));
  else if (state === 'block' || ctx.block)
    out = { pose: BLOCK, fx: { show: { shield: true } }, snap: 0.6 };
  else if (state === 'ash') out = ashStrike(t, clock);
  else if (state === 'throw' && mode === 'cast') out = castPose(t);
  else if (state === 'throw') out = javelinThrow(t);
  else if (mode === 'special' && weapon === 'sayf') out = forkedStrike(t > 0, clock);
  else {
    out = rakanBase(state, t, clock);
    // the maul is longer than the khopesh: the slam stops at the floor
    if (state === 'maul' && (out.pose.weapon ?? 0) > 100)
      out = { ...out, pose: { ...out.pose, weapon: (out.pose.weapon ?? 0) - 14 } };
    const extra =
      weapon === 'maul' ? MAUL_POSES[state] : weapon === 'javelins' ? JAV_POSES[state] : undefined;
    if (extra) out = { ...out, pose: extra };
    else if (HOLD_STATES.has(state) && (weapon === 'maul' || weapon === 'javelins')) {
      const hold = weapon === 'maul' ? MAUL_HOLD : JAV_HOLD;
      // hanging and climbing keep both hands up; the weapon is slung, so only it changes
      out = {
        ...out,
        pose:
          state === 'hang' || state === 'climb'
            ? { ...out.pose, weapon: weapon === 'maul' ? 150 : 170 }
            : { ...out.pose, ...hold },
      };
    } else if (state.endsWith('_maul') || state.endsWith('_jav')) {
      // plunge: two hands on the haft
      out = { ...out, pose: { ...out.pose, uarmB: -10, farmB: 10 } };
    }
  }
  const carry = String(ctx.carry ?? 'none');
  const thrown = Number(ctx.gateThrow ?? 1);
  if (carry !== 'none' || thrown < 1) out = gatePose(out, carry, thrown, state, clock);
  const blink = clock % 3.4 < 0.12;
  const base: Fx = {
    heads: { head: blink ? 'r_head_blink' : 'r_head_idle' },
    show: { fork: false, blaze: false, shield: false },
    alpha: { glow: 0.45 + Math.sin(clock * 7) * 0.15 },
    scale: { glow: [0.55, 0.55] },
  };
  const f = out.fx ?? {};
  const tint = Number(ctx.tint ?? 0xffffff);
  out.fx = {
    heads: { ...base.heads, ...f.heads, weapon: WEAPON_PART[weapon] ?? 'r_khopesh' },
    // the old curse's ember glow on the arm is gone (the part stays so the rig keeps its structure)
    show: { ...base.show, ...f.show, glow: false },
    alpha: { ...base.alpha, ...f.alpha },
    scale: { ...base.scale, ...f.scale },
    tints: tint !== 0xffffff ? { weapon: tint } : undefined,
  };
  return out;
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
    { name: 'fork', parent: 'weapon', x: 78, y: 0, tex: 'r_fork' },
    { name: 'glow', parent: 'farmF', x: 0, y: 14, tex: 'r_glow', add: true },
    { name: 'blaze', parent: 'farmF', x: 0, y: 30, tex: 'r_blaze' },
    { name: 'shield', parent: 'farmB', x: 0, y: 24, tex: 'r_shield' },
  ],
  order: [
    'cape',
    'uarmB',
    'farmB',
    'thighB',
    'shinB',
    'thighF',
    'shinF',
    'torso',
    'tails',
    'head',
    'shield',
    'fork',
    'weapon',
    'uarmF',
    'farmF',
    'glow',
    'blaze',
  ],
  pose(state, t, clock, _frames, ctx): PoseOut {
    return rakanPose(state, t, clock, ctx);
  },
};

function rakanBase(state: string, t: number, clock: number): PoseOut {
  const blink = clock % 3.4 < 0.12;
  const fx: Fx = {
    heads: { head: blink ? 'r_head_blink' : 'r_head_idle' },
    show: { smear: false },
    alpha: { glow: 0.45 + Math.sin(clock * 7) * 0.15 },
    scale: { glow: [0.55, 0.55] },
  };
  const merge = (f: Fx): Fx => ({
    heads: { ...fx.heads, ...f.heads },
    show: { ...fx.show, ...f.show },
    alpha: { ...fx.alpha, ...f.alpha },
    scale: { ...fx.scale, ...f.scale },
  });
  const b = Math.sin(clock * 2.4);
  switch (state) {
    case 'idle':
      return {
        pose: {
          ...R_IDLE,
          hipY: 2 + b * 1.5,
          head: -2 + b,
          cape: 8 + b * 3,
          tails: 10 + b * 6,
          uarmB: 18 + b * 2,
        },
        fx,
      };
    case 'run': {
      const ph = clock * TAU * 1.8;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      return {
        pose: {
          hipY: 2 - Math.abs(c) * 4,
          torso: 12,
          head: -6,
          cape: 34 + s * 6,
          tails: 32 + s * 10,
          thighF: -42 * s,
          shinF: 16 + 50 * pos(-c),
          thighB: 42 * s,
          shinB: 16 + 50 * pos(c),
          uarmF: 18 - s * 10,
          farmF: -70,
          weapon: 45,
          uarmB: 40 * s + 4,
          farmB: -55,
        },
        fx,
      };
    }
    case 'jump':
      return {
        pose: {
          ...R_IDLE,
          ...R_AIRLEGS,
          hipY: 0,
          torso: 6,
          head: -4,
          cape: 40,
          tails: 34,
          uarmF: -40,
          farmF: -50,
          weapon: 50,
          uarmB: 50,
          farmB: -30,
        },
        fx,
      };
    case 'fall':
      return {
        pose: {
          ...R_IDLE,
          hipY: 0,
          thighF: -30,
          shinF: 40,
          thighB: 25,
          shinB: 55,
          torso: 2,
          cape: 120 + b * 8,
          tails: -25,
          uarmF: -80,
          farmF: -40,
          weapon: 60,
          uarmB: -130,
          farmB: -20,
        },
        fx,
      };
    case 'land':
      return {
        pose: mix(
          {
            ...R_IDLE,
            hipY: 12,
            torso: 16,
            thighF: -45,
            shinF: 70,
            thighB: 32,
            shinB: 52,
            cape: 30,
          },
          R_IDLE,
          t,
        ),
        fx,
        snap: 0.6,
      };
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
        pose: {
          hipY: 30,
          hipR: 360 * t,
          torso: 30,
          head: 20,
          cape: 60,
          tails: 40,
          thighF: -110,
          shinF: 140,
          thighB: -90,
          shinB: 140,
          uarmF: -60,
          farmF: -90,
          weapon: 90,
          uarmB: -60,
          farmB: -90,
        },
        fx,
        snap: 1,
      };
    case 'hurt':
      return {
        pose: {
          ...R_IDLE,
          hipY: 4,
          torso: -18,
          head: -14,
          uarmF: 30,
          farmF: -30,
          weapon: 70,
          uarmB: 50,
          farmB: -10,
          thighF: -20,
          shinF: 20,
          thighB: 20,
          shinB: 20,
          cape: 40,
          tails: 30,
        },
        fx: merge({ heads: { head: 'r_head_hurt' } }),
        snap: 0.7,
      };
    case 'death': {
      const fall = keys(t, [
        [
          0,
          {
            ...R_IDLE,
            hipY: 4,
            torso: -18,
            head: -14,
            uarmF: 30,
            farmF: -30,
            weapon: 70,
            uarmB: 50,
            thighF: -20,
            shinF: 30,
            thighB: 20,
            shinB: 30,
            cape: 40,
          },
        ],
        [
          0.45,
          {
            ...R_IDLE,
            hipY: 22,
            torso: -10,
            head: -10,
            uarmF: 60,
            farmF: -10,
            weapon: 90,
            uarmB: 70,
            thighF: -60,
            shinF: 100,
            thighB: -20,
            shinB: 100,
            cape: 30,
          },
        ],
        [
          1,
          {
            hipY: 54,
            hipR: -86,
            torso: -4,
            head: -6,
            uarmF: 100,
            farmF: -10,
            weapon: 90,
            uarmB: 120,
            farmB: -10,
            thighF: -10,
            shinF: 10,
            thighB: 6,
            shinB: 8,
            cape: 10,
            tails: 5,
          },
        ],
      ]);
      return { pose: fall, fx: merge({ heads: { head: 'r_head_hurt' } }) };
    }
    case 'parry':
    case 'parry_maul':
    case 'parry_jav':
      return {
        pose: {
          ...R_IDLE,
          ...R_STANCE,
          hipY: 5,
          torso: -4,
          head: -4,
          uarmF: -60,
          farmF: -80,
          weapon: 50,
          uarmB: 30,
          farmB: -40,
          cape: 16,
        },
        fx: merge({ heads: { head: 'r_head_shout' } }),
        snap: 0.6,
      };
    case 'plunge':
    case 'plunge_maul':
    case 'plunge_jav':
      return {
        pose: {
          ...R_IDLE,
          thighF: -70,
          shinF: 90,
          thighB: -40,
          shinB: 90,
          torso: 14,
          head: 8,
          uarmF: -10,
          farmF: 10,
          weapon: 90,
          uarmB: -120,
          farmB: -20,
          cape: 150,
          tails: -30,
        },
        fx: merge({ heads: { head: 'r_head_shout' } }),
      };
    case 'dash':
    case 'dash_maul':
    case 'dash_jav':
      return {
        pose: {
          hipY: 6,
          torso: 28,
          head: 8,
          thighF: -55,
          shinF: 35,
          thighB: 55,
          shinB: 35,
          uarmF: 50,
          farmF: -30,
          weapon: 20,
          uarmB: 50,
          farmB: -30,
          cape: 75,
          tails: 60,
        },
        fx: merge({ heads: { head: 'r_head_shout' } }),
        snap: 0.6,
      };
    case 'hang':
    case 'climb':
      return {
        pose: {
          hipY: 0,
          torso: 0,
          head: -10,
          uarmF: 175,
          farmF: 0,
          weapon: 60,
          uarmB: 170,
          farmB: 0,
          thighF: -10 + b * 4,
          shinF: 10,
          thighB: 10,
          shinB: 12,
          cape: 4,
          tails: 8,
        },
        fx,
      };
    default:
      return { pose: R_IDLE, fx };
  }
}

// -------------------------------------------------------------------------------------- Sand Husk
const H_IDLE: Pose = {
  hipY: 3,
  torso: 8,
  head: -6,
  thighF: -10,
  shinF: 12,
  thighB: 12,
  shinB: 8,
  uarmF: -10,
  farmF: -30,
  weapon: 40,
  uarmB: 10,
  farmB: -20,
};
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
  order: [
    'uarmB',
    'farmB',
    'thighB',
    'shinB',
    'thighF',
    'shinF',
    'torso',
    'head',
    'weapon',
    'uarmF',
    'farmF',
  ],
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
            hipY: 4 - Math.abs(s) * 3,
            torso: 16 + Math.sin(ph * 2) * 4,
            head: -10 + Math.sin(ph * 2 + 1) * 6,
            thighF: -26 * s,
            shinF: 14 + 28 * pos(-c),
            thighB: 26 * s,
            shinB: 14 + 28 * pos(c),
            uarmF: -24 + 10 * s,
            farmF: -40,
            weapon: 50,
            uarmB: -50 - 10 * s,
            farmB: -30,
          },
          fx,
        };
      }
      case 'windup':
        return {
          pose: keys(t, [
            [
              0,
              {
                ...H_IDLE,
                ...H_STANCE,
                torso: 0,
                head: -12,
                uarmF: 120,
                farmF: 30,
                weapon: 50,
                uarmB: -40,
                farmB: -40,
              },
            ],
            [
              1,
              {
                ...H_IDLE,
                ...H_STANCE,
                hipY: 1,
                torso: -10,
                head: -16,
                uarmF: 165,
                farmF: 20,
                weapon: 45,
                uarmB: -60,
                farmB: -40,
              },
            ],
          ]),
          fx: { heads: { head: 'h_head_atk' } },
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: keys(t, [
            [
              0,
              {
                ...H_IDLE,
                hipY: 8,
                torso: 30,
                head: 10,
                thighF: -40,
                shinF: 40,
                thighB: 30,
                shinB: 15,
                uarmF: -80,
                farmF: -20,
                weapon: 100,
                uarmB: 30,
                farmB: -20,
              },
            ],
            [
              1,
              {
                ...H_IDLE,
                hipY: 9,
                torso: 34,
                head: 12,
                thighF: -40,
                shinF: 40,
                thighB: 30,
                shinB: 15,
                uarmF: -40,
                farmF: -30,
                weapon: 110,
                uarmB: 40,
                farmB: -20,
              },
            ],
          ]),
          fx: { heads: { head: 'h_head_atk' } },
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: {
            ...H_IDLE,
            torso: -15,
            head: -22,
            uarmF: 30,
            farmF: -10,
            weapon: 70,
            uarmB: 40,
            farmB: -10,
          },
          fx: { heads: { head: 'h_head_hurt' } },
          snap: 0.7,
        };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...H_IDLE, torso: -15, head: -22, uarmF: 30, uarmB: 40 }],
            [
              1,
              {
                hipY: 34,
                hipR: 70,
                torso: 30,
                head: 30,
                thighF: -80,
                shinF: 90,
                thighB: -40,
                shinB: 80,
                uarmF: -100,
                farmF: -10,
                weapon: 60,
                uarmB: -80,
                farmB: -10,
              },
            ],
          ]),
          fx: { heads: { head: 'h_head_hurt' } },
        };
      default:
        return {
          pose: { ...H_IDLE, hipY: 3 + b, torso: 8 + b * 2, head: -6 + b * 3, uarmF: -10 + b * 4 },
          fx,
        };
    }
  },
};

// --------------------------------------------------------------------------------- Cursed Archer
const A_IDLE: Pose = {
  hipY: 0,
  robe: 4,
  head: 0,
  shinF: -8,
  shinB: 8,
  uarmF: -20,
  farmF: -20,
  bow: 10,
  uarmB: 10,
  farmB: -10,
};
const A_AIM: Pose = {
  ...A_IDLE,
  robe: -4,
  head: -2,
  shinF: -14,
  shinB: 12,
  uarmF: -86,
  farmF: -4,
  bow: 90,
  uarmB: -72,
  farmB: -70,
};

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
        return {
          pose: {
            ...A_IDLE,
            hipY: -Math.abs(s) * 3,
            robe: 8,
            shinF: -24 * s,
            shinB: 24 * s,
            uarmB: 20 * s,
            uarmF: -20 - 6 * s,
          },
          fx: rest,
        };
      }
      case 'windup': {
        const drawn = t > 0.3;
        return {
          pose: keys(t, [
            [0, { ...A_IDLE, uarmF: -60, farmF: -20, bow: 70 }],
            [0.34, A_AIM],
            [1, { ...A_AIM, robe: -6, uarmB: -76, farmB: -80 }],
          ]),
          fx: {
            heads: { head: 'a_head_aim', bow: drawn ? 'a_bow_drawn' : 'a_bow' },
            show: { arrow: drawn },
          },
          snap: 0.5,
        };
      }
      case 'attack':
        return {
          pose: { ...A_AIM, robe: -10, head: -6, uarmB: -30, farmB: 10 },
          fx: { heads: { head: 'a_head_aim', bow: 'a_bow' }, show: { arrow: false } },
          snap: 0.8,
        };
      case 'hurt':
        return {
          pose: { ...A_IDLE, robe: -14, head: -16, uarmF: 20, uarmB: 30 },
          fx: { ...rest, heads: { head: 'a_head_hurt', bow: 'a_bow' } },
          snap: 0.7,
        };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...A_IDLE, robe: -14, head: -16 }],
            [
              1,
              {
                hipY: 24,
                hipR: -80,
                robe: -6,
                head: -10,
                shinF: 10,
                shinB: 20,
                uarmF: 120,
                farmF: -20,
                bow: 40,
                uarmB: 140,
                farmB: -10,
              },
            ],
          ]),
          fx: { ...rest, heads: { head: 'a_head_hurt', bow: 'a_bow' } },
        };
      default:
        return { pose: { ...A_IDLE, robe: 4 + b * 1.5, head: b * 2, hipY: b }, fx: rest };
    }
  },
};

// ---------------------------------------------------------------------------------- Shieldbearer
// A stocky soldier behind a big bronze shield; the spear is in the back hand (unlike any other type).
const S_IDLE: Pose = {
  hipY: 3,
  torso: 4,
  head: 0,
  thighF: -14,
  shinF: 12,
  thighB: 14,
  shinB: 8,
  uarmF: -40,
  farmF: -50,
  shield: 90,
  uarmB: 10,
  farmB: -60,
  spear: -30,
};

export const SHIELD_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -48 },
    { name: 'thighB', parent: 'hip', x: -3, y: 0, tex: 's_thigh', back: true },
    { name: 'shinB', parent: 'thighB', x: 0, y: 22, tex: 's_shin', back: true },
    { name: 'thighF', parent: 'hip', x: 3, y: 0, tex: 's_thigh' },
    { name: 'shinF', parent: 'thighF', x: 0, y: 22, tex: 's_shin' },
    { name: 'torso', parent: 'hip', x: 0, y: 0, tex: 's_torso' },
    { name: 'uarmB', parent: 'torso', x: -8, y: -40, tex: 's_uarm', back: true },
    { name: 'farmB', parent: 'uarmB', x: 0, y: 24, tex: 's_farm', back: true },
    { name: 'spear', parent: 'farmB', x: 0, y: 24, tex: 's_spear' },
    { name: 'head', parent: 'torso', x: 2, y: -50, tex: 's_head_idle' },
    { name: 'uarmF', parent: 'torso', x: 8, y: -40, tex: 's_uarm' },
    { name: 'farmF', parent: 'uarmF', x: 0, y: 24, tex: 's_farm' },
    { name: 'shield', parent: 'farmF', x: 0, y: 24, tex: 's_shield' },
  ],
  order: [
    'spear',
    'uarmB',
    'farmB',
    'thighB',
    'shinB',
    'thighF',
    'shinF',
    'torso',
    'head',
    'uarmF',
    'farmF',
    'shield',
  ],
  pose(state, t, clock): PoseOut {
    const b = Math.sin(clock * 2);
    const fx = (head = 's_head_idle'): Fx => ({ heads: { head } });
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.5;
        const sn = Math.sin(ph);
        return {
          pose: {
            ...S_IDLE,
            hipY: 3 - Math.abs(sn) * 3,
            torso: 8,
            thighF: -24 * sn,
            shinF: 12 + 20 * pos(-Math.cos(ph)),
            thighB: 24 * sn,
            shinB: 12 + 20 * pos(Math.cos(ph)),
            shield: 90 + sn * 3,
          },
          fx: fx(),
        };
      }
      case 'windup':
        return {
          pose: {
            ...S_IDLE,
            torso: -6,
            head: -4,
            thighF: -26,
            shinF: 16,
            thighB: 22,
            shinB: 8,
            uarmB: 170,
            farmB: -30,
            spear: -150,
          },
          fx: fx('s_head_atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: {
            ...S_IDLE,
            hipY: 6,
            torso: 16,
            head: 6,
            thighF: -34,
            shinF: 30,
            thighB: 30,
            shinB: 10,
            uarmB: -80,
            farmB: -10,
            spear: 90,
            uarmF: -10,
            farmF: -40,
            shield: 50,
          },
          fx: fx('s_head_atk'),
          snap: 0.6,
        };
      case 'block':
        return {
          pose: {
            ...S_IDLE,
            hipY: 10,
            torso: 12,
            head: 8,
            thighF: -40,
            shinF: 50,
            thighB: 30,
            shinB: 30,
            uarmF: -60,
            farmF: -30,
            shield: 90,
          },
          fx: fx(),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: { ...S_IDLE, torso: -16, head: -14, shield: 70, uarmB: 30 },
          fx: fx('s_head_hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...S_IDLE, torso: -16, head: -14 }],
            [
              1,
              {
                ...S_IDLE,
                hipY: 42,
                hipR: -85,
                head: -10,
                shield: 20,
                uarmF: 60,
                farmF: -10,
                spear: 40,
                thighF: -10,
                shinF: 10,
                thighB: 10,
                shinB: 10,
              },
            ],
          ]),
          fx: fx('s_head_hurt'),
        };
      default:
        return { pose: { ...S_IDLE, hipY: 3 + b, head: b * 2 }, fx: fx() };
    }
  },
};

// ---------------------------------------------------------------------------------------- Tomb Bat
export const BAT_RIG: RigSpec = {
  scale: 0.33,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -40, tex: 'b_body' },
    { name: 'wingB', parent: 'hip', x: -2, y: -6, tex: 'b_wing', back: true },
    { name: 'head', parent: 'hip', x: 10, y: -8, tex: 'b_head_idle' },
    { name: 'wingF', parent: 'hip', x: 2, y: -6, tex: 'b_wing' },
  ],
  order: ['wingB', 'hip', 'head', 'wingF'],
  pose(state, t, clock): PoseOut {
    const ph = clock * TAU * (state === 'move' ? 3.4 : 2.8);
    const sn = Math.sin(ph);
    const fx = (head = 'b_head_idle'): Fx => ({ heads: { head } });
    switch (state) {
      case 'windup':
        return {
          pose: { hipY: -6, hipR: -16, head: -10, wingF: -40, wingB: -30 },
          fx: fx('b_head_atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: { hipY: 0, hipR: 28, head: 10, wingF: 140, wingB: 130 },
          fx: fx('b_head_atk'),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: { hipR: -30, head: -14, wingF: 120, wingB: 100 },
          fx: fx('b_head_hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: { hipY: 36 * t, hipR: 160 * t, head: 20, wingF: 160, wingB: 150 },
          fx: fx('b_head_hurt'),
        };
      default:
        return {
          pose: {
            hipY: -Math.cos(ph) * 4,
            hipR: 0,
            head: sn * 4,
            wingF: 30 + 70 * sn,
            wingB: 20 + 60 * Math.sin(ph + 0.35),
          },
          fx: fx(),
          snap: 1,
        };
    }
  },
};

// ---------------------------------------------------------------------------------- Desert Jackal
const J_IDLE: Pose = {
  hipY: 0,
  hipR: 0,
  head: -4,
  tail: -10,
  thighFF: -6,
  shinFF: 6,
  thighFB: 4,
  shinFB: 4,
  thighBF: 6,
  shinBF: -6,
  thighBB: -4,
  shinBB: -4,
};

export const JACKAL_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -46, tex: 'j_body' },
    { name: 'tail', parent: 'hip', x: -42, y: -8, tex: 'j_tail' },
    { name: 'thighBB', parent: 'hip', x: -30, y: 6, tex: 'j_thigh', back: true },
    { name: 'shinBB', parent: 'thighBB', x: 0, y: 20, tex: 'j_shin', back: true },
    { name: 'thighFB', parent: 'hip', x: 28, y: 6, tex: 'j_thigh', back: true },
    { name: 'shinFB', parent: 'thighFB', x: 0, y: 20, tex: 'j_shin', back: true },
    { name: 'head', parent: 'hip', x: 36, y: -8, tex: 'j_head_idle' },
    { name: 'thighBF', parent: 'hip', x: -26, y: 8, tex: 'j_thigh' },
    { name: 'shinBF', parent: 'thighBF', x: 0, y: 20, tex: 'j_shin' },
    { name: 'thighFF', parent: 'hip', x: 32, y: 8, tex: 'j_thigh' },
    { name: 'shinFF', parent: 'thighFF', x: 0, y: 20, tex: 'j_shin' },
  ],
  order: [
    'tail',
    'thighBB',
    'shinBB',
    'thighFB',
    'shinFB',
    'hip',
    'head',
    'thighBF',
    'shinBF',
    'thighFF',
    'shinFF',
  ],
  pose(state, t, clock): PoseOut {
    const b = Math.sin(clock * 3);
    const fx = (head = 'j_head_idle'): Fx => ({ heads: { head } });
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 2.6;
        const s1 = Math.sin(ph);
        const s2 = Math.sin(ph + 0.7);
        return {
          pose: {
            hipY: -Math.abs(s1) * 4,
            hipR: s1 * 4,
            head: Math.sin(ph + 1) * 6,
            tail: -24 + s1 * 6,
            thighFF: -40 * s1,
            shinFF: 10 + 24 * pos(Math.cos(ph)),
            thighFB: -40 * s2,
            shinFB: 10 + 24 * pos(Math.cos(ph + 0.7)),
            thighBF: 40 * s1,
            shinBF: -10 - 20 * pos(-Math.cos(ph)),
            thighBB: 40 * s2,
            shinBB: -10 - 20 * pos(-Math.cos(ph + 0.7)),
          },
          fx: fx(),
        };
      }
      case 'windup':
        return {
          pose: {
            ...J_IDLE,
            hipY: 8,
            hipR: 8,
            head: 14,
            tail: 10,
            thighFF: -24,
            shinFF: 40,
            thighFB: -20,
            shinFB: 36,
            thighBF: 34,
            shinBF: -40,
            thighBB: 30,
            shinBB: -36,
          },
          fx: fx('j_head_atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: {
            ...J_IDLE,
            hipY: -4,
            hipX: 12,
            hipR: -8,
            head: -12,
            tail: -30,
            thighFF: -70,
            shinFF: 10,
            thighFB: -60,
            shinFB: 10,
            thighBF: 55,
            shinBF: 0,
            thighBB: 50,
            shinBB: 0,
          },
          fx: fx('j_head_atk'),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: { ...J_IDLE, hipR: -12, head: -22, tail: 10 },
          fx: fx('j_head_hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...J_IDLE, hipR: -12, head: -22 }],
            [
              1,
              {
                ...J_IDLE,
                hipY: 34,
                hipR: -6,
                head: 24,
                tail: 20,
                thighFF: -70,
                shinFF: 0,
                thighFB: -50,
                thighBF: 70,
                thighBB: 50,
              },
            ],
          ]),
          fx: fx('j_head_hurt'),
        };
      default:
        return {
          pose: {
            ...J_IDLE,
            hipY: b * 1.2,
            head: -4 + b * 3,
            tail: -10 + Math.sin(clock * 9) * 10,
          },
          fx: fx(),
        };
    }
  },
};

// ------------------------------------------------------------------------------------- Sand Cobra
export const COBRA_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'coil', parent: 'root', x: 0, y: 0, tex: 'c_coil' },
    { name: 'n1', parent: 'root', x: 10, y: -12, tex: 'c_seg' },
    { name: 'n2', parent: 'n1', x: 0, y: -17, tex: 'c_belly' },
    { name: 'n3', parent: 'n2', x: 0, y: -17, tex: 'c_seg' },
    { name: 'head', parent: 'n3', x: 0, y: -18, tex: 'c_head_idle' },
  ],
  order: ['coil', 'n1', 'n2', 'n3', 'head'],
  pose(state, t, clock): PoseOut {
    const ph = clock * 2.6;
    const fx = (head = 'c_head_idle'): Fx => ({ heads: { head }, scale: { head: [1.3, 1.3] } });
    switch (state) {
      case 'move':
        return {
          pose: {
            n1: -6 + Math.sin(ph * 2) * 12,
            n2: 8 + Math.sin(ph * 2 + 1) * 12,
            n3: 6 + Math.sin(ph * 2 + 2) * 10,
            head: -4,
          },
          fx: fx(),
        };
      case 'windup':
        return { pose: { n1: -26, n2: -10, n3: 16, head: -4 }, fx: fx('c_head_flare'), snap: 0.5 };
      case 'attack':
        return { pose: { n1: 18, n2: 28, n3: 20, head: 8 }, fx: fx('c_head_atk'), snap: 0.6 };
      case 'hurt':
        return { pose: { n1: -30, n2: -12, n3: 0, head: -20 }, fx: fx('c_head_hurt'), snap: 0.7 };
      case 'death':
        return {
          pose: { n1: 80 * t, n2: 50 * t, n3: 30 * t, head: 20 * t },
          fx: fx('c_head_hurt'),
        };
      default:
        return {
          pose: {
            n1: -10 + Math.sin(ph) * 4,
            n2: 10 + Math.sin(ph + 1) * 5,
            n3: 10 + Math.sin(ph + 2) * 5,
            head: -6,
          },
          fx: fx(),
        };
    }
  },
};

// ---------------------------------------------------------------------------------- Dune Scorpion
const SC_IDLE: Pose = {
  hipY: 0,
  legs: 0,
  t1: -40,
  t2: 30,
  t3: 35,
  t4: 35,
  sting: 20,
  clawF: -4,
  clawB: -2,
};

export const SCORPION_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -24, tex: 'sc_body' },
    { name: 'legs', parent: 'hip', x: 0, y: 4, tex: 'sc_legs' },
    { name: 'clawB', parent: 'hip', x: 24, y: -2, tex: 'sc_claw', back: true },
    { name: 't1', parent: 'hip', x: -30, y: -6, tex: 'sc_tail' },
    { name: 't2', parent: 't1', x: 0, y: -15, tex: 'sc_tail' },
    { name: 't3', parent: 't2', x: 0, y: -15, tex: 'sc_tail' },
    { name: 't4', parent: 't3', x: 0, y: -15, tex: 'sc_tail' },
    { name: 'sting', parent: 't4', x: 0, y: -15, tex: 'sc_sting' },
    { name: 'clawF', parent: 'hip', x: 28, y: 4, tex: 'sc_claw' },
  ],
  order: ['clawB', 'legs', 'hip', 't1', 't2', 't3', 't4', 'sting', 'clawF'],
  pose(state, t, clock): PoseOut {
    return {
      ...scorpionPose(state, t, clock),
      fx: { scale: { clawF: [1.35, 1.35], clawB: [1.25, 1.25] } },
    };
  },
};

function scorpionPose(state: string, t: number, clock: number): PoseOut {
  {
    const b = Math.sin(clock * 2.2);
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 4;
        return {
          pose: {
            ...SC_IDLE,
            hipY: -Math.abs(Math.sin(ph)) * 2,
            legs: Math.sin(ph) * 6,
            t1: -40 + Math.sin(ph / 2) * 4,
            clawF: -4 + Math.sin(ph) * 6,
            clawB: Math.sin(ph + 1) * 6,
          },
        };
      }
      case 'windup':
        return {
          pose: { ...SC_IDLE, t1: -58, t2: 18, t3: 30, t4: 50, sting: 44, clawF: -24, clawB: -20 },
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: {
            ...SC_IDLE,
            hipY: 2,
            t1: -8,
            t2: 50,
            t3: 52,
            t4: 50,
            sting: 30,
            clawF: -10,
            clawB: -8,
          },
          snap: 0.6,
        };
      case 'hurt':
        return { pose: { ...SC_IDLE, hipR: -10, t1: -30, t2: 20 }, snap: 0.7 };
      case 'death':
        return {
          pose: {
            ...SC_IDLE,
            hipY: -6 * t,
            hipR: 170 * t,
            t1: -10,
            t2: 10,
            t3: 10,
            t4: 10,
            legs: 20,
          },
        };
      default:
        return { pose: { ...SC_IDLE, t1: -40 + b * 3, t4: 35 + b * 6, clawF: -4 + b * 3 } };
    }
  }
}

// ---------------------------------------------------------------------------------- Carrion Swarm
/**
 * A carrion vulture. Its own pose language (not the bat's fast flapping): it glides on wide, slow
 * wingbeats and banks; the wind-up rears back with talons forward; the attack is a folded-wing dive,
 * talons first.
 */
export const VULTURE_RIG: RigSpec = {
  scale: 0.3,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -40, tex: 'v_body' },
    { name: 'wingB', parent: 'hip', x: -4, y: -8, tex: 'v_wing', back: true },
    { name: 'tail', parent: 'hip', x: -24, y: 0, tex: 'v_tail' },
    { name: 'legB', parent: 'hip', x: -2, y: 8, tex: 'v_leg', back: true },
    { name: 'legF', parent: 'hip', x: 6, y: 8, tex: 'v_leg' },
    { name: 'head', parent: 'hip', x: 24, y: -8, tex: 'v_head_idle' },
    { name: 'wingF', parent: 'hip', x: 2, y: -8, tex: 'v_wing' },
  ],
  order: ['wingB', 'tail', 'legB', 'hip', 'legF', 'wingF', 'head'],
  pose(state, t, clock): PoseOut {
    const fx = (head = 'v_head_idle'): Fx => ({ heads: { head } });
    switch (state) {
      case 'windup': {
        // rear back and up, wings raised high behind, talons thrust forward: the tell
        const sh = Math.sin(clock * 30) * 2;
        return {
          pose: {
            hipY: -10,
            hipR: -26,
            head: 14 + sh,
            tail: 20,
            wingF: 46,
            wingB: 56,
            legF: -70,
            legB: -55,
          },
          fx: fx('v_head_atk'),
          snap: 0.45,
        };
      }
      case 'attack':
        // the dive: pitched down, wings folded back, talons first
        return {
          pose: {
            hipY: 4,
            hipR: 38,
            head: -20,
            tail: -16,
            wingF: 118,
            wingB: 126,
            legF: -96,
            legB: -86,
          },
          fx: fx('v_head_atk'),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: { hipR: -36, head: 26, tail: 30, wingF: -40, wingB: -30, legF: 30, legB: 40 },
          fx: fx('v_head_hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: {
            hipY: 34 * t,
            hipR: -120 * t,
            head: 30,
            tail: 20,
            wingF: -60 + 40 * t,
            wingB: -50,
            legF: 50,
            legB: 60,
          },
          fx: fx('v_head_hurt'),
        };
      default: {
        // glide: a slow, wide beat (about one a second) and a lazy bank; the head scans below
        const ph = clock * Math.PI * 2 * (state === 'move' ? 1.1 : 0.85);
        const beat = Math.sin(ph);
        return {
          pose: {
            hipY: -beat * 3,
            hipR: Math.sin(clock * 0.9) * 6,
            head: 8 + Math.sin(clock * 1.7) * 6,
            tail: Math.sin(clock * 0.9) * 8,
            wingF: -18 + beat * 16,
            wingB: -8 + Math.sin(ph + 0.4) * 14,
            legF: 40,
            legB: 48,
          },
          fx: fx(),
          snap: 1,
        };
      }
    }
  },
};
