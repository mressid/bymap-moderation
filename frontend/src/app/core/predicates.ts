// Small named checks, so the code reads like a sentence (isAdmin(user)) instead of
// repeating string comparisons (user.role === 'admin') in components and templates.
import { LANGS, THEMES, VIEW_MODES } from './constants';
import { Action, Lang, Theme, ViewMode } from './types';

type MaybeUser = { role: string } | null | undefined;
type WithStatus = { status: string };

// ---- roles (accept "no user" so they can be used on a possibly empty session) -------------------
export const isAdmin = (user: MaybeUser) => user?.role === 'admin';
export const isModerator = (user: MaybeUser) => user?.role === 'moderator';

// ---- report status / decision action --------------------------------------------------------
export const isOpen = (report: WithStatus) => report.status === 'open';
export const isClosed = (report: WithStatus) => report.status === 'closed';
export const isDismiss = (action: Action | null) => action === 'dismiss';

// ---- theme, language, view mode: "is it this one?" and "is this text a valid one?" -------------
export const isDark = (theme: Theme) => theme === 'dark';
export const isFrench = (lang: Lang) => lang === 'fr';
export const isTableView = (view: ViewMode) => view === 'table';
export const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);
export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);
export const isViewMode = (value: unknown): value is ViewMode => VIEW_MODES.includes(value as ViewMode);

// ---- null ----------------------------------------------------------------------------------
export const isNull = (value: unknown): value is null => value === null;
export const isNotNull = <T>(value: T | null): value is T => value !== null;
