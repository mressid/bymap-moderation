import { Router } from 'express';
import { z } from 'zod';
import { Post } from '../models/Post';
import { Report } from '../models/Report';
import { ACTIONS, DECISION_REASON_MAX, DECISION_REASON_MIN, QUERY_MAX_TIME_MS, REASONS, REPORT_STATUSES, SEARCH_MAX_LENGTH, SEARCH_MAX_MATCHES } from '../constants';
import { asyncHandler, HttpError } from '../middleware/errors';
import { requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { decideReport } from '../services/moderation';
import { objectIdSchema } from '../utils/objectId';
import { paginationSchema, toSkip } from '../utils/pagination';
import { isDefined } from '../utils/predicates';

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireRole('admin', 'moderator'));

const listSchema = paginationSchema.extend({
  status: z.enum(REPORT_STATUSES).optional(),
  reason: z.enum(REASONS).optional(),
  city: objectIdSchema.optional(),
  q: z.string().trim().min(1).max(SEARCH_MAX_LENGTH).optional(), // search words in the post text
});

const decisionSchema = z.object({
  action: z.enum(ACTIONS),
  // A written justification is mandatory. trim() so "   " does not count.
  reason: z.string().trim().min(DECISION_REASON_MIN, `A written reason (min ${DECISION_REASON_MIN} characters) is required`).max(DECISION_REASON_MAX),
});

// GET /api/reports?status=open&reason=spam&city=<id>&page=1&limit=20  -> oldest first
reportsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, q, ...filters } = listSchema.parse(req.query);
    const p = { page, limit };
    // undefined filters are simply ignored by the query below
    const query: Record<string, unknown> = Object.fromEntries(Object.entries(filters).filter(([, v]) => isDefined(v)));

    // Search: find the posts matching the words (text index), then keep the reports on those posts.
    if (q) {
      const posts = await Post.find({ $text: { $search: q } }).select('_id').limit(SEARCH_MAX_MATCHES).maxTimeMS(QUERY_MAX_TIME_MS).lean();
      query.post = { $in: posts.map((x) => x._id) };
    }

    const [items, total] = await Promise.all([
      Report.find(query)
        .sort({ createdAt: 1, _id: 1 }) // oldest -> newest ( _id keeps the order stable between pages)
        .skip(toSkip(p))
        .limit(limit)
        .maxTimeMS(QUERY_MAX_TIME_MS)
        .populate('post', 'text status')
        .populate('city', 'name')
        .lean(),
      Report.countDocuments(query),
    ]);
    res.json({ items, total, page, limit });
  }),
);

// GET /api/reports/:id  -> the report with its post, author, zone and city
reportsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    const report = await Report.findById(id)
      .populate({
        path: 'post',
        populate: [
          { path: 'author', select: 'email status warnings' },
          { path: 'zone', select: 'name' },
        ],
      })
      .populate('reporter', 'email')
      .populate('city', 'name')
      .populate('decision.by', 'email')
      .lean();
    if (!report) throw new HttpError(404, 'Report not found');

    // How many reports a decision on this post will close (this one included).
    const openOnPost = await Report.countDocuments({ post: (report.post as any)._id, status: 'open' });
    res.json({ ...report, openReportsOnPost: openOnPost });
  }),
);

// POST /api/reports/:id/decision  { action, reason }
reportsRouter.post(
  '/:id/decision',
  asyncHandler(async (req, res) => {
    const reportId = objectIdSchema.parse(req.params.id);
    const { action, reason } = decisionSchema.parse(req.body);
    const report = await decideReport({ reportId, actor: req.user!, action, reason });
    res.json(report);
  }),
);
