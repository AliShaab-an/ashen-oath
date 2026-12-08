import {
  keys,
  type BoneDef,
  type Fx,
  type Pose,
  type PoseOut,
  type RigCtx,
  type RigSpec,
} from './rig';

/**
 * World 2 rigs (docs/ART_STYLE.md): the Pact's soldiers, the Gatekeeper and the Stone-Helm Champion.
 * Angles in degrees; limbs point down at 0, negative swings them forward (the rig faces right). A
 * weapon's world angle is 0 = pointing forward, -90 = up, +90 = down (see `aim`).
 */
const TAU = Math.PI * 2;
const pos = (v: number): number => Math.max(0, v);

/** Make `weapon` (child of the front forearm) point at a world angle, whatever the arm does. */
function aim(
  p: Pose,
  world: number,
  bone = 'weapon',
  arm: [string, string] = ['uarmF', 'farmF'],
): Pose {
  p[bone] = world - (p.hipR ?? 0) - (p.torso ?? 0) - (p[arm[0]] ?? 0) - (p[arm[1]] ?? 0);
  return p;
}

interface HumanoidOpts {
  scale: number;
  /** the head part when it is not `<p>_head_idle` */
  headTex?: string;
  /** torso-space offsets: head, front and back shoulder */
  head?: [number, number];
  shoulderF?: [number, number];
  shoulderB?: [number, number];
  extra?: BoneDef[];
  /** draw order, after the torso (the head, weapons and front arm come from here) */
  after: string[];
  /** extra bones drawn before the legs (cape, back-hand items) */
  before?: string[];
}

/** The shared skeleton of the Pact's humanoids (hip 46 HD px up, thigh 22, shin to the boot). */
function humanoid(p: string, o: HumanoidOpts, pose: RigSpec['pose']): RigSpec {
  const h = o.head ?? [4, -48];
  const sf = o.shoulderF ?? [10, -40];
  const sb = o.shoulderB ?? [-6, -40];
  return {
    scale: o.scale,
    bones: [
      { name: 'root', x: 0, y: 0 },
      { name: 'hip', parent: 'root', x: 0, y: -46 },
      { name: 'thighB', parent: 'hip', x: -2, y: 0, tex: `${p}_thigh`, back: true },
      { name: 'shinB', parent: 'thighB', x: 0, y: 22, tex: `${p}_shin`, back: true },
      { name: 'thighF', parent: 'hip', x: 3, y: 0, tex: `${p}_thigh` },
      { name: 'shinF', parent: 'thighF', x: 0, y: 22, tex: `${p}_shin` },
      { name: 'torso', parent: 'hip', x: 0, y: 0, tex: `${p}_torso` },
      { name: 'uarmB', parent: 'torso', x: sb[0], y: sb[1], tex: `${p}_uarm`, back: true },
      { name: 'farmB', parent: 'uarmB', x: 0, y: 24, tex: `${p}_farm`, back: true },
      { name: 'head', parent: 'torso', x: h[0], y: h[1], tex: o.headTex ?? `${p}_head_idle` },
      { name: 'uarmF', parent: 'torso', x: sf[0], y: sf[1], tex: `${p}_uarm` },
      { name: 'farmF', parent: 'uarmF', x: 0, y: 24, tex: `${p}_farm` },
      ...(o.extra ?? []),
    ],
    order: [
      ...(o.before ?? []),
      'uarmB',
      'farmB',
      'thighB',
      'shinB',
      'thighF',
      'shinF',
      'torso',
      'head',
      ...o.after,
      'uarmF',
      'farmF',
    ],
    pose,
  };
}

/** Keep a shield (a child of the back forearm) upright whatever the arm does. */
function shieldUp(fn: RigSpec['pose']): RigSpec['pose'] {
  return (state, t, clock, frames, ctx) => {
    const o = fn(state, t, clock, frames, ctx);
    const p = o.pose;
    return {
      ...o,
      pose: { ...p, shield: -((p.hipR ?? 0) + (p.torso ?? 0) + (p.uarmB ?? 0) + (p.farmB ?? 0)) },
      fx: { ...o.fx, scale: { ...o.fx?.scale, shield: [0.8, 0.8] } },
    };
  };
}

/** Legs of a walk cycle (phase in radians): amp = thigh swing, knee = how far the shin folds. */
function walk(ph: number, amp: number, knee = 30, base = 14): Pose {
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  return {
    thighF: -amp * s,
    shinF: base + knee * pos(-c),
    thighB: amp * s,
    shinB: base + knee * pos(c),
  };
}

const heads = (p: string, mode: 'idle' | 'atk' | 'hurt' = 'idle', bone = 'head'): Fx => ({
  heads: { [bone]: `${p}_head_${mode}` },
});

/** Hit reaction: recoil from a base pose. */
function recoil(base: Pose, extra: Pose = {}): Pose {
  return { ...base, torso: (base.torso ?? 0) - 22, head: (base.head ?? 0) - 18, ...extra };
}

/** A fall backwards: from the recoil to flat on the back. `arms` = the pose of the limbs on the ground. */
function fall(t: number, from: Pose, arms: Pose): Pose {
  return keys(t, [
    [0, recoil(from)],
    [
      1,
      {
        hipY: 34,
        hipR: -80,
        torso: -10,
        head: -14,
        thighF: -70,
        shinF: 80,
        thighB: -30,
        shinB: 70,
        ...arms,
      },
    ],
  ]);
}

// ------------------------------------------------------------------------------------------ Pact Raider
const RD_IDLE: Pose = {
  hipY: 8,
  torso: 16,
  head: -10,
  thighF: -26,
  shinF: 24,
  thighB: 22,
  shinB: 16,
  uarmF: -38,
  farmF: -32,
  uarmB: -20,
  farmB: -46,
};

/**
 * Agile and hunched: a low prowl, claws hanging forward; a double claw swipe from a wind-up that
 * coils back; a back-flip dodge. (The Wall and the camp raiders all look like this.)
 */
export const RAIDER_RIG: RigSpec = humanoid(
  'pr',
  { scale: 0.235, head: [18, -44], shoulderF: [12, -38], shoulderB: [-4, -38], after: [] },
  (state, t, clock): PoseOut => {
    const b = Math.sin(clock * 3.2);
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 2.1;
        const s = Math.sin(ph);
        return {
          pose: {
            hipY: 6 - Math.abs(Math.cos(ph)) * 5,
            torso: 28,
            head: -22,
            ...walk(ph, 46, 46, 18),
            uarmF: -60 - 30 * s,
            farmF: -40,
            uarmB: -60 + 30 * s,
            farmB: -40,
          },
          fx: heads('pr'),
        };
      }
      case 'windup':
        return {
          pose: keys(t, [
            [0, { ...RD_IDLE, hipY: 12, torso: 10, uarmF: 20, farmF: -30, uarmB: 30, farmB: -40 }],
            [
              1,
              {
                ...RD_IDLE,
                hipY: 16,
                torso: -6,
                head: -4,
                thighF: -34,
                shinF: 40,
                uarmF: 70,
                farmF: -20,
                uarmB: 80,
                farmB: -20,
              },
            ],
          ]),
          fx: heads('pr', 'atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: keys(t, [
            [
              0,
              {
                ...RD_IDLE,
                hipX: 10,
                hipY: 12,
                torso: 36,
                head: -14,
                thighF: -50,
                shinF: 40,
                thighB: 34,
                shinB: 10,
                uarmF: -100,
                farmF: -10,
                uarmB: -90,
                farmB: -20,
              },
            ],
            [
              1,
              {
                ...RD_IDLE,
                hipX: 18,
                hipY: 14,
                torso: 42,
                head: -16,
                thighF: -52,
                shinF: 44,
                thighB: 36,
                shinB: 10,
                uarmF: -60,
                farmF: -50,
                uarmB: -50,
                farmB: -60,
              },
            ],
          ]),
          fx: heads('pr', 'atk'),
          snap: 0.6,
        };
      case 'dodge':
        return {
          pose: {
            hipY: -26 * Math.sin(Math.PI * t) - 6,
            hipX: -14 * Math.sin(Math.PI * t),
            hipR: -330 * t,
            torso: 8,
            head: -4,
            thighF: -100,
            shinF: 110,
            thighB: -90,
            shinB: 110,
            uarmF: -110,
            farmF: -80,
            uarmB: -100,
            farmB: -80,
          },
          fx: heads('pr', 'atk'),
          snap: 1,
        };
      case 'hurt':
        return {
          pose: recoil(RD_IDLE, { uarmF: 20, farmF: -20, uarmB: 30 }),
          fx: heads('pr', 'hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: fall(t, RD_IDLE, { uarmF: -100, farmF: 0, uarmB: -90, farmB: 0 }),
          fx: heads('pr', 'hurt'),
        };
      default:
        return {
          pose: {
            ...RD_IDLE,
            hipY: 8 + b * 1.4,
            torso: 16 + b * 2,
            head: -10 + b * 3,
            farmF: -32 + b * 8,
            farmB: -46 - b * 8,
          },
          fx: heads('pr'),
        };
    }
  },
);

// ------------------------------------------------------------------------------------------ Spear Guard
const SG_IDLE: Pose = {
  hipY: 2,
  torso: 2,
  head: 0,
  thighF: -14,
  shinF: 12,
  thighB: 14,
  shinB: 8,
  uarmF: -14,
  farmF: -34,
  uarmB: -40,
  farmB: -50,
};
const SG_STANCE: Pose = { thighF: -34, shinF: 22, thighB: 30, shinB: 12 };
const spearUp = (p: Pose, world = -86): Pose => aim(p, world);

/** A long-reach soldier: the spear stands at his side, levels for a braced thrust, crosses upright to block. */
export const SPEAR_GUARD_RIG: RigSpec = humanoid(
  'sg',
  {
    scale: 0.235,
    extra: [{ name: 'weapon', parent: 'farmF', x: 0, y: 26, tex: 'sg_spear' }],
    after: ['weapon'],
  },
  (state, t, clock): PoseOut => {
    const b = Math.sin(clock * 1.8);
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.1;
        return {
          pose: spearUp(
            { ...SG_IDLE, hipY: 2 - Math.abs(Math.sin(ph)) * 2, ...walk(ph, 22, 22, 10) },
            -70,
          ),
          fx: heads('sg'),
        };
      }
      case 'windup':
        return {
          pose: keys(t, [
            [
              0,
              aim(
                {
                  ...SG_IDLE,
                  ...SG_STANCE,
                  torso: 0,
                  uarmF: 0,
                  farmF: -50,
                  uarmB: -30,
                  farmB: -70,
                },
                -30,
              ),
            ],
            [
              1,
              aim(
                {
                  ...SG_IDLE,
                  ...SG_STANCE,
                  hipY: 4,
                  hipX: -6,
                  torso: -12,
                  head: -4,
                  uarmF: 50,
                  farmF: -60,
                  uarmB: 10,
                  farmB: -90,
                },
                -8,
              ),
            ],
          ]),
          fx: heads('sg', 'atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: keys(t, [
            [
              0,
              aim(
                {
                  ...SG_IDLE,
                  ...SG_STANCE,
                  hipX: 8,
                  hipY: 6,
                  torso: 14,
                  head: 4,
                  thighF: -44,
                  shinF: 30,
                  uarmF: -60,
                  farmF: -20,
                  uarmB: -70,
                  farmB: -40,
                },
                2,
              ),
            ],
            [
              1,
              aim(
                {
                  ...SG_IDLE,
                  ...SG_STANCE,
                  hipX: 14,
                  hipY: 6,
                  torso: 18,
                  head: 6,
                  thighF: -46,
                  shinF: 30,
                  uarmF: -86,
                  farmF: -4,
                  uarmB: -80,
                  farmB: -20,
                },
                0,
              ),
            ],
          ]),
          fx: heads('sg', 'atk'),
          snap: 0.6,
        };
      case 'block':
        return {
          pose: spearUp(
            {
              ...SG_IDLE,
              ...SG_STANCE,
              hipY: 5,
              torso: 6,
              uarmF: -50,
              farmF: -70,
              uarmB: -60,
              farmB: -60,
            },
            -80,
          ),
          fx: heads('sg'),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: spearUp(recoil(SG_IDLE, { uarmF: 10, farmF: -20 }), -60),
          fx: heads('sg', 'hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: aim(
            fall(t, SG_IDLE, { uarmF: -100, farmF: -10, uarmB: -90, farmB: -10 }),
            40 * t - 30,
          ),
          fx: heads('sg', 'hurt'),
        };
      default:
        return {
          pose: spearUp({ ...SG_IDLE, hipY: 2 + b * 0.8, head: b * 2, farmB: -50 + b * 4 }),
          fx: heads('sg'),
        };
    }
  },
);

// ------------------------------------------------------------------------------------------ Wall Archer
const WA_IDLE: Pose = {
  hipY: 1,
  torso: 8,
  head: 4,
  thighF: -10,
  shinF: 8,
  thighB: 12,
  shinB: 6,
  uarmF: -12,
  farmF: -30,
  uarmB: 16,
  farmB: -26,
};

/** On the parapet: he leans over the wall, raises the bow to lob, and re-nocks between the three shots. */
export const WALL_ARCHER_RIG: RigSpec = humanoid(
  'wa',
  {
    scale: 0.235,
    extra: [{ name: 'bow', parent: 'farmF', x: 0, y: 24, tex: 'wa_bow' }],
    after: ['bow'],
  },
  (state, t, clock): PoseOut => {
    const b = Math.sin(clock * 1.7);
    const rest = (extra: Fx = {}): Fx => ({
      heads: { head: 'wa_head_idle', bow: 'wa_bow', ...extra.heads },
    });
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.3;
        return {
          pose: {
            ...WA_IDLE,
            hipY: -Math.abs(Math.sin(ph)) * 2,
            ...walk(ph, 24, 24, 8),
            torso: 12,
          },
          fx: rest(),
        };
      }
      case 'windup': {
        // lean over the wall, lift the bow high toward the target, then draw
        const drawn = t > 0.45;
        const pose = keys(t, [
          [
            0,
            aim(
              { ...WA_IDLE, torso: 4, uarmF: -20, farmF: -40, uarmB: 10, farmB: -30 },
              -10,
              'bow',
            ),
          ],
          [
            1,
            aim(
              {
                ...WA_IDLE,
                hipY: 2,
                torso: -8,
                head: -10,
                uarmF: -100,
                farmF: -30,
                uarmB: -90,
                farmB: -40,
              },
              -34,
              'bow',
            ),
          ],
        ]);
        return {
          pose,
          fx: {
            heads: {
              head: drawn ? 'wa_head_aim' : 'wa_head_idle',
              bow: drawn ? 'wa_bow_drawn' : 'wa_bow',
            },
          },
          snap: 0.5,
        };
      }
      case 'attack': {
        // three quick loose-and-re-nock beats (170 ms apart in the game)
        const beat = (clock * 1000) % 170;
        const drawn = beat < 105;
        const kick = drawn ? 0 : 1;
        return {
          pose: aim(
            {
              ...WA_IDLE,
              hipY: 2,
              torso: -8 + kick * -4,
              head: -10,
              uarmF: -100 + kick * 8,
              farmF: -30,
              uarmB: -90 + kick * 10,
              farmB: -40,
            },
            -34 + kick * 6,
            'bow',
          ),
          fx: { heads: { head: 'wa_head_aim', bow: drawn ? 'wa_bow_drawn' : 'wa_bow' } },
          snap: 0.6,
        };
      }
      case 'hurt':
        return {
          pose: recoil(WA_IDLE, { uarmF: 20, farmF: -10 }),
          fx: { heads: { head: 'wa_head_hurt', bow: 'wa_bow' } },
          snap: 0.7,
        };
      case 'death':
        return {
          pose: fall(t, WA_IDLE, { uarmF: -100, farmF: -10, uarmB: -80, farmB: -10, bow: 40 }),
          fx: { heads: { head: 'wa_head_hurt', bow: 'wa_bow' } },
        };
      default:
        return {
          pose: aim(
            { ...WA_IDLE, hipY: 1 + b * 0.6, torso: 8 + b * 1.5, head: 4 + b * 2 },
            70,
            'bow',
          ),
          fx: rest(),
        };
    }
  },
);

// ------------------------------------------------------------------------------------------ Oil Pourer
const OP_IDLE: Pose = {
  hipY: 3,
  torso: 6,
  head: -2,
  thighF: -14,
  shinF: 12,
  thighB: 16,
  shinB: 8,
  uarmF: -40,
  farmF: -52,
  uarmB: -34,
  farmB: -56,
  pot: 0,
  stream: 0,
};

/** Carries a cauldron in both arms; tips it back, then forward: a stream of burning oil. */
/** The Crossbowman: the wall archer's body with a crossbow. */
export const CROSSBOW_RIG: RigSpec = {
  ...WALL_ARCHER_RIG,
  bones: WALL_ARCHER_RIG.bones.map((b) => (b.name === 'bow' ? { ...b, tex: 'wa_crossbow' } : b)),
  pose: (state, t, clock, frames, ctx): PoseOut => {
    const o = WALL_ARCHER_RIG.pose(state, t, clock, frames, ctx);
    return { ...o, fx: { ...o.fx, heads: { ...o.fx?.heads, bow: 'wa_crossbow' } } };
  },
};

/** The wall turret: a crossbow on a stone bracket; it sways a little as it draws and kicks when it fires. */
export const TURRET_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'turret', parent: 'root', x: 0, y: 0, tex: 'wa_turret' },
  ],
  order: ['turret'],
  pose(state, t): PoseOut {
    switch (state) {
      case 'windup':
        return { pose: { turret: -3 * t }, snap: 0.5 };
      case 'attack':
        return { pose: { turret: 4 }, snap: 0.8 };
      case 'hurt':
        return { pose: { turret: -5 }, snap: 0.8 };
      case 'death':
        return { pose: { turret: 24 * t } };
      default:
        return { pose: { turret: 0 } };
    }
  },
};

export const OIL_POURER_RIG: RigSpec = humanoid(
  'op',
  {
    scale: 0.235,
    extra: [
      { name: 'pot', parent: 'torso', x: 30, y: -12, tex: 'op_pot' },
      { name: 'stream', parent: 'pot', x: 40, y: -12, tex: 'op_stream' },
    ],
    after: ['pot', 'stream'],
  },
  (state, t, clock): PoseOut => {
    const b = Math.sin(clock * 2);
    const fx = (mode: 'idle' | 'atk' | 'hurt' = 'idle', stream = false, a = 1): Fx => ({
      heads: { head: `op_head_${mode}` },
      show: { stream },
      alpha: { stream: a },
    });
    // the stream always hangs straight down: cancel the torso and the pot's own tilt
    const hang = (p: Pose): Pose => ({
      ...p,
      stream: -((p.hipR ?? 0) + (p.torso ?? 0) + (p.pot ?? 0)),
    });
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.2;
        return {
          pose: hang({ ...OP_IDLE, hipY: 3 - Math.abs(Math.sin(ph)) * 2, ...walk(ph, 20, 20, 10) }),
          fx: fx(),
        };
      }
      case 'windup':
        return {
          pose: hang(
            keys(t, [
              [0, { ...OP_IDLE, torso: 2, pot: -6 }],
              [
                1,
                {
                  ...OP_IDLE,
                  hipY: 5,
                  torso: -10,
                  head: -6,
                  uarmF: -20,
                  farmF: -70,
                  uarmB: -14,
                  farmB: -76,
                  pot: -20,
                },
              ],
            ]),
          ),
          fx: fx('atk'),
          snap: 0.5,
        };
      case 'attack': {
        const tip = Math.min(1, t * 2.4);
        return {
          pose: hang({
            ...OP_IDLE,
            hipY: 5,
            torso: 12,
            head: 6,
            uarmF: -60,
            farmF: -40,
            uarmB: -54,
            farmB: -44,
            pot: -20 + tip * 100,
          }),
          fx: fx('atk', tip > 0.5, 0.75 + Math.sin(clock * 40) * 0.25),
          snap: 0.6,
        };
      }
      case 'hurt':
        return { pose: hang(recoil(OP_IDLE, { pot: -16 })), fx: fx('hurt'), snap: 0.7 };
      case 'death':
        return {
          pose: hang({
            ...fall(t, OP_IDLE, { uarmF: -80, farmF: -20, uarmB: -70, farmB: -20 }),
            pot: 30 * t,
          }),
          fx: fx('hurt'),
        };
      default:
        return {
          pose: hang({ ...OP_IDLE, hipY: 3 + b * 0.7, head: -2 + b * 2, pot: b * 1.5 }),
          fx: fx(),
        };
    }
  },
);

// ------------------------------------------------------------------------------------------ Ember Hound
const EH_IDLE: Pose = {
  hipY: 0,
  hipR: 4,
  head: 14,
  tail: -26,
  thighFF: -12,
  shinFF: 14,
  thighFB: -6,
  shinFB: 10,
  thighBF: 14,
  shinBF: -12,
  thighBB: 8,
  shinBB: -8,
};

/**
 * A heavy hound: a stalking prowl with the head low, a gallop where each pair of legs moves together,
 * a rear-up with embers in the throat, and a pounce that clears the ground.
 */
export const EMBER_HOUND_RIG: RigSpec = {
  scale: 0.235,
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'hip', parent: 'root', x: 0, y: -46, tex: 'eh_body' },
    { name: 'tail', parent: 'hip', x: -48, y: -8, tex: 'eh_tail' },
    { name: 'thighBB', parent: 'hip', x: -36, y: 8, tex: 'eh_thigh', back: true },
    { name: 'shinBB', parent: 'thighBB', x: 0, y: 20, tex: 'eh_shin', back: true },
    { name: 'thighFB', parent: 'hip', x: 34, y: 8, tex: 'eh_thigh', back: true },
    { name: 'shinFB', parent: 'thighFB', x: 0, y: 20, tex: 'eh_shin', back: true },
    { name: 'head', parent: 'hip', x: 42, y: -10, tex: 'eh_head_idle' },
    { name: 'thighBF', parent: 'hip', x: -30, y: 10, tex: 'eh_thigh' },
    { name: 'shinBF', parent: 'thighBF', x: 0, y: 20, tex: 'eh_shin' },
    { name: 'thighFF', parent: 'hip', x: 38, y: 10, tex: 'eh_thigh' },
    { name: 'shinFF', parent: 'thighFF', x: 0, y: 20, tex: 'eh_shin' },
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
    const b = Math.sin(clock * 2.6);
    const fx = (m: 'idle' | 'atk' | 'hurt' = 'idle'): Fx => ({ heads: { head: `eh_head_${m}` } });
    switch (state) {
      case 'move': {
        // a gallop: the front pair reaches together, then the hind pair drives
        const ph = clock * TAU * 2.4;
        const f = Math.sin(ph);
        const h = Math.sin(ph + 2.4);
        return {
          pose: {
            hipY: -Math.abs(Math.sin(ph * 0.5)) * 6,
            hipR: f * 7,
            head: 4 + f * 6,
            tail: -34 + f * 8,
            thighFF: -48 * f,
            shinFF: 14 + 26 * pos(Math.cos(ph)),
            thighFB: -44 * f,
            shinFB: 14 + 26 * pos(Math.cos(ph)),
            thighBF: 46 * h,
            shinBF: -14 - 22 * pos(-Math.cos(ph + 2.4)),
            thighBB: 42 * h,
            shinBB: -14 - 22 * pos(-Math.cos(ph + 2.4)),
          },
          fx: fx(),
        };
      }
      case 'windup':
        // rear up on the hind legs, forepaws pawing the air, head thrown back with the ember in its throat
        return {
          pose: keys(t, [
            [
              0,
              {
                ...EH_IDLE,
                hipY: 6,
                hipR: -14,
                head: 8,
                thighFF: -40,
                shinFF: 40,
                thighFB: -30,
                shinFB: 44,
              },
            ],
            [
              1,
              {
                ...EH_IDLE,
                hipY: 10,
                hipR: -34,
                head: -14,
                tail: -4,
                thighFF: -78,
                shinFF: 60,
                thighFB: -66,
                shinFB: 64,
                thighBF: 22,
                shinBF: -4,
                thighBB: 18,
                shinBB: -4,
              },
            ],
          ]),
          fx: fx('atk'),
          snap: 0.5,
        };
      case 'attack':
        // the pounce: airborne, nose down, forepaws reaching, hind legs trailing
        return {
          pose: keys(t, [
            [
              0,
              {
                ...EH_IDLE,
                hipY: -22,
                hipR: 14,
                head: 16,
                tail: -50,
                thighFF: -90,
                shinFF: 20,
                thighFB: -80,
                shinFB: 24,
                thighBF: 52,
                shinBF: -30,
                thighBB: 44,
                shinBB: -26,
              },
            ],
            [
              1,
              {
                ...EH_IDLE,
                hipY: -10,
                hipR: 22,
                head: 22,
                tail: -56,
                thighFF: -70,
                shinFF: 14,
                thighFB: -62,
                shinFB: 16,
                thighBF: 40,
                shinBF: -20,
                thighBB: 34,
                shinBB: -16,
              },
            ],
          ]),
          fx: fx('atk'),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: {
            ...EH_IDLE,
            hipY: 4,
            hipR: -16,
            head: -22,
            tail: 10,
            thighFF: -30,
            shinFF: 30,
            thighFB: -24,
            shinFB: 30,
          },
          fx: fx('hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: keys(t, [
            [0, { ...EH_IDLE, hipR: -16, head: -22, tail: 10 }],
            [
              1,
              {
                hipY: 26,
                hipR: -78,
                head: -10,
                tail: 20,
                thighFF: -64,
                shinFF: 40,
                thighFB: -50,
                shinFB: 40,
                thighBF: 40,
                shinBF: 20,
                thighBB: 30,
                shinBB: 20,
              },
            ],
          ]),
          fx: fx('hurt'),
        };
      default:
        // stalking: head low, shoulders rolling, tail swaying
        return {
          pose: {
            ...EH_IDLE,
            hipY: b * 1.2,
            hipR: 4 + b * 2,
            head: 14 + b * 3,
            tail: -26 + Math.sin(clock * 1.7) * 10,
          },
          fx: fx(),
        };
    }
  },
};

// ------------------------------------------------------------------------------------------ Siege Brute
const SB_IDLE: Pose = {
  hipY: 4,
  torso: 16,
  head: -10,
  thighF: -16,
  shinF: 14,
  thighB: 16,
  shinB: 8,
  uarmF: -20,
  farmF: -20,
  uarmB: -10,
  farmB: -30,
};

/** A hulking brute: the club drags at his side, rises overhead with both hands, then a charging swing. */
export const SIEGE_BRUTE_RIG: RigSpec = humanoid(
  'sb',
  {
    scale: 0.32,
    head: [10, -50],
    shoulderF: [14, -40],
    shoulderB: [-8, -40],
    extra: [{ name: 'weapon', parent: 'farmF', x: 0, y: 26, tex: 'sb_club' }],
    after: ['weapon'],
  },
  (state, t, clock): PoseOut => {
    const b = Math.sin(clock * 1.5);
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 0.9;
        const s = Math.sin(ph);
        return {
          pose: aim(
            { ...SB_IDLE, hipY: 4 - Math.abs(s) * 3, torso: 18 + s * 3, ...walk(ph, 24, 22, 12) },
            62,
          ),
          fx: heads('sb'),
        };
      }
      case 'windup': {
        const sh = Math.sin(clock * 34) * 1.5;
        return {
          pose: keys(t, [
            [0, aim({ ...SB_IDLE, torso: 4, uarmF: -40, farmF: -60, uarmB: -40, farmB: -70 }, -50)],
            [
              1,
              aim(
                {
                  ...SB_IDLE,
                  hipY: 2,
                  torso: -18 + sh,
                  head: -4,
                  thighF: -28,
                  shinF: 16,
                  thighB: 24,
                  shinB: 10,
                  uarmF: 170,
                  farmF: 10,
                  uarmB: 160,
                  farmB: 10,
                },
                -150,
              ),
            ],
          ]),
          fx: heads('sb', 'atk'),
          snap: 0.5,
        };
      }
      case 'attack':
        return {
          pose: keys(t, [
            [
              0,
              aim(
                {
                  ...SB_IDLE,
                  hipY: 4,
                  torso: -18,
                  thighF: -28,
                  shinF: 16,
                  thighB: 24,
                  shinB: 10,
                  uarmF: 170,
                  farmF: 10,
                  uarmB: 160,
                  farmB: 10,
                },
                -150,
              ),
            ],
            [
              0.4,
              aim(
                {
                  ...SB_IDLE,
                  hipX: 12,
                  hipY: 14,
                  torso: 34,
                  head: 6,
                  thighF: -56,
                  shinF: 60,
                  thighB: 34,
                  shinB: 30,
                  uarmF: -60,
                  farmF: -20,
                  uarmB: -60,
                  farmB: -30,
                },
                10,
              ),
            ],
            [
              1,
              aim(
                {
                  ...SB_IDLE,
                  hipX: 18,
                  hipY: 14,
                  torso: 36,
                  head: 8,
                  thighF: -54,
                  shinF: 56,
                  thighB: 34,
                  shinB: 30,
                  uarmF: -40,
                  farmF: -30,
                  uarmB: -40,
                  farmB: -34,
                },
                50,
              ),
            ],
          ]),
          fx: heads('sb', 'atk'),
          snap: 0.5,
        };
      case 'hurt':
        return {
          pose: aim(recoil(SB_IDLE, { uarmF: 10 }), 50),
          fx: heads('sb', 'hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: aim(fall(t, SB_IDLE, { uarmF: -90, farmF: -10, uarmB: -80, farmB: -10 }), 70),
          fx: heads('sb', 'hurt'),
        };
      default:
        return {
          pose: aim({ ...SB_IDLE, hipY: 4 + b * 1.2, torso: 16 + b * 2, head: -10 + b * 3 }, 62),
          fx: heads('sb'),
        };
    }
  },
);

// ------------------------------------------------------------------------------------------ Gatekeeper
const GK_IDLE: Pose = {
  hipY: 3,
  torso: 4,
  head: 0,
  thighF: -16,
  shinF: 14,
  thighB: 16,
  shinB: 8,
  uarmF: -16,
  farmF: -34,
  uarmB: -46,
  farmB: -46,
};

/** Shield forward, halberd upright; the halberd chops from overhead, the shield bashes from a pulled-back guard. */
export const GATEKEEPER_RIG: RigSpec = humanoid(
  'gk',
  {
    scale: 0.34,
    head: [6, -50],
    shoulderF: [12, -40],
    shoulderB: [-6, -40],
    extra: [
      { name: 'shield', parent: 'farmB', x: 12, y: 26, tex: 'gk_shield' },
      { name: 'weapon', parent: 'farmF', x: 0, y: 26, tex: 'gk_halberd' },
    ],
    after: ['shield', 'weapon'],
  },
  shieldUp((state, t, clock): PoseOut => {
    const b = Math.sin(clock * 1.4);
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 0.95;
        const s = Math.sin(ph);
        return {
          pose: aim({ ...GK_IDLE, hipY: 3 - Math.abs(s) * 3, ...walk(ph, 22, 22, 12) }, -78),
          fx: heads('gk'),
        };
      }
      case 'windup':
        return {
          pose: keys(t, [
            [0, aim({ ...GK_IDLE, torso: 0, uarmF: -60, farmF: -70 }, -100)],
            [
              1,
              aim(
                {
                  ...GK_IDLE,
                  hipY: 2,
                  torso: -16,
                  head: -6,
                  thighF: -30,
                  shinF: 18,
                  thighB: 26,
                  shinB: 10,
                  uarmF: 165,
                  farmF: 15,
                  uarmB: -30,
                  farmB: -70,
                },
                -128,
              ),
            ],
          ]),
          fx: heads('gk', 'atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: keys(t, [
            [
              0,
              aim(
                {
                  ...GK_IDLE,
                  hipX: 4,
                  hipY: 8,
                  torso: 20,
                  head: 6,
                  thighF: -42,
                  shinF: 34,
                  thighB: 28,
                  shinB: 12,
                  uarmF: -40,
                  farmF: -30,
                  uarmB: -46,
                  farmB: -46,
                },
                20,
              ),
            ],
            [
              1,
              aim(
                {
                  ...GK_IDLE,
                  hipX: 8,
                  hipY: 10,
                  torso: 24,
                  head: 8,
                  thighF: -44,
                  shinF: 36,
                  thighB: 30,
                  shinB: 12,
                  uarmF: -20,
                  farmF: -20,
                  uarmB: -46,
                  farmB: -46,
                },
                62,
              ),
            ],
          ]),
          fx: heads('gk', 'atk'),
          snap: 0.5,
        };
      case 'bashwind':
        return {
          pose: aim(
            {
              ...GK_IDLE,
              hipY: 6,
              hipX: -4,
              torso: -8,
              head: -4,
              thighF: -30,
              shinF: 20,
              thighB: 26,
              shinB: 10,
              uarmF: -30,
              farmF: -50,
              uarmB: 40,
              farmB: -30,
            },
            -80,
          ),
          fx: heads('gk', 'atk'),
          snap: 0.5,
        };
      case 'bash':
        return {
          pose: aim(
            {
              ...GK_IDLE,
              hipX: 12,
              hipY: 8,
              torso: 22,
              head: 6,
              thighF: -46,
              shinF: 30,
              thighB: 32,
              shinB: 12,
              uarmF: -30,
              farmF: -50,
              uarmB: -92,
              farmB: -8,
            },
            -80,
          ),
          fx: heads('gk', 'atk'),
          snap: 0.6,
        };
      case 'hurt':
        return {
          pose: aim(recoil(GK_IDLE, { uarmB: -30 }), -70),
          fx: heads('gk', 'hurt'),
          snap: 0.7,
        };
      case 'death':
        return {
          pose: aim(
            fall(t, GK_IDLE, { uarmF: -90, farmF: -10, uarmB: 60, farmB: -10 }),
            40 + 30 * t,
          ),
          fx: heads('gk', 'hurt'),
        };
      default:
        return {
          pose: aim({ ...GK_IDLE, hipY: 3 + b * 1, torso: 4 + b * 1.5, head: b * 2 }, -80),
          fx: heads('gk'),
        };
    }
  }),
);

// ------------------------------------------------------------------------------------------ Stone-Helm Champion
const CH_IDLE: Pose = {
  hipY: 3,
  torso: 6,
  head: -2,
  thighF: -22,
  shinF: 18,
  thighB: 20,
  shinB: 10,
  uarmF: -18,
  farmF: -50,
  uarmB: -42,
  farmB: -52,
};

function champion(ctx: RigCtx, mode: 'idle' | 'atk' | 'hurt', extra: Fx = {}): Fx {
  const v = Number(ctx.variant) || 1;
  return {
    heads: {
      head: `ch_head${v}_${mode}`,
      shield: v >= 2 ? 'ch_shield_cracked' : 'ch_shield',
      weapon: v >= 2 ? 'ch_sword_ember' : 'ch_sword',
      ...extra.heads,
    },
    show: extra.show,
  };
}

/**
 * The Stone-Helm Champion in three phases (the texture key tells which: champion, champion2, champion3;
 * the helm cracks, then splits; the shield cracks and burns). Sword-and-shield poses with overhead cuts,
 * a low shield-first charge, a leaping slam and a two-handed cast.
 */
export const CHAMPION_RIG: RigSpec = humanoid(
  'ch',
  {
    scale: 0.34,
    headTex: 'ch_head1_idle',
    head: [6, -50],
    shoulderF: [12, -40],
    shoulderB: [-6, -40],
    extra: [
      { name: 'shield', parent: 'farmB', x: 12, y: 26, tex: 'ch_shield' },
      { name: 'weapon', parent: 'farmF', x: 0, y: 26, tex: 'ch_sword' },
    ],
    after: ['shield', 'weapon'],
  },
  shieldUp((state, t, clock, _f, ctx): PoseOut => {
    const b = Math.sin(clock * 1.6);
    const f = (mode: 'idle' | 'atk' | 'hurt' = 'idle'): Fx => champion(ctx, mode);
    switch (state) {
      case 'move': {
        const ph = clock * TAU * 1.0;
        const s = Math.sin(ph);
        return {
          pose: aim({ ...CH_IDLE, hipY: 3 - Math.abs(s) * 3, ...walk(ph, 26, 24, 14) }, -74),
          fx: f(),
        };
      }
      case 'windup':
        return {
          pose: keys(t, [
            [0, aim({ ...CH_IDLE, uarmF: -60, farmF: -70 }, -100)],
            [
              1,
              aim(
                {
                  ...CH_IDLE,
                  hipY: 2,
                  torso: -16,
                  head: -6,
                  thighF: -34,
                  shinF: 20,
                  thighB: 28,
                  shinB: 10,
                  uarmF: 160,
                  farmF: 20,
                  uarmB: -40,
                  farmB: -60,
                },
                -126,
              ),
            ],
          ]),
          fx: f('atk'),
          snap: 0.5,
        };
      case 'attack':
        return {
          pose: keys(t, [
            [
              0,
              aim(
                {
                  ...CH_IDLE,
                  hipX: 4,
                  hipY: 8,
                  torso: 20,
                  head: 6,
                  thighF: -46,
                  shinF: 36,
                  thighB: 30,
                  shinB: 12,
                  uarmF: -40,
                  farmF: -40,
                  uarmB: -46,
                  farmB: -50,
                },
                10,
              ),
            ],
            [
              1,
              aim(
                {
                  ...CH_IDLE,
                  hipX: 10,
                  hipY: 10,
                  torso: 26,
                  head: 8,
                  thighF: -48,
                  shinF: 38,
                  thighB: 32,
                  shinB: 12,
                  uarmF: -20,
                  farmF: -24,
                  uarmB: -46,
                  farmB: -50,
                },
                56,
              ),
            ],
          ]),
          fx: f('atk'),
          snap: 0.5,
        };
      case 'chargewind':
        // crouch behind the shield, the sword drawn back
        return {
          pose: aim(
            {
              ...CH_IDLE,
              hipY: 14,
              hipX: -6,
              torso: 26,
              head: 4,
              thighF: -62,
              shinF: 70,
              thighB: 36,
              shinB: 40,
              uarmF: 60,
              farmF: -40,
              uarmB: -70,
              farmB: -30,
            },
            160,
          ),
          fx: f('atk'),
          snap: 0.5,
        };
      case 'charge': {
        const ph = clock * TAU * 2.2;
        const s = Math.sin(ph);
        return {
          pose: aim(
            {
              ...CH_IDLE,
              hipY: 10 - Math.abs(Math.cos(ph)) * 4,
              torso: 34,
              head: 6,
              ...walk(ph, 50, 50, 20),
              uarmF: 60,
              farmF: -40,
              uarmB: -80 + s * 4,
              farmB: -20,
            },
            160,
          ),
          fx: f('atk'),
          snap: 0.6,
        };
      }
      case 'slam': {
        // leap with the sword overhead, then drive it into the floor
        const up = t < 0.5;
        return {
          pose: up
            ? aim(
                {
                  ...CH_IDLE,
                  hipY: -22,
                  torso: -6,
                  thighF: -70,
                  shinF: 80,
                  thighB: -30,
                  shinB: 70,
                  uarmF: 175,
                  farmF: 5,
                  uarmB: 150,
                  farmB: 5,
                },
                -96,
              )
            : aim(
                {
                  ...CH_IDLE,
                  hipY: 14,
                  torso: 30,
                  head: 8,
                  thighF: -56,
                  shinF: 64,
                  thighB: 34,
                  shinB: 40,
                  uarmF: -60,
                  farmF: -20,
                  uarmB: -60,
                  farmB: -20,
                },
                84,
              ),
          fx: f('atk'),
          snap: 0.6,
        };
      }
      case 'cast':
        // both arms raised, the sword held up: embers gather
        return {
          pose: aim(
            {
              ...CH_IDLE,
              hipY: 5,
              torso: -12,
              head: -14,
              thighF: -30,
              shinF: 20,
              thighB: 26,
              shinB: 10,
              uarmF: -150,
              farmF: -10,
              uarmB: -140,
              farmB: -20,
            },
            -90 + Math.sin(clock * 18) * 4,
          ),
          fx: champion(ctx, 'atk', { heads: { weapon: 'ch_sword_ember' } }),
          snap: 0.5,
        };
      case 'hurt':
        return { pose: aim(recoil(CH_IDLE, { uarmB: -30 }), -60), fx: f('hurt'), snap: 0.7 };
      case 'death':
        return {
          pose: aim(
            fall(t, CH_IDLE, { uarmF: -90, farmF: -10, uarmB: 60, farmB: -10 }),
            30 + 40 * t,
          ),
          fx: f('hurt'),
        };
      default:
        return {
          pose: aim({ ...CH_IDLE, hipY: 3 + b * 1, torso: 6 + b * 1.5, head: -2 + b * 2 }, -56),
          fx: f(),
        };
    }
  }),
);
