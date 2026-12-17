// Every fixed value of the backend lives here: allowed values, business rules, timeouts and cache settings.
// (Types are in types.ts, values that depend on the environment are in config.ts.)

// ---- Allowed values (used by the Mongoose schemas and by zod validation) -------------------
export const ROLES = ['admin', 'moderator', 'user'] as const;
export const USER_STATUSES = ['active', 'warned', 'suspended'] as const;
export const POST_STATUSES = ['visible', 'removed'] as const;
export const REASONS = ['spam', 'scam', 'hateful', 'other'] as const;
export const REPORT_STATUSES = ['open', 'closed'] as const;
export const ACTIONS = ['dismiss', 'remove_post', 'warn_author', 'suspend_author'] as const;

// ---- Time units -----------------------------------------------------------------------------
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

// ---- Business rules -------------------------------------------------------------------------
export const DECISION_REASON_MIN = 5; // a decision needs a written reason of at least this length
export const DECISION_REASON_MAX = 500;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_MAX_MATCHES = 1000; // search keeps the first N matching posts
export const STATS_DEFAULT_DAYS = 30;
export const STATS_MAX_DAYS = 90;
export const STATS_TIMEZONE = 'Africa/Tunis'; // days are bucketed as seen in Tunis
export const DEFAULT_JWT_EXPIRES_IN = '2h';
export const SEED_BCRYPT_ROUNDS = 10;

// ---- Notification campaigns (simulated) ---------------------------------------------------
export const CAMPAIGN_TARGET_TYPES = ['all', 'city', 'zone'] as const;
export const CAMPAIGN_TIMEZONE = 'Africa/Tunis'; // quiet hours are read in Tunis time
export const QUIET_HOURS_START = 22; // no notification from 22:00 ...
export const QUIET_HOURS_END = 8; // ... until 08:00
export const CAMPAIGN_MAX_PER_WINDOW = 2; // at most 2 notifications per user ...
export const CAMPAIGN_WINDOW_MS = DAY_MS; // ... in any 24 hours
export const CAMPAIGN_SLOT_MS = HOUR_MS; // the send plan groups sends by hour
export const CAMPAIGN_MAX_PLAN_STEPS = 20; // safety limit when searching a user's next possible time
export const CAMPAIGN_HISTORY_AHEAD_MS = 14 * DAY_MS; // planned sends this far ahead count for the cap
export const CAMPAIGN_CONTROL_RATIO = 0.1; // share of the audience kept as a control group (not notified)
export const CAMPAIGN_SEED_MAX = 64;
export const CAMPAIGN_PREVIEW_SEED = 'preview'; // seed used by a preview that is not given one
export const CAMPAIGN_NAME_MAX = 80;
export const CAMPAIGN_MESSAGE_MAX = 280;

// ---- Timeouts (milliseconds) ----------------------------------------------------------------
export const MONGO_SERVER_SELECTION_TIMEOUT_MS = 5 * SECOND_MS; // give up connecting to MongoDB after this
export const MONGO_SOCKET_TIMEOUT_MS = 30 * SECOND_MS; // drop a connection that stays silent this long
export const QUERY_MAX_TIME_MS = 10 * SECOND_MS; // MongoDB aborts a slow query/aggregation (maxTimeMS)
export const REQUEST_TIMEOUT_MS = 15 * SECOND_MS; // the API answers 503 if a request takes longer
