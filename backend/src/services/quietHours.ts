// Quiet hours of the notification campaigns: nothing is sent between 22:00 and 08:00, Tunis time.
// Pure functions (no database), so they are simple to test.
import { CAMPAIGN_TIMEZONE, HOUR_MS, MINUTE_MS, QUIET_HOURS_END, QUIET_HOURS_START, SECOND_MS } from '../constants';

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: CAMPAIGN_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

// Hour, minute and second on the wall clock of Tunis.
function tunisTime(date: Date) {
  const parts = Object.fromEntries(clock.formatToParts(date).map((p) => [p.type, Number(p.value)]));
  return { hour: parts.hour, minute: parts.minute, second: parts.second };
}

/** True from 22:00 (included) to 08:00 (excluded) in Tunis. */
export function isQuietHour(date: Date): boolean {
  const { hour } = tunisTime(date);
  return hour >= QUIET_HOURS_START || hour < QUIET_HOURS_END;
}

/** The date itself if it is allowed, otherwise the next 08:00 in Tunis. */
export function nextSendableTime(date: Date): Date {
  if (!isQuietHour(date)) return date;
  const { hour, minute, second } = tunisTime(date);
  // hours left until 08:00: after 22:00 the opening is tomorrow, before 08:00 it is today
  const hoursToOpening = hour >= QUIET_HOURS_START ? 24 - hour + QUIET_HOURS_END : QUIET_HOURS_END - hour;
  const wait = hoursToOpening * HOUR_MS - minute * MINUTE_MS - second * SECOND_MS - date.getMilliseconds();
  return new Date(date.getTime() + wait);
}
