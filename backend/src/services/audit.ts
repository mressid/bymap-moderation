import { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog';

export interface AuditEntry {
  actor: string | Types.ObjectId;
  action: string;
  targetType: string;
  targetId: string | Types.ObjectId;
  reason?: string;
  before?: unknown;
  after?: unknown;
}

// The only way the app writes to the audit log. It only ever creates:
// there is no update or delete function anywhere (append-only).
export function logAction(entry: AuditEntry) {
  return AuditLog.create({ ...entry, at: new Date() });
}
