import mongoose, { Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';
import { config } from '../config';
import { City } from '../models/City';
import { Zone } from '../models/Zone';
import { User } from '../models/User';
import { Post } from '../models/Post';
import { Report } from '../models/Report';
import { DAY_MS as DAY, HOUR_MS as HOUR, MONGO_SERVER_SELECTION_TIMEOUT_MS, REASONS, SEED_BCRYPT_ROUNDS } from '../constants';
import { AuditLog } from '../models/AuditLog';
import { Campaign } from '../models/Campaign';
import { Notification } from '../models/Notification';
import { isClosed, isRegularUser, isRemovePost, isStaff, isSuspendAuthor, isWarnAuthor } from '../utils/predicates';

// Synthetic data only. Same seed => same dataset on every machine.
faker.seed(42);


const CITIES: Record<string, string[]> = {
  Tunis: ['Lac 1', 'La Marsa', 'Bardo', 'El Menzah'],
  Sfax: ['Sfax Centre', 'Sakiet Ezzit', 'Sakiet Eddaier'],
  Sousse: ['Sousse Medina', 'Khezama', 'Sahloul'],
};

const pick = <T>(items: readonly T[]): T => faker.helpers.arrayElement(items);

async function createUsers(zones: { _id: Types.ObjectId }[]) {
  const passwordHash = await bcrypt.hash(config.seedDemoPassword, SEED_BCRYPT_ROUNDS);
  // 1 admin + 2 moderators + 47 regular users = 50 users
  const accounts = [
    { email: 'admin@demo.test', role: 'admin' },
    { email: 'moderator1@demo.test', role: 'moderator' },
    { email: 'moderator2@demo.test', role: 'moderator' },
    // regular users live in a zone (round-robin, so every zone has users): campaigns target them by zone or city
    ...Array.from({ length: 47 }, (_, i) => ({ email: `user${i + 1}@demo.test`, role: 'user', zone: zones[i % zones.length]._id })),
  ];
  return User.insertMany(accounts.map((a) => ({ ...a, passwordHash })));
}

async function createCitiesAndZones() {
  const zones = [];
  for (const [cityName, zoneNames] of Object.entries(CITIES)) {
    const city = await City.create({ name: cityName });
    for (const name of zoneNames) zones.push(await Zone.create({ name, city: city._id }));
  }
  return zones; // 10 zones
}

// Two simulated campaigns already "sent", so that a new campaign meets the cap and the quiet hours in the demo:
// everybody got one 20 h ago, and Tunis got a second one 5 h ago (Tunis users are at the limit of 2 per 24 h).
async function createCampaignHistory(admin: { _id: Types.ObjectId }, users: { _id: Types.ObjectId; zone?: Types.ObjectId | null }[], tunisZones: Set<string>, now: number) {
  const history = [
    { name: 'Welcome to ByMap', message: 'Thanks for joining your neighbourhood on ByMap.', type: 'all', hoursAgo: 20, audience: users },
    { name: 'Tunis neighbourhood alert', message: 'Road works this weekend in Tunis.', type: 'city', hoursAgo: 5, audience: users.filter((u) => u.zone && tunisZones.has(String(u.zone))) },
  ] as const;
  for (const h of history) {
    const sendAt = new Date(now - h.hoursAgo * HOUR);
    const n = h.audience.length;
    const campaign = await Campaign.create({
      name: h.name,
      message: h.message,
      target: { type: h.type },
      startAt: sendAt,
      createdBy: admin._id,
      createdAt: sendAt,
      plan: { audience: n, scheduled: n, immediate: n, deferredQuietHours: 0, deferredCap: 0, skipped: 0, firstSendAt: sendAt, lastSendAt: sendAt, slots: [{ at: sendAt, count: n }] },
    });
    await Notification.insertMany(h.audience.map((u) => ({ user: u._id, campaign: campaign._id, sendAt })));
  }
}

function buildPosts(authors: { _id: Types.ObjectId }[], zones: { _id: Types.ObjectId }[], now: number) {
  return Array.from({ length: 200 }, () => ({
    author: pick(authors)._id,
    zone: pick(zones)._id,
    text: faker.lorem.sentences({ min: 1, max: 3 }),
    createdAt: new Date(now - faker.number.int({ min: 0, max: 40 * DAY })),
  }));
}

export async function runSeed() {
  if (!config.seedDemoPassword) throw new Error('SEED_DEMO_PASSWORD is required in .env (see .env.example)');
  const now = Date.now();
  // Start from a clean database (dev only: this wipes every collection).
  await Promise.all([
    City.deleteMany({}),
    Zone.deleteMany({}),
    User.deleteMany({}),
    Post.deleteMany({}),
    Report.deleteMany({}),
    AuditLog.deleteMany({}),
    Campaign.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const zones = await createCitiesAndZones();
  const users = await createUsers(zones);
  const staff = users.filter(isStaff);
  const regulars = users.filter(isRegularUser);
  const cityOfZone = new Map(zones.map((z) => [String(z._id), z.city]));

  const posts = await Post.insertMany(buildPosts(regulars, zones, now));

  // 60 reports on 45 distinct posts (so some posts get several reports), spread over the last 30 days.
  const reportedPosts = faker.helpers.shuffle([...posts]).slice(0, 45);
  const reports = Array.from({ length: 60 }, (_, i) => {
    const post = i < 45 ? reportedPosts[i] : pick(reportedPosts);
    const earliest = Math.max(post.createdAt.getTime(), now - 30 * DAY);
    return {
      _id: new Types.ObjectId(), // known up front so audit entries can point to the report
      post: post._id,
      reporter: pick(regulars.filter((u) => !u._id.equals(post.author)))._id,
      city: cityOfZone.get(String(post.zone))!,
      reason: REASONS[i % REASONS.length], // guarantees every reason is present
      status: 'open' as 'open' | 'closed',
      createdAt: new Date(faker.number.int({ min: earliest, max: now - HOUR })),
      decision: undefined as any,
      closedAt: undefined as Date | undefined,
    };
  });

  // Decide ~55% of the reported posts. A decision closes every report of that post.
  const auditEntries: any[] = [];
  for (const post of reportedPosts) {
    if (!faker.datatype.boolean(0.55)) continue;
    const action = pick(['dismiss', 'remove_post', 'warn_author', 'suspend_author'] as const);
    // only an admin may suspend (same rule as the API)
    const by = isSuspendAuthor(action) ? staff[0] : pick(staff);
    const postReports = reports.filter((r) => r.post.equals(post._id));
    const lastCreated = Math.max(...postReports.map((r) => r.createdAt.getTime()));
    const at = new Date(Math.min(lastCreated + faker.number.int({ min: HOUR, max: 72 * HOUR }), now - 60000));
    const reason = `Seed decision: ${action}`;

    for (const r of postReports) {
      r.status = 'closed';
      r.closedAt = at;
      r.decision = { action, reason, by: by._id, at };
    }
    if (isRemovePost(action)) await Post.updateOne({ _id: post._id }, { status: 'removed' });
    if (isWarnAuthor(action)) await User.updateOne({ _id: post.author }, { status: 'warned', $inc: { warnings: 1 } });
    if (isSuspendAuthor(action)) await User.updateOne({ _id: post.author }, { status: 'suspended' });

    auditEntries.push({
      actor: by._id,
      action: 'report.decide',
      targetType: 'report', // same shape as the real decision service
      targetId: postReports[0]._id,
      reason,
      before: { reportsOpen: postReports.length },
      after: { reportsClosed: postReports.length, action },
      at,
    });
  }

  await Report.insertMany(reports);
  const tunisId = (await City.findOne({ name: 'Tunis' }))!._id;
  await createCampaignHistory(staff[0], regulars, new Set(zones.filter((z) => z.city.equals(tunisId)).map((z) => String(z._id))), now);
  await AuditLog.insertMany(auditEntries);

  const closed = reports.filter(isClosed).length;
  console.log(
    `Seeded: ${Object.keys(CITIES).length} cities, ${zones.length} zones, ${users.length} users, ` +
      `${posts.length} posts, ${reports.length} reports (${closed} closed), ${auditEntries.length} audit entries`,
  );
  console.log('Demo accounts use the password set in SEED_DEMO_PASSWORD (.env).');
}

// Run only when called as a script (npm run seed), not when imported by tests.
if (require.main === module) {
  mongoose
    .connect(config.mongoUri, { serverSelectionTimeoutMS: MONGO_SERVER_SELECTION_TIMEOUT_MS })
    .then(runSeed)
    .then(() => mongoose.disconnect())
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
