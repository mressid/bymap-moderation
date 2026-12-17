import { AuditLog } from '../models/AuditLog';
import { AuditEntry } from '../types';

// The only way the app writes to the audit log. It only ever creates:
// there is no update or delete function anywhere (append-only).
export function logAction(entry: AuditEntry) {
  return AuditLog.create({ ...entry, at: new Date() });
}
