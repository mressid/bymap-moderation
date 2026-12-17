import { isQuietHour, nextSendableTime } from '../src/services/quietHours';

// Tunis is UTC+1 all year, so "21:59 in Tunis" is written 21:59+01:00.
const tunis = (local: string) => new Date(`${local}:00+01:00`);

describe('isQuietHour (22:00 to 08:00, Tunis time)', () => {
  it.each([
    ['2026-12-18T21:59', false], // one minute before the quiet hours
    ['2026-12-18T22:00', true], // starts at 22:00 sharp
    ['2026-12-18T23:30', true],
    ['2026-12-18T00:00', true], // midnight
    ['2026-12-18T07:59', true], // still quiet one minute before the end
    ['2026-12-18T08:00', false], // allowed again at 08:00 sharp
    ['2026-12-18T12:00', false],
  ])('%s -> quiet: %s', (local, quiet) => {
    expect(isQuietHour(tunis(local))).toBe(quiet);
  });

  it('reads the Tunis clock, not the server clock (UTC)', () => {
    // 21:30 UTC is 22:30 in Tunis: quiet. 06:30 UTC is 07:30 in Tunis: still quiet. 07:00 UTC is 08:00 in Tunis: allowed.
    expect(isQuietHour(new Date('2026-12-18T21:30:00Z'))).toBe(true);
    expect(isQuietHour(new Date('2026-12-18T06:30:00Z'))).toBe(true);
    expect(isQuietHour(new Date('2026-12-18T07:00:00Z'))).toBe(false);
  });
});

describe('nextSendableTime', () => {
  it('returns the same date when sending is allowed', () => {
    const d = tunis('2026-12-18T10:15');
    expect(nextSendableTime(d).getTime()).toBe(d.getTime());
  });

  it('after 22:00 it waits until 08:00 the next morning', () => {
    expect(nextSendableTime(tunis('2026-12-18T23:30')).toISOString()).toBe(tunis('2026-12-19T08:00').toISOString());
    expect(nextSendableTime(tunis('2026-12-18T22:00')).toISOString()).toBe(tunis('2026-12-19T08:00').toISOString());
  });

  it('after midnight it waits until 08:00 the same morning', () => {
    expect(nextSendableTime(tunis('2026-12-18T03:10')).toISOString()).toBe(tunis('2026-12-18T08:00').toISOString());
    expect(nextSendableTime(tunis('2026-12-18T07:59')).toISOString()).toBe(tunis('2026-12-18T08:00').toISOString());
  });

  it('works across a month and a year boundary', () => {
    expect(nextSendableTime(tunis('2026-12-31T22:30')).toISOString()).toBe(tunis('2027-01-01T08:00').toISOString());
  });
});
