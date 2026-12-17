import { Router } from 'express';
import { AuditLog } from '../models/AuditLog';
import { asyncHandler } from '../middleware/errors';
import { requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { paginationSchema, toSkip } from '../utils/pagination';

export const auditLogsRouter = Router();

// Admin only, for every method.
auditLogsRouter.use(requireAuth, requireRole('admin'));

// GET /api/audit-logs?page=1&limit=20  -> newest first
auditLogsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const p = paginationSchema.parse(req.query);
    const [items, total] = await Promise.all([
      AuditLog.find().sort({ at: -1 }).skip(toSkip(p)).limit(p.limit).populate('actor', 'email role').lean(),
      AuditLog.countDocuments(),
    ]);
    res.json({ items, total, page: p.page, limit: p.limit });
  }),
);

// Append-only: the log cannot be changed through the API. Any other method => 405.
auditLogsRouter.use((_req, res) => {
  res.status(405).set('Allow', 'GET').json({ error: 'Audit log is read-only' });
});
