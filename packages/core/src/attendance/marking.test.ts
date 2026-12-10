import { describe, expect, test } from 'vitest';
import { canToggleDouble, markBlock, sameMark, tapStatus, toggleDouble } from './marking';

describe('ATT-F-010 tapping a status', () => {
  test('ATT-F-010 tapping the active status clears the mark', () => {
    expect(tapStatus({ status: 'present', sessions: 1 }, 'present')).toBeNull();
    expect(tapStatus({ status: 'cancelled', sessions: 1 }, 'cancelled')).toBeNull();
  });

  test('ATT-F-010 tapping a status with no mark sets it with 1 session', () => {
    expect(tapStatus(null, 'present')).toEqual({ status: 'present', sessions: 1 });
    expect(tapStatus(null, 'absent')).toEqual({ status: 'absent', sessions: 1 });
  });

  test('ATT-F-010 tapping another status replaces the mark', () => {
    expect(tapStatus({ status: 'present', sessions: 1 }, 'absent')).toEqual({
      status: 'absent',
      sessions: 1,
    });
  });

  test('ATT-F-011 ×2 carries over between present and absent', () => {
    expect(tapStatus({ status: 'present', sessions: 2 }, 'absent')).toEqual({
      status: 'absent',
      sessions: 2,
    });
  });

  test('5.1 "No class" always stores 1 session', () => {
    expect(tapStatus({ status: 'present', sessions: 2 }, 'cancelled')).toEqual({
      status: 'cancelled',
      sessions: 1,
    });
  });

  test('5.1 leaving "No class" starts again at 1 session', () => {
    expect(tapStatus({ status: 'cancelled', sessions: 1 }, 'present')).toEqual({
      status: 'present',
      sessions: 1,
    });
  });
});

describe('ATT-F-011 ×2', () => {
  test('ATT-F-011 toggles sessions between 1 and 2 for present and absent', () => {
    expect(toggleDouble({ status: 'present', sessions: 1 })).toEqual({
      status: 'present',
      sessions: 2,
    });
    expect(toggleDouble({ status: 'absent', sessions: 2 })).toEqual({
      status: 'absent',
      sessions: 1,
    });
  });

  test('ATT-F-011 is disabled for "No class" and for no mark', () => {
    const cancelled = { status: 'cancelled', sessions: 1 } as const;
    expect(canToggleDouble(cancelled)).toBe(false);
    expect(canToggleDouble(null)).toBe(false);
    expect(toggleDouble(cancelled)).toBe(cancelled);
    expect(toggleDouble(null)).toBeNull();
  });
});

describe('ATT-F-012 which dates can be marked', () => {
  const base = { today: '2026-09-15', termStartsOn: '2026-08-13', archived: false };

  test('ATT-F-012 any date from the term start to today can be marked', () => {
    expect(markBlock({ ...base, date: '2026-08-13' })).toBeNull();
    expect(markBlock({ ...base, date: '2026-09-15' })).toBeNull();
  });

  test('ATT-F-012 future dates are read-only (ATT-301)', () => {
    expect(markBlock({ ...base, date: '2026-09-16' })).toEqual({
      reason: 'future',
      code: 'ATT-301',
    });
  });

  test('ATT-F-012 dates before the term start are read-only', () => {
    expect(markBlock({ ...base, date: '2026-08-12' })).toEqual({
      reason: 'beforeTerm',
      code: null,
    });
  });

  test('ATT-F-012 a subject without a term has no lower bound', () => {
    expect(markBlock({ ...base, termStartsOn: null, date: '2025-01-01' })).toBeNull();
  });

  test('ATT-302 an archived subject cannot be marked', () => {
    expect(markBlock({ ...base, archived: true, date: '2026-09-15' })).toEqual({
      reason: 'archived',
      code: 'ATT-302',
    });
  });
});

describe('sameMark', () => {
  test('compares status and sessions, with null equal only to null', () => {
    expect(sameMark(null, null)).toBe(true);
    expect(sameMark(null, { status: 'present', sessions: 1 })).toBe(false);
    expect(sameMark({ status: 'present', sessions: 1 }, null)).toBe(false);
    expect(sameMark({ status: 'present', sessions: 1 }, { status: 'present', sessions: 1 })).toBe(
      true,
    );
    expect(sameMark({ status: 'present', sessions: 1 }, { status: 'present', sessions: 2 })).toBe(
      false,
    );
  });
});
