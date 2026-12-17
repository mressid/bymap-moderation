import { Report } from '../models/Report';
import { City } from '../models/City';

const TZ = 'Africa/Tunis';
const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;

// "YYYY-MM-DD" of a date, as seen in Tunis.
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Reports received / processed per day and per city, and mean handling time, over the last `days` days. */
export async function getStats(days: number) {
  const now = new Date();
  const since = new Date(now.getTime() - days * DAY);
  const perDayStage = (field: string) => ({
    $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: `$${field}`, timezone: TZ } }, n: { $sum: 1 } },
  });
  const closedInWindow = { status: 'closed', closedAt: { $gte: since } };

  const [receivedByDay, processedByDay, receivedByCity, processedByCity, overall, cities, openCount, oldestOpen] =
    await Promise.all([
    Report.aggregate([{ $match: { createdAt: { $gte: since } } }, perDayStage('createdAt')]),
    Report.aggregate([
      { $match: closedInWindow },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$closedAt', timezone: TZ } },
          n: { $sum: 1 },
          avgMs: { $avg: { $subtract: ['$closedAt', '$createdAt'] } }, // mean handling time of that day
        },
      },
    ]),
    Report.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$city', n: { $sum: 1 } } }]),
    Report.aggregate([
      { $match: closedInWindow },
      // handling time = closedAt - createdAt (milliseconds)
      { $group: { _id: '$city', n: { $sum: 1 }, avgMs: { $avg: { $subtract: ['$closedAt', '$createdAt'] } } } },
    ]),
    Report.aggregate([
      { $match: closedInWindow },
      { $group: { _id: null, avgMs: { $avg: { $subtract: ['$closedAt', '$createdAt'] } } } },
    ]),
    City.find().sort({ name: 1 }).lean(),
    // open backlog right now (not limited to the window), for the dashboard cards
    Report.countDocuments({ status: 'open' }),
    Report.findOne({ status: 'open' }).sort({ createdAt: 1 }).select('createdAt').lean(),
  ]);

  const toMap = (rows: { _id: unknown; n: number }[]) => new Map(rows.map((r) => [String(r._id), r.n]));
  const received = toMap(receivedByDay);
  const processed = new Map(processedByDay.map((r) => [String(r._id), r]));

  // One row per day, oldest first, including days with no activity.
  const perDay = Array.from({ length: days + 1 }, (_, i) => {
    const date = dayKey(new Date(now.getTime() - (days - i) * DAY));
    const p = processed.get(date);
    return {
      date,
      received: received.get(date) ?? 0,
      processed: p?.n ?? 0,
      meanHandlingHours: p ? round1(p.avgMs / HOUR) : null,
    };
  });

  const recCity = toMap(receivedByCity);
  const procCity = new Map(processedByCity.map((r) => [String(r._id), r]));
  const perCity = cities.map((c) => {
    const p = procCity.get(String(c._id));
    return {
      cityId: c._id,
      city: c.name,
      received: recCity.get(String(c._id)) ?? 0,
      processed: p?.n ?? 0,
      meanHandlingHours: p ? round1(p.avgMs / HOUR) : null,
    };
  });

  return {
    days,
    totals: {
      received: perDay.reduce((s, d) => s + d.received, 0),
      processed: perDay.reduce((s, d) => s + d.processed, 0),
    },
    meanHandlingHours: overall[0] ? round1(overall[0].avgMs / HOUR) : null, // null = nothing processed yet
    open: { count: openCount, oldestAt: oldestOpen?.createdAt ?? null },
    perDay,
    perCity,
  };
}
