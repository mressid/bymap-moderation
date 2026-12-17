// Shared TypeScript types of the backend. The matching values are in constants.ts.
import { Types } from 'mongoose';
import { ACTIONS, CAMPAIGN_TARGET_TYPES, POST_STATUSES, REASONS, REPORT_STATUSES, ROLES, USER_STATUSES } from './constants';

export type Role = (typeof ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type PostStatus = (typeof POST_STATUSES)[number];
export type Reason = (typeof REASONS)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type Action = (typeof ACTIONS)[number];

export type CampaignTargetType = (typeof CAMPAIGN_TARGET_TYPES)[number];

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

// ---- Notification campaigns ---------------------------------------------------------------

// Who a campaign is aimed at: everybody, one city, or one zone (id = city or zone id).
export interface CampaignTarget {
  type: CampaignTargetType;
  id?: string;
}

// Why a user's notification is not sent at the campaign's start time.
export type DeferReason = 'quiet_hours' | 'cap';

// One user's place in the send plan.
export interface PlanEntry {
  userId: string;
  sendAt: Date;
  deferredBy: DeferReason[]; // empty = sent at the start time
}

// What the audience looks like once the rules are applied.
export interface SendPlan {
  audience: number; // users targeted
  control: number; // users kept as the control group: they get nothing
  seed: string | null; // seed of the random choice of the control group
  scheduled: number; // users who will get the notification (audience - control - skipped)
  immediate: number; // sent at the start time, nothing in the way
  deferredQuietHours: number; // pushed back because of the quiet hours
  deferredCap: number; // pushed back because they already got 2 notifications in 24 h
  skipped: number; // no possible time found
  firstSendAt: Date | null;
  lastSendAt: Date | null;
  slots: { at: Date; count: number }[]; // number of sends per hour
}
