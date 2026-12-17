import { Router } from 'express';
import { City } from '../models/City';
import { asyncHandler } from '../middleware/errors';
import { requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/roles';

export const citiesRouter = Router();
citiesRouter.use(requireAuth, requireRole('admin', 'moderator'));

// GET /api/cities  -> used by the UI to fill the city filter
citiesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(await City.find().sort({ name: 1 }).lean());
  }),
);
