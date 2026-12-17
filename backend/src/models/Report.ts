import { Schema, model, InferSchemaType } from 'mongoose';

export const REASONS = ['spam', 'scam', 'hateful', 'other'] as const;
export const REPORT_STATUSES = ['open', 'closed'] as const;
export const ACTIONS = ['dismiss', 'remove_post', 'warn_author', 'suspend_author'] as const;

// Filled in when a moderator decides on the report.
const decisionSchema = new Schema(
  {
    action: { type: String, enum: ACTIONS, required: true },
    reason: { type: String, required: true }, // written justification (mandatory)
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, required: true },
  },
  { _id: false },
);

const reportSchema = new Schema(
  {
    post: { type: Schema.Types.ObjectId, ref: 'Post', required: true, index: true },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    // Denormalized copy of post.zone.city: makes the city filter and the
    // per-city stats a simple field match instead of a 3-level join.
    city: { type: Schema.Types.ObjectId, ref: 'City', required: true, index: true },
    reason: { type: String, enum: REASONS, required: true, index: true },
    status: { type: String, enum: REPORT_STATUSES, default: 'open', required: true, index: true },
    decision: { type: decisionSchema, default: undefined },
    closedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type ReportDoc = InferSchemaType<typeof reportSchema>;
export const Report = model('Report', reportSchema);
