// Shared TypeScript types of the backend. The matching values are in constants.ts.
import { Types } from 'mongoose';
import { ACTIONS, POST_STATUSES, REASONS, REPORT_STATUSES, ROLES, USER_STATUSES } from './constants';

export type Role = (typeof ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type PostStatus = (typeof POST_STATUSES)[number];
export type Reason = (typeof REASONS)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type Action = (typeof ACTIONS)[number];

// Who is calling: put on req.user by the auth middleware.
export interface AuthUser {
  id: string;
  role: Role;
}

// One line of the audit log, as given to logAction().
export interface AuditEntry {
  actor: string | Types.ObjectId;
  action: string;
  targetType: string;
  targetId: string | Types.ObjectId;
  reason?: string;
  before?: unknown;
  after?: unknown;
}

// Input of the decision service.
export interface DecideInput {
  reportId: string;
  actor: AuthUser;
  action: Action;
  reason: string;
}

// Page requested by a list endpoint.
export interface PageRequest {
  page: number;
  limit: number;
}
