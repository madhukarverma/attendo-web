import { describe, expect, test } from 'vitest';
import { DEFAULT_NOTIFICATION_PREFS, NOTIFICATION_KINDS } from './prefs';
import {
  deliveryTime,
  isHeldByQuietHours,
  quietPeriodAt,
  quietPeriodEndingBetween,
} from './quiet-hours';

const TZ = 'Asia/Kolkata';
const at = (local: string): Date => new Date(`${local}+05:30`);
const overnight = { enabled: true, from: '22:00', to: '07:00' };
const afternoon = { enabled: true, from: '13:00', to: '15:00' };

describe('quiet hours (NTF-F-005)', () => {
  test('NTF-F-005 an overnight period includes from and excludes to', () => {
    expect(quietPeriodAt(at('2026-09-15T21:59:59'), overnight, TZ)).toBeNull();
    const evening = quietPeriodAt(at('2026-09-15T22:00:00'), overnight, TZ);
    expect(evening).toEqual({ start: at('2026-09-15T22:00:00'), end: at('2026-09-16T07:00:00') });
    expect(quietPeriodAt(at('2026-09-16T03:00:00'), overnight, TZ)).toEqual(evening);
    expect(quietPeriodAt(at('2026-09-16T06:59:00'), overnight, TZ)).toEqual(evening);
    expect(quietPeriodAt(at('2026-09-16T07:00:00'), overnight, TZ)).toBeNull();
    expect(quietPeriodAt(at('2026-09-16T12:00:00'), overnight, TZ)).toBeNull();
  });

  test('NTF-F-005 a same-day period', () => {
    expect(quietPeriodAt(at('2026-09-15T12:59:00'), afternoon, TZ)).toBeNull();
    expect(quietPeriodAt(at('2026-09-15T14:00:00'), afternoon, TZ)).toEqual({
      start: at('2026-09-15T13:00:00'),
      end: at('2026-09-15T15:00:00'),
    });
    expect(quietPeriodAt(at('2026-09-15T15:00:00'), afternoon, TZ)).toBeNull();
  });

  test('NTF-F-005 nothing is quiet when quiet hours are off or have no length', () => {
    expect(
      quietPeriodAt(at('2026-09-15T23:00:00'), { ...overnight, enabled: false }, TZ),
    ).toBeNull();
    const empty = { enabled: true, from: '07:00', to: '07:00' };
    expect(quietPeriodAt(at('2026-09-15T07:00:00'), empty, TZ)).toBeNull();
  });

  test('NTF-F-005 every kind except reminders is held (6.6, plan D2)', () => {
    expect(NOTIFICATION_KINDS.filter(isHeldByQuietHours)).toEqual([
      'class_start',
      'group_change',
      'announcement',
      'friend_request',
    ]);
    const night = at('2026-09-15T23:30:00');
    expect(deliveryTime('reminder', night, DEFAULT_NOTIFICATION_PREFS, TZ)).toEqual(night);
    expect(deliveryTime('friend_request', night, DEFAULT_NOTIFICATION_PREFS, TZ)).toEqual(
      at('2026-09-16T07:00:00'),
    );
    const noon = at('2026-09-16T12:00:00');
    expect(deliveryTime('announcement', noon, DEFAULT_NOTIFICATION_PREFS, TZ)).toEqual(noon);
  });

  test('PERF-N-012 stays correct after the period cache fills and is cleared', () => {
    const start = at('2026-01-01T23:00:00').getTime();
    for (let day = 0; day <= 5_001; day += 1) {
      quietPeriodAt(new Date(start + day * 86_400_000), overnight, TZ);
    }
    const period = quietPeriodAt(at('2026-09-15T23:00:00'), overnight, TZ);
    expect(period).toEqual({ start: at('2026-09-15T22:00:00'), end: at('2026-09-16T07:00:00') });
    // Callers get their own copies of cached periods.
    period?.end.setTime(0);
    expect(quietPeriodAt(at('2026-09-15T23:00:00'), overnight, TZ)?.end).toEqual(
      at('2026-09-16T07:00:00'),
    );
  });

  test('NTF-F-005 finds a period that ends inside the tick window', () => {
    expect(
      quietPeriodEndingBetween(at('2026-09-16T06:58:00'), at('2026-09-16T07:00:00'), overnight, TZ),
    ).toEqual({ start: at('2026-09-15T22:00:00'), end: at('2026-09-16T07:00:00') });
    expect(
      quietPeriodEndingBetween(at('2026-09-16T07:01:00'), at('2026-09-16T07:03:00'), overnight, TZ),
    ).toBeNull();
  });
});
