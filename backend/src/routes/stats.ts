import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errors';
import { requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { STATS_DEFAULT_DAYS, STATS_MAX_DAYS } from '../constants';
import { getStats } from '../services/stats';

export const statsRouter = Router();
statsRouter.use(requireAuth, requireRole('admin', 'moderator'));

const querySchema = z.object({ days: z.coerce.number().int().min(1).max(STATS_MAX_DAYS).default(STATS_DEFAULT_DAYS) });

// GET /api/stats?days=30
statsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { days } = querySchema.parse(req.query);
    res.json(await getStats(days));
  }),
);
