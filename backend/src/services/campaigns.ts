import { Types } from 'mongoose';
import { CAMPAIGN_HISTORY_AHEAD_MS, CAMPAIGN_WINDOW_MS, QUERY_MAX_TIME_MS } from '../constants';
import { HttpError } from '../middleware/errors';
import { Campaign } from '../models/Campaign';
import { City } from '../models/City';
import { Notification } from '../models/Notification';
import { User } from '../models/User';
import { Zone } from '../models/Zone';
import { CampaignTarget, PlanEntry, SendPlan } from '../types';
import { logAction } from './audit';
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
async function loadHistory(userIds: Types.ObjectId[], startAt: Date): Promise<Map<string, Date[]>> {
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

/** Computes the send plan of a campaign without saving anything. */
export async function previewCampaign(target: CampaignTarget, startAt: Date): Promise<{ plan: SendPlan; entries: PlanEntry[] }> {
  const userIds = await resolveAudience(target);
  const history = await loadHistory(userIds, startAt);
  const audience = userIds.map((id) => ({ userId: String(id), existing: history.get(String(id)) ?? [] }));
  return buildPlan(audience, startAt);
}

interface CreateInput {
  name: string;
  message: string;
  target: CampaignTarget;
  startAt: Date;
  actorId: string;
}

/** Saves the campaign and its simulated notifications, so that later campaigns count them in the cap. */
export async function createCampaign({ name, message, target, startAt, actorId }: CreateInput) {
  const { plan, entries } = await previewCampaign(target, startAt);

  const campaign = await Campaign.create({
    name,
    message,
    target: { type: target.type, ...(target.id && { id: target.id }) },
    startAt,
    createdBy: actorId,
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
    after: { name, target, audience: plan.audience, scheduled: plan.scheduled, skipped: plan.skipped },
  });
  return campaign;
}
