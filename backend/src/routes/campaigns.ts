import { Router } from 'express';
import { z } from 'zod';
import { CAMPAIGN_MESSAGE_MAX, CAMPAIGN_NAME_MAX, CAMPAIGN_PREVIEW_SEED, CAMPAIGN_SEED_MAX } from '../constants';
import { asyncHandler, HttpError } from '../middleware/errors';
import { requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { Campaign } from '../models/Campaign';
import { createCampaign, previewCampaign } from '../services/campaigns';
import { objectIdSchema } from '../utils/objectId';
import { paginationSchema, toSkip } from '../utils/pagination';

// Simulated notification campaigns: admin only.
export const campaignsRouter = Router();
campaignsRouter.use(requireAuth, requireRole('admin'));

const targetSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('all') }),
  z.object({ type: z.literal('city'), id: objectIdSchema }),
  z.object({ type: z.literal('zone'), id: objectIdSchema }),
]);

const previewSchema = z.object({
  target: targetSchema,
  startAt: z.coerce.date().optional(), // default: now
  controlGroup: z.boolean().default(true), // keep a random 10% of the audience out of the sending
  seed: z.string().trim().min(1).max(CAMPAIGN_SEED_MAX).optional(), // same seed = same control group
});

const createSchema = previewSchema.extend({
  name: z.string().trim().min(1).max(CAMPAIGN_NAME_MAX),
  message: z.string().trim().min(1).max(CAMPAIGN_MESSAGE_MAX),
});

// POST /api/campaigns/preview  { target, startAt? } -> the send plan, nothing is saved
campaignsRouter.post(
  '/preview',
  asyncHandler(async (req, res) => {
    const { target, startAt, controlGroup, seed } = previewSchema.parse(req.body);
    const { plan } = await previewCampaign(target, startAt ?? new Date(), { controlGroup, seed: seed ?? CAMPAIGN_PREVIEW_SEED });
    res.json(plan);
  }),
);

// POST /api/campaigns  { name, message, target, startAt? } -> saves the (simulated) campaign
campaignsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createSchema.parse(req.body);
    const campaign = await createCampaign({ ...input, startAt: input.startAt ?? new Date(), actorId: req.user!.id });
    res.status(201).json(campaign);
  }),
);

// GET /api/campaigns?page=1&limit=20  -> newest first (without the hourly slots, see the detail for those)
campaignsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const p = paginationSchema.parse(req.query);
    const [items, total] = await Promise.all([
      Campaign.find().sort({ createdAt: -1 }).skip(toSkip(p)).limit(p.limit).select('-plan.slots -controlUsers').populate('createdBy', 'email').lean(),
      Campaign.countDocuments(),
    ]);
    res.json({ items, total, page: p.page, limit: p.limit });
  }),
);

// GET /api/campaigns/:id  -> the campaign with its full send plan
campaignsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const campaign = await Campaign.findById(objectIdSchema.parse(req.params.id)).populate('createdBy', 'email').lean();
    if (!campaign) throw new HttpError(404, 'Campaign not found');
    res.json(campaign);
  }),
);
