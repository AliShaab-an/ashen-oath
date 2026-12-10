/**
 * Attack permissions for an encounter (docs/ROADMAP.md, Phase 2). Pure: no Phaser, so tests/coordinator.test.ts
 * can drive it. Foes ask before they start a wind-up; a limited number of committed attackers per kind
 * ('melee', 'ranged') keeps a group fight readable. The oldest waiter is served first, so nobody starves, and every
 * grant is leased: a holder that dies, is stunned, leaves its attack or simply vanishes loses it on its own.
 */

export type Slot = 'melee' | 'ranged';

export interface Budget {
  melee: number;
  ranged: number;
}

/**
 * Longest a permission lives even if its holder claims to be committed forever (a stuck foe cannot block the fight).
 * Deliberately longer than any real wind-up + strike + follow-up, so a legitimate attack never loses its slot
 * mid-swing (that would let a second foe attack over the budget).
 */
export const LEASE_MAX_MS = 8000;
/** Beat between two grants of one kind: windups start apart, never on the same frame. */
export const GRANT_SPACING_MS = 320;
/** A granted foe that has not begun its wind-up within this long (stunned, lost, blocked) gives the slot back. */
export const GRANT_GRACE_MS = 700;
/** A waiter that stopped asking this long ago is forgotten (it died, left, or lost interest). */
const WAITER_STALE_MS = 400;

export interface Holder {
  /** Is this foe still committed to its attack (winding up or striking)? */
  committed(): boolean;
  /** Is it alive and active in the encounter at all? */
  present(): boolean;
}

interface Lease {
  at: number;
}

export class AttackCoordinator<H extends Holder = Holder> {
  private leases: Record<Slot, Map<H, Lease>> = { melee: new Map(), ranged: new Map() };
  private waiting: Record<Slot, Map<H, { since: number; seen: number }>> = { melee: new Map(), ranged: new Map() };
  private lastGrant: Record<Slot, number> = { melee: -1e9, ranged: -1e9 };

  private budget: Budget;
  /** The last time any raider of this encounter dodged (per level, so it never leaks from a previous one). */
  lastGroupDodgeAt = -1e9;

  constructor(budget: Budget) {
    this.budget = budget;
  }

  setBudget(b: Budget): void {
    this.budget = b;
  }

  private prune(slot: Slot, now: number): void {
    for (const [h, l] of this.leases[slot]) {
      if (!h.present() || (!h.committed() && now - l.at > GRANT_GRACE_MS) || now - l.at > LEASE_MAX_MS) this.leases[slot].delete(h);
    }
    for (const [h, w] of this.waiting[slot]) {
      if (!h.present() || now - w.seen > WAITER_STALE_MS) this.waiting[slot].delete(h);
    }
  }

  /**
   * May `h` start an attack now? True means it holds a permission (call again each frame is fine: it keeps it).
   * False means: hold position, keep asking.
   */
  request(h: H, slot: Slot, now: number): boolean {
    this.prune(slot, now);
    const held = this.leases[slot];
    if (held.has(h)) return true;
    let w = this.waiting[slot].get(h);
    if (!w) {
      w = { since: now, seen: now };
      this.waiting[slot].set(h, w);
    }
    w.seen = now;
    if (held.size >= this.budget[slot]) return false;
    if (now - this.lastGrant[slot] < GRANT_SPACING_MS) return false;
    // the oldest waiter goes first
    for (const [o, ow] of this.waiting[slot]) if (o !== h && ow.since < w.since) return false;
    held.set(h, { at: now });
    this.waiting[slot].delete(h);
    this.lastGrant[slot] = now;
    return true;
  }

  /** The foe is done (recovered, died, stunned, respawned): give the permission back. */
  release(h: H): void {
    for (const s of ['melee', 'ranged'] as Slot[]) {
      this.leases[s].delete(h);
      this.waiting[s].delete(h);
    }
  }

  holders(slot: Slot): number {
    return this.leases[slot].size;
  }

  waiters(slot: Slot): number {
    return this.waiting[slot].size;
  }

  clear(): void {
    this.lastGroupDodgeAt = -1e9;
    for (const s of ['melee', 'ranged'] as Slot[]) {
      this.leases[s].clear();
      this.waiting[s].clear();
    }
  }
}

/** Budgets by world: World 1 (the tutorial) one melee attacker at a time, later worlds two. Ranged: two. */
export function budgetForWorld(world: number): Budget {
  return { melee: world <= 1 ? 1 : 2, ranged: 2 };
}
