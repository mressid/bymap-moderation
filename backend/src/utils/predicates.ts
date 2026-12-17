// Small named checks, so the code reads like a sentence (isAdmin(user)) instead of
// repeating string comparisons (user.role === 'admin') everywhere.
import { Action } from '../types';

type WithRole = { role: string };
type WithStatus = { status: string };

// ---- roles ----------------------------------------------------------------------------------
export const isAdmin = (user: WithRole) => user.role === 'admin';
export const isModerator = (user: WithRole) => user.role === 'moderator';
export const isRegularUser = (user: WithRole) => user.role === 'user';
export const isStaff = (user: WithRole) => isAdmin(user) || isModerator(user);

// ---- decision actions -----------------------------------------------------------------------
export const isDismiss = (action: Action) => action === 'dismiss';
export const isRemovePost = (action: Action) => action === 'remove_post';
export const isWarnAuthor = (action: Action) => action === 'warn_author';
export const isSuspendAuthor = (action: Action) => action === 'suspend_author';

// ---- statuses -------------------------------------------------------------------------------
export const isOpen = (report: WithStatus) => report.status === 'open';
export const isClosed = (report: WithStatus) => report.status === 'closed';
export const isSuspended = (user: WithStatus) => user.status === 'suspended';

// ---- null / undefined -----------------------------------------------------------------------
export const isNull = (value: unknown): value is null => value === null;
export const isDefined = <T>(value: T | undefined): value is T => value !== undefined;
