import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app';
import { City } from '../src/models/City';
import { Report } from '../src/models/Report';
import { clearDb, connectTestDb, createUser, disconnectTestDb, loginAs } from './helpers';

const app = createApp();
const HOUR = 3600 * 1000;
const ago = (h: number) => new Date(Date.now() - h * HOUR);

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearDb);

// A report on a random post; pass closedAt to make it a handled report.
const mk = (city: Types.ObjectId, createdAt: Date, closedAt?: Date) =>
  Report.create({
    post: new Types.ObjectId(),
    reporter: new Types.ObjectId(),
    city,
    reason: 'spam',
    createdAt,
    ...(closedAt && {
      status: 'closed',
      closedAt,
      decision: { action: 'dismiss', reason: 'not a violation', by: new Types.ObjectId(), at: closedAt },
    }),
  });

describe('GET /api/stats', () => {
  it('computes totals, per-city figures and mean handling time', async () => {
    const tunis = await City.create({ name: 'Tunis' });
    const sfax = await City.create({ name: 'Sfax' });
    await mk(tunis._id, ago(10), ago(8)); // handled in 2h
    await mk(tunis._id, ago(5), ago(1)); // handled in 4h
    await mk(sfax._id, ago(3)); // still open
    const token = await loginAs(app, (await createUser('moderator')).email);

    const res = await request(app).get('/api/stats?days=7').set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ received: 3, processed: 2 });
    expect(res.body.meanHandlingHours).toBe(3); // (2h + 4h) / 2
    const byCity = Object.fromEntries(res.body.perCity.map((c: any) => [c.city, c]));
    expect(byCity.Tunis).toMatchObject({ received: 2, processed: 2, meanHandlingHours: 3 });
    expect(byCity.Sfax).toMatchObject({ received: 1, processed: 0, meanHandlingHours: null });
  });

  it('returns one row per day (zero-filled), oldest first', async () => {
    const tunis = await City.create({ name: 'Tunis' });
    await mk(tunis._id, ago(2));
    const token = await loginAs(app, (await createUser('admin')).email);

    const { body } = await request(app).get('/api/stats?days=7').set('Authorization', token);

    expect(body.perDay).toHaveLength(8);
    const dates = body.perDay.map((d: any) => d.date);
    expect([...dates].sort()).toEqual(dates);
    expect(body.perDay.reduce((s: number, d: any) => s + d.received, 0)).toBe(1);
  });

  it('ignores reports older than the window; mean is null when nothing is processed', async () => {
    const tunis = await City.create({ name: 'Tunis' });
    await mk(tunis._id, ago(24 * 20), ago(24 * 20 - 1)); // 20 days old
    const token = await loginAs(app, (await createUser('moderator')).email);

    const { body } = await request(app).get('/api/stats?days=7').set('Authorization', token);

    expect(body.totals).toEqual({ received: 0, processed: 0 });
    expect(body.meanHandlingHours).toBeNull();
  });

  it('401 without token, 400 for an invalid window', async () => {
    expect((await request(app).get('/api/stats')).status).toBe(401);
    const token = await loginAs(app, (await createUser('moderator')).email);
    expect((await request(app).get('/api/stats?days=0').set('Authorization', token)).status).toBe(400);
  });
});
