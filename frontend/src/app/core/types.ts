// Shapes of the JSON returned by the API (see backend/src/models).

export type Role = 'admin' | 'moderator';
export type Reason = 'spam' | 'scam' | 'hateful' | 'other';
export type ReportStatus = 'open' | 'closed';
export type Action = 'dismiss' | 'remove_post' | 'warn_author' | 'suspend_author';

export const REASONS: Reason[] = ['spam', 'scam', 'hateful', 'other'];

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface City {
  _id: string;
  name: string;
}

export interface Decision {
  action: Action;
  reason: string;
  by: { _id: string; email: string } | string;
  at: string;
}

export interface ReportListItem {
  _id: string;
  reason: Reason;
  status: ReportStatus;
  createdAt: string;
  closedAt?: string;
  city: City;
  post: { _id: string; text: string; status: 'visible' | 'removed' };
}

export interface ReportDetail {
  _id: string;
  reason: Reason;
  status: ReportStatus;
  createdAt: string;
  closedAt?: string;
  city: City;
  reporter: { _id: string; email: string };
  post: {
    _id: string;
    text: string;
    status: 'visible' | 'removed';
    createdAt: string;
    zone: { _id: string; name: string };
    author: { _id: string; email: string; status: string; warnings: number };
  };
  decision?: Decision;
  openReportsOnPost: number;
}

export interface AuditEntry {
  _id: string;
  at: string;
  actor: { _id: string; email: string; role: string };
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  before?: unknown;
  after?: unknown;
}

export interface Stats {
  days: number;
  totals: { received: number; processed: number };
  meanHandlingHours: number | null;
  open: { count: number; oldestAt: string | null };
  perDay: { date: string; received: number; processed: number; meanHandlingHours: number | null }[];
  perCity: { cityId: string; city: string; received: number; processed: number; meanHandlingHours: number | null }[];
}
