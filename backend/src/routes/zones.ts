import { Router } from 'express';
import { Zone } from '../models/Zone';
import { asyncHandler } from '../middleware/errors';
import { requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/roles';

export const zonesRouter = Router();
zonesRouter.use(requireAuth, requireRole('admin', 'moderator'));

// GET /api/zones  -> used by the campaign form to target a zone
zonesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(await Zone.find().sort({ name: 1 }).lean());
  }),
);
