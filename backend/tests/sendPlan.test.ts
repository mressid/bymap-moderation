import { buildPlan, canSend, planUser } from '../src/services/sendPlan';

const tunis = (local: string) => new Date(`${local}:00+01:00`);
const HOUR = 3600 * 1000;

describe('canSend (at most 2 notifications per 24 hours)', () => {
  const at = tunis('2026-12-18T12:00').getTime();

  it('allows a user who got nothing, or only one notification, recently', () => {
    expect(canSend([], at)).toBe(true);
    expect(canSend([at - 2 * HOUR], at)).toBe(true);
  });

  it('refuses a third notification inside 24 hours', () => {
    expect(canSend([at - 3 * HOUR, at - 5 * HOUR], at)).toBe(false);
  });

  it('allows it once the oldest of the two is more than 24 hours old', () => {
    expect(canSend([at - 25 * HOUR, at - 5 * HOUR], at)).toBe(true);
  });

  it('allows it at exactly 24 hours (the window is 24 h wide)', () => {
    expect(canSend([at - 24 * HOUR, at - 5 * HOUR], at)).toBe(true);
    expect(canSend([at - 24 * HOUR + 1, at - 5 * HOUR], at)).toBe(false);
  });

  it('also looks at notifications planned in the future', () => {
    expect(canSend([at + 2 * HOUR, at + 4 * HOUR], at)).toBe(false); // would make 3 inside 24 h
    expect(canSend([at + 30 * HOUR, at + 40 * HOUR], at)).toBe(true);
  });
});

describe('planUser', () => {
  it('sends right away when nothing is in the way', () => {
    const start = tunis('2026-12-18T10:00');
    const result = planUser([], start)!;
    expect(result.sendAt.getTime()).toBe(start.getTime());
    expect(result.deferredBy).toEqual([]);
  });

  it('pushes a quiet-hours start to 08:00 and says why', () => {
    const result = planUser([], tunis('2026-12-18T23:15'))!;
    expect(result.sendAt.toISOString()).toBe(tunis('2026-12-19T08:00').toISOString());
    expect(result.deferredBy).toEqual(['quiet_hours']);
  });

  it('waits for the oldest notification to leave the 24 h window when the cap is reached', () => {
    // got 2 notifications this morning (08:30 and 09:00); asking at noon: the cap blocks until 08:30 tomorrow
    const existing = [tunis('2026-12-18T08:30'), tunis('2026-12-18T09:00')];
    const result = planUser(existing, tunis('2026-12-18T12:00'))!;
    expect(result.sendAt.toISOString()).toBe(tunis('2026-12-19T08:30').toISOString());
    expect(result.deferredBy).toEqual(['cap']);
  });

  it('applies the quiet hours again after a cap delay', () => {
    // 2 notifications the evening before (21:00, 21:30). Start 22:30 -> quiet -> 08:00 tomorrow -> still capped
    // (21:00 is less than 24 h before) -> 21:00 the day after, which is allowed (before 22:00)
    const existing = [tunis('2026-12-18T21:00'), tunis('2026-12-18T21:30')];
    const result = planUser(existing, tunis('2026-12-18T22:30'))!;
    expect(result.sendAt.toISOString()).toBe(tunis('2026-12-19T21:00').toISOString());
    expect(result.deferredBy.sort()).toEqual(['cap', 'quiet_hours']);
  });

  it('moves again to 08:00 when the cap delay ends inside the quiet hours', () => {
    // oldest notification at 23:00 is not possible (quiet), so use a planned one at 22:30 yesterday:
    // cap releases at 22:30 today (quiet) -> 08:00 the day after
    const existing = [tunis('2026-12-17T22:30'), tunis('2026-12-18T09:00')];
    const result = planUser(existing, tunis('2026-12-18T10:00'))!;
    expect(result.sendAt.getTime()).toBeGreaterThanOrEqual(tunis('2026-12-18T22:30').getTime());
    expect(result.sendAt.toISOString()).toBe(tunis('2026-12-19T08:00').toISOString());
  });
});

describe('buildPlan', () => {
  const start = tunis('2026-12-18T10:00');
  const audience = [
    { userId: 'free-1', existing: [] }, // sent at 10:00
    { userId: 'free-2', existing: [tunis('2026-12-17T10:00')] }, // one old notification: still sent at 10:00
    { userId: 'capped', existing: [tunis('2026-12-18T08:30'), tunis('2026-12-18T09:00')] }, // waits for tomorrow 08:30
  ];

  it('counts who is sent now and who is pushed back, and why', () => {
    const { plan } = buildPlan(audience, start);
    expect(plan.audience).toBe(3);
    expect(plan.scheduled).toBe(3);
    expect(plan.immediate).toBe(2);
    expect(plan.deferredCap).toBe(1);
    expect(plan.deferredQuietHours).toBe(0);
    expect(plan.skipped).toBe(0);
    expect(plan.firstSendAt?.toISOString()).toBe(start.toISOString());
    expect(plan.lastSendAt?.toISOString()).toBe(tunis('2026-12-19T08:30').toISOString());
  });

  it('groups the sends by hour', () => {
    const { plan } = buildPlan(audience, start);
    expect(plan.slots.map((s) => s.count)).toEqual([2, 1]);
    expect(plan.slots[0].at.toISOString()).toBe(start.toISOString());
  });

  it('never plans more than 2 notifications per user in 24 hours (counting the new one)', () => {
    const { entries } = buildPlan(audience, start);
    for (const e of entries) {
      const history = audience.find((a) => a.userId === e.userId)!.existing.map((d) => d.getTime());
      expect(canSend(history, e.sendAt.getTime())).toBe(true);
    }
  });

  it('handles an empty audience', () => {
    const { plan } = buildPlan([], start);
    expect(plan).toMatchObject({ audience: 0, scheduled: 0, slots: [], firstSendAt: null, lastSendAt: null });
  });
});
