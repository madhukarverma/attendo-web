import { describe, expect, test } from 'vitest';
import { canToggleDouble, dayBlock, markBlock, tapStatus, toggleDouble } from './marking';
import type { Mark } from './summary';

const present: Mark = { status: 'present', sessions: 1 };
const presentTwice: Mark = { status: 'present', sessions: 2 };
const absent: Mark = { status: 'absent', sessions: 1 };
const absentTwice: Mark = { status: 'absent', sessions: 2 };
const noClass: Mark = { status: 'cancelled', sessions: 1 };

describe('ATT-F-010 tapping a status', () => {
  test('ATT-F-010 on a day without a mark sets it, with 1 session', () => {
    expect(tapStatus(null, 'present')).toEqual(present);
    expect(tapStatus(null, 'absent')).toEqual(absent);
    expect(tapStatus(null, 'cancelled')).toEqual(noClass);
  });

  test('ATT-F-010 tapping the active status again clears the mark', () => {
    expect(tapStatus(present, 'present')).toBeNull();
    expect(tapStatus(absentTwice, 'absent')).toBeNull();
    expect(tapStatus(noClass, 'cancelled')).toBeNull();
  });

  test('ATT-F-010 tapping another status replaces the mark', () => {
    expect(tapStatus(present, 'absent')).toEqual(absent);
    expect(tapStatus(absent, 'present')).toEqual(present);
  });

  test('ATT-F-011 ×2 carries over between present and absent', () => {
    expect(tapStatus(presentTwice, 'absent')).toEqual(absentTwice);
    expect(tapStatus(absentTwice, 'present')).toEqual(presentTwice);
  });

  test('ATT-F-011 "No class" always stores 1 session, and leaving it starts at 1 again', () => {
    expect(tapStatus(presentTwice, 'cancelled')).toEqual(noClass);
    expect(tapStatus(noClass, 'present')).toEqual(present);
  });
});

describe('ATT-F-011 ×2', () => {
  test('ATT-F-011 switches present and absent between 1 and 2 sessions', () => {
    expect(toggleDouble(present)).toEqual(presentTwice);
    expect(toggleDouble(presentTwice)).toEqual(present);
    expect(toggleDouble(absent)).toEqual(absentTwice);
  });

  test('ATT-F-011 is disabled for "No class" and for a day without a mark', () => {
    expect(canToggleDouble(noClass)).toBe(false);
    expect(canToggleDouble(null)).toBe(false);
    expect(toggleDouble(noClass)).toEqual(noClass);
    expect(toggleDouble(null)).toBeNull();
  });
});

describe('ATT-F-012 which days can be marked', () => {
  const input = { today: '2026-09-15', termStartsOn: '2026-08-13', archived: false };

  test('ATT-F-012 any day from the start of the term to today', () => {
    expect(dayBlock({ ...input, date: '2026-08-13' })).toBeNull();
    expect(dayBlock({ ...input, date: '2026-09-15' })).toBeNull();
  });

  test('ATT-F-012 a future day is read-only', () => {
    expect(dayBlock({ ...input, date: '2026-09-16' })).toBe('future');
  });

  test('ATT-F-012 a day before the start of the term is read-only', () => {
    expect(dayBlock({ ...input, date: '2026-08-12' })).toBe('beforeTerm');
  });

  test('ATT-F-012 after the last day of the term every day up to today can be marked', () => {
    const later = { ...input, today: '2026-12-24' };
    expect(dayBlock({ ...later, date: '2026-12-18' })).toBeNull();
    expect(dayBlock({ ...later, date: '2026-12-24' })).toBeNull();
  });

  test('ATT-F-012 with the term still ahead, a day before its start is never "when it comes"', () => {
    const ahead = { ...input, today: '2026-12-24', termStartsOn: '2027-01-04' };
    expect(dayBlock({ ...ahead, date: '2026-12-24' })).toBe('beforeTerm');
    expect(dayBlock({ ...ahead, date: '2027-01-03' })).toBe('beforeTerm');
    expect(dayBlock({ ...ahead, date: '2027-01-04' })).toBe('future');
  });

  test('ATT-F-012 a subject outside any term has no first day', () => {
    expect(dayBlock({ ...input, termStartsOn: null, date: '2025-01-01' })).toBeNull();
  });

  test('5.1 an archived subject is read-only on every day (ATT-302)', () => {
    expect(markBlock({ ...input, archived: true, date: '2026-09-15' })).toBe('archived');
    expect(markBlock({ ...input, archived: false, date: '2026-09-15' })).toBeNull();
    expect(markBlock({ ...input, archived: false, date: '2026-09-16' })).toBe('future');
  });
});
