import { Schema, model, InferSchemaType } from 'mongoose';

// Append-only journal: the API only exposes GET, and the service only ever calls create().
const auditLogSchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true },     // e.g. "report.decide", "auth.login"
  targetType: { type: String, required: true }, // "report" | "post" | "user" ...
  targetId: { type: Schema.Types.ObjectId, required: true },
  reason: { type: String },                     // decision justification, when relevant
  before: { type: Schema.Types.Mixed },         // state before the action
  after: { type: Schema.Types.Mixed },          // state after the action
  at: { type: Date, default: Date.now, required: true, index: true },
});

export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;
export const AuditLog = model('AuditLog', auditLogSchema);
