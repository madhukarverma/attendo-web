import { describe, expect, test } from 'vitest';
import { NOTIFICATION_MESSAGE_KEYS, message, relativeDay } from './messages';

describe('notification message keys (plan D7, 4.7)', () => {
  test('4.7 keys are unique and live under notifications.push', () => {
    expect(new Set(NOTIFICATION_MESSAGE_KEYS).size).toBe(NOTIFICATION_MESSAGE_KEYS.length);
    for (const key of NOTIFICATION_MESSAGE_KEYS)
      expect(key).toMatch(/^notifications\.push\.[a-zA-Z.]+$/);
  });

  test('plan clarification b relative day names', () => {
    expect([0, 1, 2, 6, 7, -1].map(relativeDay)).toEqual([
      'today',
      'tomorrow',
      'week',
      'week',
      'later',
      'later',
    ]);
  });

  test('message() defaults to no values', () => {
    expect(message('notifications.push.reminder.dueToday')).toEqual({
      key: 'notifications.push.reminder.dueToday',
      values: {},
    });
  });
});
