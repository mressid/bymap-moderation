import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app';
import { AuditLog } from '../src/models/AuditLog';
import { Campaign } from '../src/models/Campaign';
import { City } from '../src/models/City';
import { Notification } from '../src/models/Notification';
import { Zone } from '../src/models/Zone';
import { clearDb, connectTestDb, createUser, disconnectTestDb, loginAs } from './helpers';

const app = createApp();
const tunis = (local: string) => new Date(`${local}:00+01:00`); // Tunis is UTC+1
const START = tunis('2026-12-18T10:00').toISOString(); // a Friday morning: sending is allowed

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearDb);

// 2 cities, 3 zones, and users: 2 in Lac, 1 in Marsa (Tunis), 1 in Centre (Sfax), 1 suspended in Lac, 1 moderator.
async function fixture() {
  const tunisCity = await City.create({ name: 'Tunis' });
  const sfaxCity = await City.create({ name: 'Sfax' });
  const lac = await Zone.create({ name: 'Lac 1', city: tunisCity._id });
  const marsa = await Zone.create({ name: 'La Marsa', city: tunisCity._id });
  const centre = await Zone.create({ name: 'Sfax Centre', city: sfaxCity._id });
  const u1 = await createUser('user', 'u1@test.dev', { zone: lac._id });
  const u2 = await createUser('user', 'u2@test.dev', { zone: lac._id });
  const u3 = await createUser('user', 'u3@test.dev', { zone: marsa._id });
  const u4 = await createUser('user', 'u4@test.dev', { zone: centre._id });
  await createUser('user', 'u5@test.dev', { zone: lac._id, status: 'suspended' });
  const admin = await createUser('admin');
  const moderator = await createUser('moderator');
  return { tunisCity, sfaxCity, lac, marsa, centre, u1, u2, u3, u4, admin, moderator, token: await loginAs(app, admin.email) };
}

const preview = (token: string, body: object) => request(app).post('/api/campaigns/preview').set('Authorization', token).send(body);
const create = (token: string, body: object) =>
  request(app).post('/api/campaigns').set('Authorization', token).send({ name: 'Test', message: 'Hello', startAt: START, ...body });

describe('permissions', () => {
  it('no token -> 401, moderator -> 403, admin -> 200', async () => {
    const { moderator, token } = await fixture();
    expect((await request(app).post('/api/campaigns/preview').send({ target: { type: 'all' } })).status).toBe(401);
    expect((await preview(await loginAs(app, moderator.email), { target: { type: 'all' } })).status).toBe(403);
    expect((await preview(token, { target: { type: 'all' } })).status).toBe(200);
    expect((await request(app).get('/api/campaigns').set('Authorization', await loginAs(app, moderator.email))).status).toBe(403);
  });
});

describe('audience size', () => {
  it('counts regular, non-suspended users, for everybody, one city or one zone', async () => {
    const { token, tunisCity, lac } = await fixture();
    expect((await preview(token, { target: { type: 'all' }, startAt: START })).body.audience).toBe(4);
    expect((await preview(token, { target: { type: 'city', id: String(tunisCity._id) }, startAt: START })).body.audience).toBe(3);
    // Lac has u1, u2 and a suspended user: the suspended one is not counted
    expect((await preview(token, { target: { type: 'zone', id: String(lac._id) }, startAt: START })).body.audience).toBe(2);
  });

  it('unknown city or zone -> 404, malformed input -> 400', async () => {
    const { token } = await fixture();
    const unknown = String(new Types.ObjectId());
    expect((await preview(token, { target: { type: 'city', id: unknown } })).status).toBe(404);
    expect((await preview(token, { target: { type: 'zone', id: unknown } })).status).toBe(404);
    expect((await preview(token, { target: { type: 'city' } })).status).toBe(400); // id missing
    expect((await preview(token, { target: { type: 'planet' } })).status).toBe(400);
    expect((await preview(token, { target: { type: 'all' }, startAt: 'not a date' })).status).toBe(400);
  });
});

describe('send plan rules', () => {
  it('sends everybody at the start time when nothing is in the way', async () => {
    const { token } = await fixture();
    const { body } = await preview(token, { target: { type: 'all' }, startAt: START });
    expect(body).toMatchObject({ audience: 4, scheduled: 4, immediate: 4, deferredQuietHours: 0, deferredCap: 0, skipped: 0 });
    expect(body.slots).toEqual([{ at: START, count: 4 }]);
  });

  it('pushes a start inside the quiet hours (22:00-08:00, Tunis) to 08:00', async () => {
    const { token } = await fixture();
    const { body } = await preview(token, { target: { type: 'all' }, startAt: tunis('2026-12-18T23:00').toISOString() });
    expect(body.immediate).toBe(0);
    expect(body.deferredQuietHours).toBe(4);
    expect(body.firstSendAt).toBe(tunis('2026-12-19T08:00').toISOString());
  });

  it('applies the 2-per-24h cap using the notifications already sent', async () => {
    const { token, lac, u1 } = await fixture();
    const earlier = new Types.ObjectId();
    await Notification.create({ user: u1._id, campaign: earlier, sendAt: tunis('2026-12-18T08:30') });
    await Notification.create({ user: u1._id, campaign: earlier, sendAt: tunis('2026-12-18T09:00') });

    const { body } = await preview(token, { target: { type: 'zone', id: String(lac._id) }, startAt: START });

    expect(body).toMatchObject({ audience: 2, immediate: 1, deferredCap: 1 }); // u2 is free, u1 is capped
    expect(body.lastSendAt).toBe(tunis('2026-12-19T08:30').toISOString()); // u1 waits for the 08:30 one to leave the window
  });
});

describe('creating a campaign (simulation)', () => {
  it('saves the campaign and one simulated notification per user, and writes an audit entry', async () => {
    const { token, admin } = await fixture();
    const res = await create(token, { name: 'Welcome', target: { type: 'all' } });

    expect(res.status).toBe(201);
    expect(await Campaign.countDocuments()).toBe(1);
    expect(await Notification.countDocuments({ status: 'simulated' })).toBe(4);
    const entry = await AuditLog.findOne({ action: 'campaign.create' }).lean();
    expect(String(entry!.actor)).toBe(String(admin._id));
    expect((entry!.after as any).scheduled).toBe(4);
  });

  it('counts earlier campaigns in the cap: the third one is delayed for everybody', async () => {
    const { token } = await fixture();
    const first = await create(token, { name: 'One', target: { type: 'all' } });
    const second = await create(token, { name: 'Two', target: { type: 'all' } });
    const third = await create(token, { name: 'Three', target: { type: 'all' } });

    expect(first.body.plan.deferredCap).toBe(0);
    expect(second.body.plan.deferredCap).toBe(0);
    expect(third.body.plan).toMatchObject({ audience: 4, deferredCap: 4, immediate: 0 });
    expect(new Date(third.body.plan.firstSendAt).getTime()).toBeGreaterThanOrEqual(new Date(START).getTime() + 24 * 3600 * 1000);
  });

  it('requires a name and a message', async () => {
    const { token } = await fixture();
    expect((await create(token, { name: '   ', target: { type: 'all' } })).status).toBe(400);
    expect((await create(token, { message: '', target: { type: 'all' } })).status).toBe(400);
    expect(await Campaign.countDocuments()).toBe(0);
  });
});

describe('listing', () => {
  it('lists newest first without the hourly slots, and gives the full plan in the detail', async () => {
    const { token } = await fixture();
    await create(token, { name: 'Old', target: { type: 'all' } });
    const newest = await create(token, { name: 'New', target: { type: 'all' } });

    const list = await request(app).get('/api/campaigns').set('Authorization', token);
    expect(list.body.items.map((c: any) => c.name)).toEqual(['New', 'Old']);
    expect(list.body.items[0].plan.slots).toBeUndefined();

    const detail = await request(app).get(`/api/campaigns/${newest.body._id}`).set('Authorization', token);
    expect(detail.body.plan.slots.length).toBeGreaterThan(0);
    expect((await request(app).get(`/api/campaigns/${new Types.ObjectId()}`).set('Authorization', token)).status).toBe(404);
  });
});

describe('control group (extension B)', () => {
  // 20 users in one zone, so that 10% = 2 users
  async function bigZone() {
    const city = await City.create({ name: 'Tunis' });
    const zone = await Zone.create({ name: 'Lac 1', city: city._id });
    for (let i = 0; i < 20; i++) await createUser('user', `big${i}@test.dev`, { zone: zone._id });
    const admin = await createUser('admin');
    return { zone, token: await loginAs(app, admin.email) };
  }
  const target = (zone: { _id: unknown }) => ({ type: 'zone', id: String(zone._id) });

  it('keeps 10% of the audience out of the sending and says so in the plan', async () => {
    const { zone, token } = await bigZone();
    const { body } = await preview(token, { target: target(zone), startAt: START, seed: 'seed-1' });
    expect(body).toMatchObject({ audience: 20, control: 2, scheduled: 18, seed: 'seed-1' });
    expect(body.control + body.scheduled + body.skipped).toBe(body.audience);
  });

  it('can be switched off', async () => {
    const { zone, token } = await bigZone();
    const { body } = await preview(token, { target: target(zone), startAt: START, controlGroup: false });
    expect(body).toMatchObject({ audience: 20, control: 0, scheduled: 20, seed: null });
  });

  it('saves the control group: reproducible from the seed, and never notified', async () => {
    const { zone, token } = await bigZone();
    const one = await create(token, { name: 'One', target: target(zone), seed: 'same-seed' });
    const two = await create(token, { name: 'Two', target: target(zone), seed: 'same-seed' });
    const other = await create(token, { name: 'Three', target: target(zone), seed: 'another-seed' });

    const saved = (id: string) => Campaign.findById(id).lean();
    const group = (c: any) => c!.controlUsers.map(String).sort();
    const c1 = await saved(one.body._id);
    expect(group(c1)).toHaveLength(2);
    expect(c1!.seed).toBe('same-seed');
    expect(group(await saved(two.body._id))).toEqual(group(c1)); // same seed, same audience, same group
    expect(group(await saved(other.body._id))).not.toEqual(group(c1));

    // nobody of the control group got a notification from the campaign
    const notified = await Notification.find({ campaign: one.body._id }).distinct('user');
    expect(notified).toHaveLength(18);
    expect(notified.map(String).filter((id) => group(c1).includes(id))).toEqual([]);
  });

  it('control users do not use up their notification cap', async () => {
    const { zone, token } = await bigZone();
    // 3 campaigns with the SAME seed: the same 2 users are always held back, so they never reach the cap of 2
    for (const name of ['A', 'B', 'C']) await create(token, { name, target: target(zone), seed: 'fixed' });
    const campaignIds = await Campaign.find().distinct('_id');
    const controlIds = (await Campaign.findOne().lean())!.controlUsers.map(String);
    for (const id of controlIds) expect(await Notification.countDocuments({ user: id, campaign: { $in: campaignIds } })).toBe(0);
  });

  it('generates and saves a seed when none is given, and records the control group in the audit log', async () => {
    const { zone, token } = await bigZone();
    const res = await create(token, { name: 'No seed', target: target(zone) });
    expect(res.body.seed).toMatch(/^[0-9a-f]{12}$/);
    const entry = await AuditLog.findOne({ action: 'campaign.create' }).lean();
    expect((entry!.after as any).control).toBe(2);
    expect((entry!.after as any).seed).toBe(res.body.seed);
  });

  it('a campaign without control group stores none', async () => {
    const { zone, token } = await bigZone();
    const res = await create(token, { name: 'All', target: target(zone), controlGroup: false });
    const saved = await Campaign.findById(res.body._id).lean();
    expect(saved!.controlGroup).toBe(false);
    expect(saved!.controlUsers).toHaveLength(0);
    expect(await Notification.countDocuments({ campaign: res.body._id })).toBe(20);
  });
});
