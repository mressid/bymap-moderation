// The send plan: when does each user of the audience get the notification?
// Two rules apply: no sending during quiet hours, and at most 2 notifications per user in any 24 hours.
// Pure functions (no database): the history of each user is given as a list of dates.
import { CAMPAIGN_MAX_PER_WINDOW, CAMPAIGN_MAX_PLAN_STEPS, CAMPAIGN_SLOT_MS, CAMPAIGN_WINDOW_MS } from '../constants';
import { DeferReason, PlanEntry, SendPlan } from '../types';
import { nextSendableTime } from './quietHours';

/**
 * Can one more notification be sent to this user at `at`, given the ones already sent or planned?
 * "At most N per window" means: any N+1 notifications are at least one window (24 h) apart
 * from first to last. We add `at` to the list and check every group of N+1 neighbours.
 */
export function canSend(existing: number[], at: number, max = CAMPAIGN_MAX_PER_WINDOW, windowMs = CAMPAIGN_WINDOW_MS): boolean {
  const times = [...existing, at].sort((a, b) => a - b);
  for (let i = 0; i + max < times.length; i++) {
    if (times[i + max] - times[i] < windowMs) return false;
  }
  return true;
}

/**
 * The earliest moment at or after `startAt` when this user can receive the notification,
 * and why it was pushed back (if it was). null = no possible moment was found.
 */
export function planUser(existing: Date[], startAt: Date): { sendAt: Date; deferredBy: DeferReason[] } | null {
  const history = existing.map((d) => d.getTime());
  const reasons = new Set<DeferReason>();
  let t = startAt.getTime();

  for (let step = 0; step < CAMPAIGN_MAX_PLAN_STEPS; step++) {
    const allowed = nextSendableTime(new Date(t)).getTime();
    if (allowed !== t) {
      reasons.add('quiet_hours');
      t = allowed;
    }
    if (canSend(history, t)) return { sendAt: new Date(t), deferredBy: [...reasons] };

    // The cap blocks us: wait until one of the earlier notifications leaves the 24 h window.
    reasons.add('cap');
    const leaving = history.map((e) => e + CAMPAIGN_WINDOW_MS).filter((x) => x > t);
    if (leaving.length === 0) return null;
    t = Math.min(...leaving);
  }
  return null;
}

/** Plans the whole audience. `audience` gives, for each user, the notifications already sent or planned. */
export function buildPlan(audience: { userId: string; existing: Date[] }[], startAt: Date): { plan: SendPlan; entries: PlanEntry[] } {
  const entries: PlanEntry[] = [];
  let skipped = 0;
  for (const user of audience) {
    const result = planUser(user.existing, startAt);
    if (result) entries.push({ userId: user.userId, ...result });
    else skipped++;
  }

  // number of sends per hour, in time order
  const perSlot = new Map<number, number>();
  for (const e of entries) {
    const slot = Math.floor(e.sendAt.getTime() / CAMPAIGN_SLOT_MS) * CAMPAIGN_SLOT_MS;
    perSlot.set(slot, (perSlot.get(slot) ?? 0) + 1);
  }
  const times = entries.map((e) => e.sendAt.getTime());

  const plan: SendPlan = {
    audience: audience.length,
    control: 0, // the control group is chosen before planning (see campaigns.ts), which fills these two
    seed: null,
    scheduled: entries.length,
    immediate: entries.filter((e) => e.deferredBy.length === 0).length,
    deferredQuietHours: entries.filter((e) => e.deferredBy.includes('quiet_hours')).length,
    deferredCap: entries.filter((e) => e.deferredBy.includes('cap')).length,
    skipped,
    firstSendAt: times.length ? new Date(Math.min(...times)) : null,
    lastSendAt: times.length ? new Date(Math.max(...times)) : null,
    slots: [...perSlot.entries()].sort(([a], [b]) => a - b).map(([at, count]) => ({ at: new Date(at), count })),
  };
  return { plan, entries };
}
