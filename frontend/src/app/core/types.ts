// Shapes of the JSON returned by the API (see backend/src/models).

export type Role = 'admin' | 'moderator';
export type Reason = 'spam' | 'scam' | 'hateful' | 'other';
export type ReportStatus = 'open' | 'closed';
export type Action = 'dismiss' | 'remove_post' | 'warn_author' | 'suspend_author';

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

// ---- Notification campaigns (simulated) ----------------------------------------------------

export interface Zone {
  _id: string;
  name: string;
  city: string;
}

export type CampaignTargetType = 'all' | 'city' | 'zone';

export interface CampaignTarget {
  type: CampaignTargetType;
  id?: string;
}

export interface SendPlan {
  audience: number;
  control?: number; // users kept as the control group (nobody notified); missing on old campaigns
  seed?: string | null;
  scheduled: number;
  immediate: number;
  deferredQuietHours: number;
  deferredCap: number;
  skipped: number;
  firstSendAt: string | null;
  lastSendAt: string | null;
  slots?: { at: string; count: number }[]; // not in the list of campaigns
}

export interface Campaign {
  _id: string;
  name: string;
  message: string;
  target: CampaignTarget;
  startAt: string;
  createdAt: string;
  createdBy: { _id: string; email: string };
  plan: SendPlan;
}

export interface CampaignInput {
  name: string;
  message: string;
  target: CampaignTarget;
  startAt?: string; // ISO date, missing = now
  controlGroup?: boolean;
  seed?: string;
}

// ---- UI and infrastructure types (the matching values are in constants.ts) ------------------

export interface Session {
  token: string;
  user: SessionUser;
}

export type Theme = 'light' | 'dark';
export type Lang = 'en' | 'fr';
export type ViewMode = 'table' | 'cards';

// Filters of the queue, sent to GET /api/reports.
export interface ReportFilters {
  status: string;
  reason: string;
  city: string;
  q: string;
  page: number;
  limit: number;
}

// One group of the bar chart (a day: received vs processed).
export interface BarPoint {
  label: string;
  a: number;
  b: number;
}

// An action button of the decision form.
export interface DecisionActionOption {
  action: Action;
  adminOnly?: boolean;
}

// ---- Sidebar navigation ----------------------------------------------------------------------

export interface NavItem {
  labelKey: string; // translation key
  icon: string;
  route?: string; // no route = "coming soon" entry (shown disabled)
}

export interface NavSection {
  titleKey: string;
  adminOnly?: boolean;
  items: NavItem[];
}

// ---- Cache ---------------------------------------------------------------------------------

// A cache "solution". The app only talks to this interface, so the storage behind it
// (memory, nothing, or your own class) is chosen in one place: provideCache() in app.config.ts.
export interface CacheStore {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlMs: number): void;
  delete(key: string): void;
  deleteByPrefix(prefix: string): void;
  clear(): void;
}

export type CacheDriver = 'memory' | 'none';

export interface CacheOptions {
  driver: CacheDriver;
  maxEntries: number;
}

// Which GET requests are cached, and for how long.
export interface CacheRule {
  match: RegExp; // tested against the URL with its query string
  ttlMs: number;
}
