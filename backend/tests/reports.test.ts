import request from 'supertest';
import { createApp } from '../src/app';
import { AuditLog } from '../src/models/AuditLog';
import { City } from '../src/models/City';
import { Post } from '../src/models/Post';
import { Report } from '../src/models/Report';
import { User } from '../src/models/User';
import { Zone } from '../src/models/Zone';
import { clearDb, connectTestDb, createUser, disconnectTestDb, loginAs } from './helpers';

const app = createApp();
const DAY = 24 * 3600 * 1000;

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearDb);

// Builds: 1 city, 1 zone, 1 author, and a post with the given reports (oldest first).
async function fixture(reasons: Array<'spam' | 'scam' | 'hateful' | 'other'> = ['spam', 'scam']) {
  const city = await City.create({ name: 'Tunis' });
  const zone = await Zone.create({ name: 'Lac 1', city: city._id });
  const author = await createUser('user', 'author@test.dev');
  const reporter = await createUser('user', 'reporter@test.dev');
  const post = await Post.create({ author: author._id, zone: zone._id, text: 'buy now!!!' });
  const reports = [];
  for (const [i, reason] of reasons.entries()) {
    reports.push(
      await Report.create({ post: post._id, reporter: reporter._id, city: city._id, reason, createdAt: new Date(Date.now() - (10 - i) * DAY) }),
    );
  }
  return { city, zone, author, post, reports };
}

const decide = (token: string, id: unknown, body: object) =>
  request(app).post(`/api/reports/${id}/decision`).set('Authorization', token).send(body);

describe('GET /api/reports', () => {
  it('lists oldest -> newest and paginates', async () => {
    const { reports } = await fixture(['spam', 'scam', 'hateful']);
    const token = await loginAs(app, (await createUser('moderator')).email);

    const page1 = await request(app).get('/api/reports?limit=2&page=1').set('Authorization', token);
    const page2 = await request(app).get('/api/reports?limit=2&page=2').set('Authorization', token);

    expect(page1.body.total).toBe(3);
    expect(page1.body.items.map((r: any) => r._id)).toEqual([String(reports[0]._id), String(reports[1]._id)]);
    expect(page2.body.items.map((r: any) => r._id)).toEqual([String(reports[2]._id)]);
  });

  it('filters by status, reason and city', async () => {
    const { reports, city } = await fixture(['spam', 'scam']);
    const otherCity = await City.create({ name: 'Sfax' });
    await Report.create({ post: reports[0].post, reporter: reports[0].reporter, city: otherCity._id, reason: 'spam' });
    await Report.updateOne({ _id: reports[1]._id }, { status: 'closed' });
    const token = await loginAs(app, (await createUser('moderator')).email);
    const get = (qs: string) => request(app).get(`/api/reports?${qs}`).set('Authorization', token);

    expect((await get('status=closed')).body.total).toBe(1);
    expect((await get('reason=spam')).body.total).toBe(2);
    expect((await get(`city=${city._id}`)).body.total).toBe(2);
    expect((await get(`city=${city._id}&reason=spam&status=open`)).body.total).toBe(1);
  });

  it('rejects an unknown filter value with 400', async () => {
    const token = await loginAs(app, (await createUser('moderator')).email);
    expect((await request(app).get('/api/reports?reason=banana').set('Authorization', token)).status).toBe(400);
  });
});

describe('GET /api/reports/:id', () => {
  it('returns the report with its post, author and zone', async () => {
    const { reports } = await fixture(['spam', 'scam']);
    const token = await loginAs(app, (await createUser('moderator')).email);
    const res = await request(app).get(`/api/reports/${reports[0]._id}`).set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.post.text).toBe('buy now!!!');
    expect(res.body.post.author.email).toBe('author@test.dev');
    expect(res.body.post.zone.name).toBe('Lac 1');
    expect(res.body.openReportsOnPost).toBe(2);
  });

  it('404 for an unknown id, 400 for a malformed one', async () => {
    const token = await loginAs(app, (await createUser('moderator')).email);
    expect((await request(app).get('/api/reports/64b64b64b64b64b64b64b64b').set('Authorization', token)).status).toBe(404);
    expect((await request(app).get('/api/reports/xyz').set('Authorization', token)).status).toBe(400);
  });
});

describe('POST /api/reports/:id/decision', () => {
  it('requires a written reason', async () => {
    const { reports } = await fixture();
    const token = await loginAs(app, (await createUser('moderator')).email);

    expect((await decide(token, reports[0]._id, { action: 'dismiss' })).status).toBe(400);
    expect((await decide(token, reports[0]._id, { action: 'dismiss', reason: '     ' })).status).toBe(400);
    expect(await Report.countDocuments({ status: 'open' })).toBe(2); // nothing changed
  });

  it('remove_post closes ALL open reports of the post and hides it', async () => {
    const { reports, post } = await fixture(['spam', 'scam', 'hateful']);
    const otherPost = await Post.create({ author: post.author, zone: post.zone, text: 'other' });
    const unrelated = await Report.create({ post: otherPost._id, reporter: reports[0].reporter, city: reports[0].city, reason: 'other' });
    const mod = await createUser('moderator');

    const res = await decide(await loginAs(app, mod.email), reports[0]._id, { action: 'remove_post', reason: 'Obvious spam' });

    expect(res.status).toBe(200);
    const states = await Report.find({ post: post._id });
    expect(states.every((r) => r.status === 'closed' && r.closedAt && r.decision?.reason === 'Obvious spam')).toBe(true);
    expect((await Post.findById(post._id))!.status).toBe('removed');
    expect((await Report.findById(unrelated._id))!.status).toBe('open'); // other post untouched
  });

  it('writes one audit entry with who, what, reason and before/after', async () => {
    const { reports, post } = await fixture(['spam', 'scam']);
    const mod = await createUser('moderator');
    await decide(await loginAs(app, mod.email), reports[0]._id, { action: 'remove_post', reason: 'Obvious spam' });

    const entry = await AuditLog.findOne({ action: 'report.decide' }).lean();
    expect(String(entry!.actor)).toBe(String(mod._id));
    expect(entry!.reason).toBe('Obvious spam');
    expect((entry!.before as any).post.status).toBe('visible');
    expect((entry!.after as any).post.status).toBe('removed');
    expect((entry!.after as any).alsoClosedReports).toHaveLength(1);
    expect(post).toBeDefined();
  });

  it('dismiss closes only the decided report', async () => {
    const { reports, post } = await fixture(['spam', 'scam']);
    const mod = await createUser('moderator');
    await decide(await loginAs(app, mod.email), reports[0]._id, { action: 'dismiss', reason: 'Not a violation' });

    expect((await Report.findById(reports[0]._id))!.status).toBe('closed');
    expect((await Report.findById(reports[1]._id))!.status).toBe('open');
    expect((await Post.findById(post._id))!.status).toBe('visible');
  });

  it('warn_author increments warnings and marks the author warned', async () => {
    const { reports, author } = await fixture();
    const mod = await createUser('moderator');
    await decide(await loginAs(app, mod.email), reports[0]._id, { action: 'warn_author', reason: 'First offence' });

    const after = await User.findById(author._id);
    expect(after!.warnings).toBe(1);
    expect(after!.status).toBe('warned');
  });

  it('a moderator cannot suspend (403, nothing changes); an admin can', async () => {
    const { reports, author } = await fixture();
    const mod = await createUser('moderator');
    const admin = await createUser('admin');

    const denied = await decide(await loginAs(app, mod.email), reports[0]._id, { action: 'suspend_author', reason: 'Repeated scams' });
    expect(denied.status).toBe(403);
    expect((await User.findById(author._id))!.status).toBe('active');
    expect((await Report.findById(reports[0]._id))!.status).toBe('open');

    const ok = await decide(await loginAs(app, admin.email), reports[0]._id, { action: 'suspend_author', reason: 'Repeated scams' });
    expect(ok.status).toBe(200);
    expect((await User.findById(author._id))!.status).toBe('suspended');
  });

  it('deciding an already closed report -> 409', async () => {
    const { reports } = await fixture(['spam']);
    const token = await loginAs(app, (await createUser('moderator')).email);
    expect((await decide(token, reports[0]._id, { action: 'dismiss', reason: 'Not a violation' })).status).toBe(200);
    expect((await decide(token, reports[0]._id, { action: 'dismiss', reason: 'Again' })).status).toBe(409);
  });

  it('two simultaneous decisions on the same report: exactly one wins', async () => {
    const { reports, author } = await fixture(['spam']);
    const token = await loginAs(app, (await createUser('moderator')).email);
    const results = await Promise.all([
      decide(token, reports[0]._id, { action: 'warn_author', reason: 'Warning one' }),
      decide(token, reports[0]._id, { action: 'warn_author', reason: 'Warning two' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await User.findById(author._id))!.warnings).toBe(1); // warned once, not twice
  });

  it('unauthenticated -> 401', async () => {
    const { reports } = await fixture();
    expect((await request(app).post(`/api/reports/${reports[0]._id}/decision`).send({})).status).toBe(401);
  });
});
