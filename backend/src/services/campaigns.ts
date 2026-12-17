import { randomBytes } from 'crypto';
import { Types } from 'mongoose';
import { CAMPAIGN_HISTORY_AHEAD_MS, CAMPAIGN_PREVIEW_SEED, CAMPAIGN_WINDOW_MS, QUERY_MAX_TIME_MS } from '../constants';
import { HttpError } from '../middleware/errors';
import { Campaign } from '../models/Campaign';
import { City } from '../models/City';
import { Notification } from '../models/Notification';
import { User } from '../models/User';
import { Zone } from '../models/Zone';
import { CampaignTarget, PlanEntry, SendPlan } from '../types';
import { logAction } from './audit';
import { splitControlGroup } from './controlGroup';
import { buildPlan } from './sendPlan';

// Everything here is a SIMULATION: no notification is ever really sent.

/**
 * The users a campaign is aimed at: regular users (not staff) who are not suspended,
 * in the whole app, in one city (through their home zone) or in one zone.
 */
export async function resolveAudience(target: CampaignTarget): Promise<Types.ObjectId[]> {
  const filter: Record<string, unknown> = { role: 'user', status: { $ne: 'suspended' } };

  if (target.type === 'zone') {
    if (!(await Zone.exists({ _id: target.id }))) throw new HttpError(404, 'Zone not found');
    filter.zone = target.id;
  } else if (target.type === 'city') {
    if (!(await City.exists({ _id: target.id }))) throw new HttpError(404, 'City not found');
    const zones = await Zone.find({ city: target.id }).select('_id').lean();
    filter.zone = { $in: zones.map((z) => z._id) };
  }

  const users = await User.find(filter).select('_id').maxTimeMS(QUERY_MAX_TIME_MS).lean();
  return users.map((u) => u._id);
}

// The notifications each user already got (or has planned) around the start time: what the cap is counted on.
async function loadHistory(userIds: string[], startAt: Date): Promise<Map<string, Date[]>> {
  const rows = await Notification.find({
    user: { $in: userIds },
    sendAt: { $gte: new Date(startAt.getTime() - CAMPAIGN_WINDOW_MS), $lte: new Date(startAt.getTime() + CAMPAIGN_HISTORY_AHEAD_MS) },
  })
    .select('user sendAt')
    .maxTimeMS(QUERY_MAX_TIME_MS)
    .lean();
  const history = new Map<string, Date[]>();
  for (const r of rows) {
    const key = String(r.user);
    history.set(key, [...(history.get(key) ?? []), r.sendAt]);
  }
  return history;
}

interface PlanOptions {
  controlGroup: boolean; // keep a random 10% of the audience out of the sending
  seed: string; // makes that random choice repeatable
}

/**
 * Computes the send plan of a campaign without saving anything:
 * audience -> control group taken out (random but reproducible) -> the others planned with the quiet hours and the cap.
 */
export async function previewCampaign(
  target: CampaignTarget,
  startAt: Date,
  { controlGroup, seed }: PlanOptions = { controlGroup: false, seed: CAMPAIGN_PREVIEW_SEED },
): Promise<{ plan: SendPlan; entries: PlanEntry[]; controlUserIds: string[] }> {
  const audienceIds = (await resolveAudience(target)).map(String);
  // The control group is chosen BEFORE planning: its users receive nothing, so they never count in the cap.
  const { control, notified } = controlGroup ? splitControlGroup(audienceIds, seed) : { control: [], notified: audienceIds };

  const history = await loadHistory(notified, startAt);
  const { plan, entries } = buildPlan(notified.map((userId) => ({ userId, existing: history.get(userId) ?? [] })), startAt);

  return {
    plan: { ...plan, audience: audienceIds.length, control: control.length, seed: controlGroup ? seed : null },
    entries,
    controlUserIds: control,
  };
}

interface CreateInput {
  name: string;
  message: string;
  target: CampaignTarget;
  startAt: Date;
  actorId: string;
  controlGroup: boolean;
  seed?: string; // missing = a random one is generated and saved, so the group can be found again
}

/** Saves the campaign and its simulated notifications, so that later campaigns count them in the cap. */
export async function createCampaign({ name, message, target, startAt, actorId, controlGroup, seed = randomBytes(6).toString('hex') }: CreateInput) {
  const { plan, entries, controlUserIds } = await previewCampaign(target, startAt, { controlGroup, seed });

  const campaign = await Campaign.create({
    name,
    message,
    target: { type: target.type, ...(target.id && { id: target.id }) },
    startAt,
    createdBy: actorId,
    controlGroup,
    ...(controlGroup && { seed, controlUsers: controlUserIds }),
    plan,
  });
  if (entries.length > 0) {
    await Notification.insertMany(entries.map((e) => ({ user: e.userId, campaign: campaign._id, sendAt: e.sendAt })));
  }

  await logAction({
    actor: actorId,
    action: 'campaign.create',
    targetType: 'campaign',
    targetId: campaign._id,
    after: { name, target, audience: plan.audience, control: plan.control, seed: plan.seed, scheduled: plan.scheduled, skipped: plan.skipped },
  });
  return campaign;
}
