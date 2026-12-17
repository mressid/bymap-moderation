import { Report, ACTIONS } from '../models/Report';
import { Post } from '../models/Post';
import { User } from '../models/User';
import { HttpError } from '../middleware/errors';
import { AuthUser } from '../middleware/auth';
import { logAction } from './audit';

export type Action = (typeof ACTIONS)[number];

interface DecideInput {
  reportId: string;
  actor: AuthUser;
  action: Action;
  reason: string;
}

/**
 * Apply a moderator's decision on a report.
 *
 * 1. check permissions (only an admin may suspend)
 * 2. atomically close the report (a second moderator deciding at the same time gets 409)
 * 3. apply the effect (remove the post / warn / suspend the author)
 * 4. close the other open reports of the same post (all actions except "dismiss")
 * 5. write ONE audit entry with the state before and after
 *
 * Standalone MongoDB has no multi-document transaction, so this is "transaction-like":
 * step 2 is the atomic guard, the other steps are idempotent updates (see README, known limits).
 */
export async function decideReport({ reportId, actor, action, reason }: DecideInput) {
  if (action === 'suspend_author' && actor.role !== 'admin') {
    throw new HttpError(403, 'Only an admin can suspend an account');
  }

  const report = await Report.findById(reportId);
  if (!report) throw new HttpError(404, 'Report not found');
  const post = await Post.findById(report.post);
  if (!post) throw new HttpError(404, 'Post not found');
  const author = await User.findById(post.author);
  if (!author) throw new HttpError(404, 'Author not found');
  if (author.role !== 'user' && action !== 'dismiss') {
    throw new HttpError(409, 'Staff accounts cannot be sanctioned through a report');
  }

  const before = {
    report: { status: report.status },
    post: { status: post.status },
    author: { status: author.status, warnings: author.warnings },
  };

  // Step 2: only one decision can win. Others find status != 'open' and get 409.
  const at = new Date();
  const decision = { action, reason, by: actor.id, at };
  const claimed = await Report.findOneAndUpdate(
    { _id: report._id, status: 'open' },
    { status: 'closed', closedAt: at, decision },
  );
  if (!claimed) throw new HttpError(409, 'Report is already closed');

  // Step 3: effect on the post or its author.
  if (action === 'remove_post') {
    await Post.updateOne({ _id: post._id }, { status: 'removed' });
  } else if (action === 'warn_author') {
    // a suspended author stays suspended
    const status = author.status === 'suspended' ? 'suspended' : 'warned';
    await User.updateOne({ _id: author._id }, { status, $inc: { warnings: 1 } });
  } else if (action === 'suspend_author') {
    await User.updateOne({ _id: author._id }, { status: 'suspended' });
  }

  // Step 4: a decision on the post closes all its other open reports.
  let closedSiblingIds: string[] = [];
  if (action !== 'dismiss') {
    const siblings = await Report.find({ post: post._id, status: 'open' }).select('_id').lean();
    closedSiblingIds = siblings.map((s) => String(s._id));
    await Report.updateMany({ _id: { $in: siblings.map((s) => s._id) }, status: 'open' }, { status: 'closed', closedAt: at, decision });
  }

  // Step 5: audit.
  const [postAfter, authorAfter] = await Promise.all([Post.findById(post._id), User.findById(author._id)]);
  await logAction({
    actor: actor.id,
    action: 'report.decide',
    targetType: 'report',
    targetId: report._id,
    reason,
    before,
    after: {
      report: { status: 'closed', decision: action },
      post: { status: postAfter!.status },
      author: { status: authorAfter!.status, warnings: authorAfter!.warnings },
      alsoClosedReports: closedSiblingIds,
    },
  });

  return Report.findById(report._id);
}
