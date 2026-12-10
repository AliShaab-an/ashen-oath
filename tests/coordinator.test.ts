import test from 'node:test';
import assert from 'node:assert/strict';
import { AttackCoordinator, GRANT_GRACE_MS, GRANT_SPACING_MS, LEASE_MAX_MS, budgetForWorld, type Holder } from '../src/combat/coordinator.ts';

class Foe implements Holder {
  alive = true;
  busy = false;
  committed() {
    return this.busy;
  }
  present() {
    return this.alive;
  }
}

test('one melee attacker at a time in World 1, two later', () => {
  assert.equal(budgetForWorld(1).melee, 1);
  assert.equal(budgetForWorld(2).melee, 2);
});

test('the budget is respected and the permission is kept while asking again', () => {
  const c = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  const a = new Foe();
  const b = new Foe();
  assert.equal(c.request(a, 'melee', 0), true);
  a.busy = true;
  assert.equal(c.request(b, 'melee', 10), false);
  assert.equal(c.request(a, 'melee', 20), true, 'still held');
  assert.equal(c.holders('melee'), 1);
});

test('two attackers are never granted on the same beat', () => {
  const c = new AttackCoordinator<Foe>({ melee: 2, ranged: 2 });
  const a = new Foe();
  const b = new Foe();
  assert.equal(c.request(a, 'melee', 0), true);
  a.busy = true;
  assert.equal(c.request(b, 'melee', 5), false);
  assert.equal(c.request(b, 'melee', GRANT_SPACING_MS + 5), true);
});

test('the oldest waiter is served first', () => {
  const c = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  const a = new Foe();
  const b = new Foe();
  const d = new Foe();
  c.request(a, 'melee', 0);
  a.busy = true;
  c.request(b, 'melee', 100);
  c.request(d, 'melee', 150);
  a.busy = false;
  a.alive = false; // a is done
  // both keep asking; b asked first, so b is served first
  for (let t = 200; t < 600; t += 100) {
    c.request(b, 'melee', t);
    assert.equal(c.request(d, 'melee', t), false, 'd waits behind b');
  }
  assert.equal(c.request(b, 'melee', 600), true);
  assert.equal(c.request(d, 'melee', 610), false, 'budget 1: d still waits');
});

test('a foe that dies, stops committing or never reports back loses its permission', () => {
  const c = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  const a = new Foe();
  const b = new Foe();
  c.request(a, 'melee', 0);
  a.busy = true;
  a.alive = false;
  assert.equal(c.request(b, 'melee', 400), true, 'death frees the slot');

  const c2 = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  const x = new Foe();
  const y = new Foe();
  c2.request(x, 'melee', 0); // x never becomes busy: stunned before the windup began
  assert.equal(c2.request(y, 'melee', GRANT_GRACE_MS + 50), true, 'an idle holder is dropped');

  const c3 = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  const s = new Foe();
  const t = new Foe();
  c3.request(s, 'melee', 0);
  s.busy = true; // stuck in an attack forever
  assert.equal(c3.request(t, 'melee', LEASE_MAX_MS - 100), false);
  assert.equal(c3.request(t, 'melee', LEASE_MAX_MS + 100), true, 'the lease runs out');
});

test('release and clear leave nothing behind', () => {
  const c = new AttackCoordinator<Foe>({ melee: 1, ranged: 1 });
  const a = new Foe();
  c.request(a, 'melee', 0);
  c.request(a, 'ranged', 0);
  c.release(a);
  assert.equal(c.holders('melee') + c.holders('ranged') + c.waiters('melee') + c.waiters('ranged'), 0);
  c.request(a, 'melee', 1000);
  c.clear();
  assert.equal(c.holders('melee'), 0);
});

test('melee and ranged budgets are separate', () => {
  const c = new AttackCoordinator<Foe>({ melee: 1, ranged: 1 });
  const m = new Foe();
  const r = new Foe();
  assert.equal(c.request(m, 'melee', 0), true);
  assert.equal(c.request(r, 'ranged', 0), true);
});

test('a legitimate long attack keeps its slot, so the budget is never exceeded', () => {
  const c = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  const a = new Foe();
  const b = new Foe();
  assert.equal(c.request(a, 'melee', 0), true);
  a.busy = true; // an elite: windup, strike, follow-up, all committed
  for (let t = 100; t <= 5000; t += 100) assert.equal(c.request(b, 'melee', t), false, `b waits at ${t} ms`);
  assert.equal(c.holders('melee'), 1);
  assert.equal(c.request(a, 'melee', 5100), true, 'a still holds it');
});

test('the group dodge memory is per encounter and cleared with it', () => {
  const c1 = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  c1.lastGroupDodgeAt = 50_000;
  const c2 = new AttackCoordinator<Foe>({ melee: 1, ranged: 2 });
  assert.ok(c2.lastGroupDodgeAt < -1e8, 'a new level starts clean');
  c1.clear();
  assert.ok(c1.lastGroupDodgeAt < -1e8);
});
