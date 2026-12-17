import { isAdmin, isClosed, isDark, isDismiss, isFrench, isLang, isModerator, isNotNull, isNull, isOpen, isTableView, isTheme, isViewMode } from './predicates';

describe('predicates', () => {
  it('role checks accept an empty session', () => {
    expect(isAdmin({ role: 'admin' })).toBe(true);
    expect(isAdmin({ role: 'moderator' })).toBe(false);
    expect(isAdmin(null)).toBe(false);
    expect(isAdmin(undefined)).toBe(false);
    expect(isModerator({ role: 'moderator' })).toBe(true);
  });

  it('report and action checks', () => {
    expect(isOpen({ status: 'open' })).toBe(true);
    expect(isClosed({ status: 'open' })).toBe(false);
    expect(isDismiss('dismiss')).toBe(true);
    expect(isDismiss(null)).toBe(false);
  });

  it('theme, language and view checks, and their type guards', () => {
    expect(isDark('dark')).toBe(true);
    expect(isFrench('en')).toBe(false);
    expect(isTableView('cards')).toBe(false);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('blue')).toBe(false);
    expect(isLang('fr')).toBe(true);
    expect(isLang(null)).toBe(false);
    expect(isViewMode('cards')).toBe(true);
    expect(isViewMode('list')).toBe(false);
  });

  it('null checks, usable as array filters', () => {
    expect(isNull(null)).toBe(true);
    expect(isNull(0)).toBe(false);
    expect([1, null, 2].filter(isNotNull)).toEqual([1, 2]);
  });
});
