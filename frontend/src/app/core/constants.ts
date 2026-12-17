// Every fixed value of the frontend lives here (types are in types.ts).
import { CacheDriver, CacheRule, DecisionActionOption, Lang, NavSection, Reason, Theme, ViewMode } from './types';

// ---- Time units ----------------------------------------------------------------------------
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;

// ---- Browser storage keys ----------------------------------------------------------------
export const STORAGE_KEYS = { session: 'session', lang: 'lang', theme: 'theme', queueView: 'queue-view' } as const;

// ---- Allowed values -----------------------------------------------------------------------
export const REASONS: Reason[] = ['spam', 'scam', 'hateful', 'other'];
export const THEMES: Theme[] = ['light', 'dark'];
export const LANGS: Lang[] = ['en', 'fr'];
export const VIEW_MODES: ViewMode[] = ['table', 'cards'];
export const DEFAULT_VIEW_MODE: ViewMode = 'table';
// Buttons of the decision form, in display order. "suspend" is only offered to admins.
export const DECISION_ACTIONS: DecisionActionOption[] = [
  { action: 'dismiss' },
  { action: 'remove_post' },
  { action: 'warn_author' },
  { action: 'suspend_author', adminOnly: true },
];

// ---- Sidebar -------------------------------------------------------------------------------
// An item without a route is shown disabled with a "Soon" badge (features that do not exist yet).
export const NAV_SECTIONS: NavSection[] = [
  {
    titleKey: 'nav.section.moderation',
    items: [
      { labelKey: 'nav.queue', icon: 'queue', route: '/queue' },
      { labelKey: 'nav.stats', icon: 'chart', route: '/stats' },
    ],
  },
  {
    titleKey: 'nav.section.workspace',
    items: [
      { labelKey: 'nav.zones', icon: 'pin' },
      { labelKey: 'nav.rules', icon: 'book' },
      { labelKey: 'nav.team', icon: 'users' },
    ],
  },
  {
    titleKey: 'nav.section.admin',
    adminOnly: true,
    items: [
      { labelKey: 'nav.campaigns', icon: 'megaphone', route: '/campaigns' },
      { labelKey: 'nav.audit', icon: 'shield', route: '/audit' },
      { labelKey: 'nav.users', icon: 'users' },
      { labelKey: 'nav.settings', icon: 'settings' },
    ],
  },
  {
    titleKey: 'nav.section.support',
    items: [
      { labelKey: 'nav.help', icon: 'help' },
      { labelKey: 'nav.feedback', icon: 'message' },
    ],
  },
];

// ---- Right panel ---------------------------------------------------------------------------
export const CLOCK_TIMEZONE = 'Africa/Tunis';
export const CLOCK_REFRESH_MS = 10 * SECOND_MS; // the clock shows minutes only
export const RAIL_QUICK_REASONS: Reason[] = ['spam', 'scam', 'hateful']; // shortcuts to the queue

// ---- Notification campaigns (same rules as the API, shown on the page) ----------------------
export const CAMPAIGN_QUIET_FROM = 22;
export const CAMPAIGN_QUIET_TO = 8;
export const CAMPAIGN_MAX_PER_DAY = 2;
export const CAMPAIGN_CONTROL_PERCENT = 10; // share of the audience kept as a control group
export const CAMPAIGN_SEED_MAX = 64;
export const CAMPAIGN_NAME_MAX = 80;
export const CAMPAIGN_MESSAGE_MAX = 280;

// ---- Business rules ------------------------------------------------------------------------
export const DECISION_REASON_MIN = 5; // same limits as the API
export const DECISION_REASON_MAX = 500;

// ---- Pagination ---------------------------------------------------------------------------
export const PAGE_SIZES = [10, 25, 50];
export const DEFAULT_PAGE_SIZE = 25;

// ---- Statistics ---------------------------------------------------------------------------
export const STATS_PERIODS = [7, 14, 30]; // choices of the period selector (days)
export const STATS_DEFAULT_DAYS = 30;
export const KPI_WINDOW_DAYS = 7; // dashboard cards compare the last 7 days with the 7 before
export const KPI_FETCH_DAYS = KPI_WINDOW_DAYS * 2;

// ---- Loading feedback ---------------------------------------------------------------------
export const SEARCH_DEBOUNCE_MS = 300; // wait for this much silence before searching
export const MIN_LOADING_MS = 250; // every API answer arrives after at least this long (0 = no delay)
export const LOADING_SHOW_DELAY_MS = 120; // the progress bar ignores requests faster than this
export const LOADING_MIN_VISIBLE_MS = 400; // once shown, the bar stays at least this long
export const LOADING_RESET_MS = 300; // after fading out, the bar goes back to 0
export const SKELETON_ROWS = 8;

// ---- Network ------------------------------------------------------------------------------
export const HTTP_TIMEOUT_MS = 15 * SECOND_MS; // an API call that takes longer fails with "timeout"

// ---- Cache --------------------------------------------------------------------------------
// The cache solution used by default. Use 'none' to switch caching off.
export const CACHE_DRIVER: CacheDriver = 'memory';
export const CACHE_MAX_ENTRIES = 200;
// GET requests that are cached. Anything else is never cached (decisions, audit log, report detail).
// Any write (POST...) clears the whole cache, so a decision is never followed by stale figures.
export const CACHE_RULES: CacheRule[] = [
  { match: /^\/api\/cities$/, ttlMs: 5 * MINUTE_MS }, // almost never changes
  { match: /^\/api\/zones$/, ttlMs: 5 * MINUTE_MS },
  { match: /^\/api\/stats(\?|$)/, ttlMs: 30 * SECOND_MS },
  { match: /^\/api\/reports\?/, ttlMs: 15 * SECOND_MS }, // queue pages: going back and forth is instant
];
