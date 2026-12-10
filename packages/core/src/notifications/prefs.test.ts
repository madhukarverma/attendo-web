import { describe, expect, test } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_KINDS,
  NOTIFICATIONS_OFF,
  isKindEnabled,
  notificationPrefsSchema,
  readNotificationPrefs,
} from './prefs';

const SPEC_DEFAULTS = {
  reminders: true,
  class_start: { enabled: false, minutes_before: 10 },
  group_changes: true,
  announcements: true,
  friend_requests: true,
  quiet_hours: { enabled: true, from: '22:00', to: '07:00' },
};

describe('notification_prefs (6.6)', () => {
  test('6.6 defaults match the spec', () => {
    expect(DEFAULT_NOTIFICATION_PREFS).toEqual(SPEC_DEFAULTS);
    expect(notificationPrefsSchema.parse(SPEC_DEFAULTS)).toEqual(SPEC_DEFAULTS);
  });

  test('SEC-S-007 the write schema refuses unknown keys and bad values', () => {
    const bad = [
      { ...SPEC_DEFAULTS, marketing: true },
      { ...SPEC_DEFAULTS, class_start: { enabled: true, minutes_before: 7 } },
      { ...SPEC_DEFAULTS, class_start: { enabled: true, minutes_before: 10, extra: 1 } },
      { ...SPEC_DEFAULTS, quiet_hours: { enabled: true, from: '24:00', to: '07:00' } },
      { ...SPEC_DEFAULTS, quiet_hours: { enabled: true, from: '7:00', to: '22:00' } },
      { ...SPEC_DEFAULTS, reminders: 'yes' },
    ];
    for (const value of bad) expect(notificationPrefsSchema.safeParse(value).success).toBe(false);
    for (const minutes of [5, 10, 15]) {
      const value = { ...SPEC_DEFAULTS, class_start: { enabled: true, minutes_before: minutes } };
      expect(notificationPrefsSchema.safeParse(value).success).toBe(true);
    }
  });

  test('NTF-F-005 quiet hours with the same start and end are refused on save', () => {
    const result = notificationPrefsSchema.safeParse({
      ...SPEC_DEFAULTS,
      quiet_hours: { enabled: true, from: '07:00', to: '07:00' },
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('quiet_hours_same_times');
  });

  test('6.6 null stored prefs read as the defaults', () => {
    expect(readNotificationPrefs(null)).toEqual({ prefs: SPEC_DEFAULTS, valid: true });
    expect(readNotificationPrefs(undefined)).toEqual({ prefs: SPEC_DEFAULTS, valid: true });
    expect(readNotificationPrefs({})).toEqual({ prefs: SPEC_DEFAULTS, valid: true });
  });

  test('6.6 missing keys take their default and unknown keys are dropped', () => {
    const { prefs, valid } = readNotificationPrefs({
      class_start: { enabled: true },
      quiet_hours: { from: '23:00' },
      future_key: 1,
    });
    expect(valid).toBe(true);
    expect(prefs.class_start).toEqual({ enabled: true, minutes_before: 10 });
    expect(prefs.quiet_hours).toEqual({ enabled: true, from: '23:00', to: '07:00' });
    expect(prefs).not.toHaveProperty('future_key');
  });

  test('0.4.9 invalid stored prefs turn every kind off', () => {
    for (const stored of [{ reminders: 'yes' }, 'on', 42, { class_start: { minutes_before: 3 } }]) {
      const { prefs, valid } = readNotificationPrefs(stored);
      expect(valid).toBe(false);
      expect(prefs).toBe(NOTIFICATIONS_OFF);
      for (const kind of NOTIFICATION_KINDS) expect(isKindEnabled(prefs, kind)).toBe(false);
    }
  });

  test('0.4.9 each kind follows its own preference', () => {
    expect(
      NOTIFICATION_KINDS.filter((kind) => isKindEnabled(DEFAULT_NOTIFICATION_PREFS, kind)),
    ).toEqual(['reminder', 'group_change', 'announcement', 'friend_request']);
    const onlyClasses = {
      ...NOTIFICATIONS_OFF,
      class_start: { enabled: true, minutes_before: 5 as const },
    };
    expect(NOTIFICATION_KINDS.filter((kind) => isKindEnabled(onlyClasses, kind))).toEqual([
      'class_start',
    ]);
  });
});
