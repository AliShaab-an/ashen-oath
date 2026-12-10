import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_WARNING_MS,
  PAIR_GAP_MS,
  SHIELD_BLOCK_WINDOW_MS,
  SPEAR_CLOSE_RANGE,
  RAIDER_DODGE_ACTIVE_MS,
  aimLocked,
  dodgeEvades,
  findSpawnX,
  knownTargetX,
  volleyOver,
  limitRepeats,
  lineClear,
  planVolley,
  readableWindup,
  shieldBlock,
  shouldRaiderDodge,
  spearGuards,
  spearShouldStepBack,
  stepVolley,
  type DodgeContext,
  type VolleyState,
} from '../src/combat/rules.ts';

test('warning never drops under the readable minimum, even for follow-ups', () => {
  assert.equal(readableWindup(460, 0.65 * 0.92 * 0.88), MIN_WARNING_MS); // a husk: 240 raw
  assert.equal(readableWindup(1150, 0.65), 748); // long warnings still scale
  assert.equal(readableWindup(0, 0.65), 0); // no warning stays none
  assert.ok(readableWindup(360, 0.5) >= MIN_WARNING_MS);
});

test('an elite crossbow pair never fires on one frame', () => {
  const plan = planVolley(1, true, 0, 260); // crossbowman: volley 1, gap 0, elite
  assert.equal(plan.count, 2);
  assert.equal(plan.gapMs, PAIR_GAP_MS);
  assert.ok(plan.activeMs >= plan.gapMs + 80, 'the attack phase must cover the second bolt');
  let s: VolleyState = { fired: 0, nextAt: 0 };
  const a = stepVolley(s, 100, plan);
  assert.equal(a.fire, true);
  s = a.state;
  assert.equal(stepVolley(s, 100, plan).fire, false, 'same frame: no second bolt');
  assert.equal(stepVolley(s, 100 + PAIR_GAP_MS - 1, plan).fire, false);
  assert.equal(stepVolley(s, 100 + PAIR_GAP_MS, plan).fire, true);
});

test('a long frame does not release a burst', () => {
  const plan = planVolley(3, false, 170, 480);
  const r = stepVolley({ fired: 0, nextAt: 0 }, 5000, plan); // a 5 s hitch
  assert.equal(r.fire, true);
  assert.equal(stepVolley(r.state, 5000, plan).fire, false);
});

test('a wall archer keeps its configured gap and attack time', () => {
  const plan = planVolley(3, false, 170, 480);
  assert.equal(plan.gapMs, 170);
  assert.equal(plan.activeMs, 480);
});

test('the aim freezes for the last third of a second of the wind-up', () => {
  assert.equal(aimLocked(1000, 1500), false);
  assert.equal(aimLocked(1170, 1500), true);
  assert.equal(aimLocked(1499, 1500), true);
});

test('line of sight is blocked by cover and clear without it', () => {
  const wall = (x: number) => x > 95 && x < 105;
  assert.equal(lineClear(0, 0, 200, 0, wall), false);
  assert.equal(lineClear(0, 0, 90, 0, wall), true);
  assert.equal(lineClear(110, 0, 200, 0, wall), true);
  assert.equal(lineClear(0, 0, 0, 0, () => true), true, 'the same point is visible');
  assert.equal(lineClear(0, 0, 8, 0, () => true), true, 'the ends are not sampled');
});

const ctx = (o: Partial<DodgeContext> = {}): DodgeContext => ({
  now: 10_000,
  nextDodgeAt: 0,
  free: true,
  grounded: true,
  hp: 3,
  playerSwingStarted: true,
  distance: 30,
  playerInFront: true,
  lastGroupDodgeAt: -9999,
  roomBehind: true,
  ...o,
});

test('a raider dodges only a swing it can see coming, and only when free', () => {
  assert.equal(shouldRaiderDodge(ctx()), true);
  assert.equal(shouldRaiderDodge(ctx({ playerSwingStarted: false })), false, 'no swing, no dodge');
  assert.equal(shouldRaiderDodge(ctx({ free: false })), false, 'recovering or attacking: punishable');
  assert.equal(shouldRaiderDodge(ctx({ nextDodgeAt: 12_000 })), false, 'cooldown');
  assert.equal(shouldRaiderDodge(ctx({ distance: 90 })), false);
  assert.equal(shouldRaiderDodge(ctx({ playerInFront: false })), false);
  assert.equal(shouldRaiderDodge(ctx({ roomBehind: false })), false, 'no hop off a ledge');
  assert.equal(shouldRaiderDodge(ctx({ hp: 1 })), false, 'the last hit point is always open');
  assert.equal(shouldRaiderDodge(ctx({ lastGroupDodgeAt: 9_800 })), false, 'raiders do not all hop at once');
});

test('the dodge only evades inside its short window', () => {
  assert.equal(dodgeEvades(1010, 1000), true);
  assert.equal(dodgeEvades(1000 + RAIDER_DODGE_ACTIVE_MS, 1000), false);
  assert.equal(dodgeEvades(900, 1000), false);
});

test('the spear guard is open at close range and cautious, but never kites forever', () => {
  assert.equal(spearGuards(60), true);
  assert.equal(spearGuards(SPEAR_CLOSE_RANGE - 1), false, 'closing in beats the shaft');
  assert.equal(spearShouldStepBack(20, 1000, 0, true, true), true);
  assert.equal(spearShouldStepBack(20, 1000, 1500, true, true), false, 'cooldown');
  assert.equal(spearShouldStepBack(20, 1000, 0, true, false), false, 'no floor behind');
  assert.equal(spearShouldStepBack(20, 1000, 0, false, true), false, 'busy');
  assert.equal(spearShouldStepBack(55, 1000, 0, true, true), false, 'a good thrusting distance');
});

test('a shield breaks after three blocks in a row, and forgets them after a pause', () => {
  let s = { blocks: 0, resetAt: 0 };
  let r = shieldBlock(s, 0);
  assert.equal(r.broken, false);
  r = shieldBlock(r.state, 500);
  assert.equal(r.broken, false);
  r = shieldBlock(r.state, 1000);
  assert.equal(r.broken, true, 'third block in the window breaks it');
  assert.equal(r.state.blocks, 0);
  s = shieldBlock({ blocks: 0, resetAt: 0 }, 0).state;
  s = shieldBlock(s, 500).state;
  assert.equal(shieldBlock(s, 500 + SHIELD_BLOCK_WINDOW_MS + 1).broken, false, 'a pause resets the count');
});

test('a boss does not repeat a move a third time when another fits', () => {
  assert.equal(limitRepeats('charge', ['over', 'charge', 'charge'], ['charge', 'over', 'leap'], () => 0), 'over');
  assert.equal(limitRepeats('charge', ['over', 'charge'], ['charge', 'over'], () => 0), 'charge', 'only one repeat so far');
  assert.equal(limitRepeats('charge', ['charge', 'charge'], ['charge'], () => 0), 'charge', 'no alternative: keep it (no stall)');
  assert.equal(limitRepeats('slam', [], ['slam', 'over']), 'slam');
});

test('a frame hitch does not end a volley with shots still owed', () => {
  const plan = planVolley(3, false, 170, 480);
  let s: VolleyState = { fired: 0, nextAt: 0 };
  const endsAt = 1000 + plan.activeMs;
  // a 2 s hitch: the first tick after it is past the deadline, nothing fired yet
  let now = endsAt + 600;
  assert.equal(volleyOver(s, plan, now, endsAt), false, 'three shots owed: not over');
  const fired: number[] = [];
  while (!volleyOver(s, plan, now, endsAt) && fired.length < 10) {
    const r = stepVolley(s, now, plan);
    if (r.fire) fired.push(now);
    s = r.state;
    now += 16;
  }
  assert.equal(fired.length, 3, 'every shot of the volley leaves');
  assert.ok(fired[1]! - fired[0]! >= plan.gapMs, 'still one per tick, spaced by the gap');
  assert.equal(volleyOver({ fired: 3, nextAt: 0 }, plan, endsAt, endsAt), true, 'a finished volley ends on time');
  assert.equal(volleyOver({ fired: 0, nextAt: 0 }, plan, endsAt - 1, endsAt), false);
  assert.equal(volleyOver({ fired: 0, nextAt: 1e12 }, plan, endsAt + 5000, endsAt), true, 'the overrun is capped');
});

test('a foe goes by where it last saw Rakan, not where he is now', () => {
  assert.equal(knownTargetX(true, 100, 400), 400);
  assert.equal(knownTargetX(false, 100, 400), 100, 'out of sight: the last seen place');
});

test('a reinforcement avoids walls, pits and Rakan, and tries other places', () => {
  const floor = (x: number) => x >= 0 && x <= 400 && !(x > 190 && x < 230); // a pit in the middle
  assert.equal(findSpawnX(100, null, floor), 100, 'a good spot stays where it was designed');
  assert.equal(findSpawnX(100, 110, floor), 44, 'not on top of Rakan: away from him');
  const picked = findSpawnX(210, 300, floor); // over the pit
  assert.ok(floor(picked) && Math.abs(picked - 300) >= 40, 'moved to real floor');
  assert.equal(findSpawnX(210, null, () => false), 210, 'nothing valid: the designed spot');
  // near the left edge with Rakan on the right: the away side (left) is off the map, so the other side is used
  const edge = findSpawnX(10, 20, (x) => x >= 0);
  assert.ok(edge >= 0 && Math.abs(edge - 20) >= 40);
});
