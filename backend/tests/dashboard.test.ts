import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app';
import { City } from '../src/models/City';
import { Post } from '../src/models/Post';
import { Report } from '../src/models/Report';
import { Zone } from '../src/models/Zone';
import { clearDb, connectTestDb, createUser, disconnectTestDb, loginAs } from './helpers';

const app = createApp();
const HOUR = 3600 * 1000;
const ago = (h: number) => new Date(Date.now() - h * HOUR);

beforeAll(async () => {
  await connectTestDb();
  await Post.init(); // make sure the text index exists before the first $text query
});
afterAll(disconnectTestDb);
beforeEach(clearDb);

async function reportOn(text: string, createdAt: Date, closedAt?: Date) {
  const city = (await City.findOne()) ?? (await City.create({ name: 'Tunis' }));
  const zone = (await Zone.findOne()) ?? (await Zone.create({ name: 'Lac 1', city: city._id }));
  const post = await Post.create({ author: new Types.ObjectId(), zone: zone._id, text });
  return Report.create({
    post: post._id,
    reporter: new Types.ObjectId(),
    city: city._id,
    reason: 'spam',
    createdAt,
    ...(closedAt && {
      status: 'closed',
      closedAt,
      decision: { action: 'dismiss', reason: 'not a violation', by: new Types.ObjectId(), at: closedAt },
    }),
  });
}

describe('GET /api/reports?q= (search)', () => {
  it('keeps only the reports whose post contains the searched word, case-insensitively', async () => {
    const lottery = await reportOn('Win the LOTTERY now', ago(5));
    await reportOn('Selling a bicycle', ago(4));
    const token = await loginAs(app, (await createUser('moderator')).email);

    const res = await request(app).get('/api/reports?q=lottery').set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.items.map((r: any) => r._id)).toEqual([String(lottery._id)]);
    expect(res.body.total).toBe(1);
  });

  it('combines with the other filters and returns nothing when no post matches', async () => {
    await reportOn('Win the lottery now', ago(5));
    const token = await loginAs(app, (await createUser('moderator')).email);
    const get = (qs: string) => request(app).get(`/api/reports?${qs}`).set('Authorization', token);

    expect((await get('q=lottery&status=closed')).body.total).toBe(0);
    expect((await get('q=lottery&status=open&reason=spam')).body.total).toBe(1);
    expect((await get('q=nothingmatchesthis')).body.total).toBe(0);
  });
});

describe('GET /api/stats (dashboard figures)', () => {
  it('returns the open backlog with the oldest open report', async () => {
    await reportOn('a', ago(30));
    await reportOn('b', ago(2));
    await reportOn('c', ago(10), ago(9)); // closed: not part of the backlog
    const token = await loginAs(app, (await createUser('moderator')).email);

    const { body } = await request(app).get('/api/stats?days=7').set('Authorization', token);

    expect(body.open.count).toBe(2);
    const ageHours = (Date.now() - new Date(body.open.oldestAt).getTime()) / HOUR;
    expect(Math.round(ageHours)).toBe(30);
  });

  it('gives a mean handling time per day (null on days with nothing processed)', async () => {
    await reportOn('a', ago(10), ago(8)); // 2h
    await reportOn('b', ago(6), ago(2)); // 4h
    const token = await loginAs(app, (await createUser('moderator')).email);

    const { body } = await request(app).get('/api/stats?days=7').set('Authorization', token);

    const withData = body.perDay.filter((d: any) => d.meanHandlingHours !== null);
    expect(withData.length).toBeGreaterThan(0);
    expect(body.perDay.some((d: any) => d.meanHandlingHours === null)).toBe(true);
    // whatever the day split, the processed-weighted mean of the daily means is the overall mean (3h)
    const weighted = withData.reduce((s: number, d: any) => s + d.meanHandlingHours * d.processed, 0) / 2;
    expect(weighted).toBeCloseTo(3, 1);
  });
});
