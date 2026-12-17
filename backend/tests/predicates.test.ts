import {
  isAdmin, isClosed, isDefined, isDismiss, isModerator, isNull, isOpen, isRegularUser, isRemovePost,
  isStaff, isSuspendAuthor, isSuspended, isWarnAuthor,
} from '../src/utils/predicates';

describe('role predicates', () => {
  it('tell the three roles apart', () => {
    expect([isAdmin({ role: 'admin' }), isAdmin({ role: 'moderator' })]).toEqual([true, false]);
    expect([isModerator({ role: 'moderator' }), isModerator({ role: 'admin' })]).toEqual([true, false]);
    expect([isRegularUser({ role: 'user' }), isRegularUser({ role: 'admin' })]).toEqual([true, false]);
  });

  it('isStaff is true for admin and moderator, false for a user', () => {
    expect(isStaff({ role: 'admin' })).toBe(true);
    expect(isStaff({ role: 'moderator' })).toBe(true);
    expect(isStaff({ role: 'user' })).toBe(false);
  });
});

describe('action and status predicates', () => {
  it('recognise each decision action', () => {
    expect(isDismiss('dismiss')).toBe(true);
    expect(isRemovePost('remove_post')).toBe(true);
    expect(isWarnAuthor('warn_author')).toBe(true);
    expect(isSuspendAuthor('suspend_author')).toBe(true);
    expect(isDismiss('remove_post')).toBe(false);
  });

  it('recognise report and user statuses', () => {
    expect(isOpen({ status: 'open' })).toBe(true);
    expect(isClosed({ status: 'open' })).toBe(false);
    expect(isClosed({ status: 'closed' })).toBe(true);
    expect(isSuspended({ status: 'suspended' })).toBe(true);
    expect(isSuspended({ status: 'warned' })).toBe(false);
  });
});

describe('null predicates', () => {
  it('isNull only matches null, isDefined only rejects undefined', () => {
    expect([isNull(null), isNull(undefined), isNull(0)]).toEqual([true, false, false]);
    expect([isDefined(undefined), isDefined(null), isDefined(0)]).toEqual([false, true, true]);
  });
});
