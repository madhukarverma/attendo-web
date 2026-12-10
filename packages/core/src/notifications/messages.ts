// Message keys for notification text (plan D7). Core holds no user-facing strings (spec 4.7): the
// minute job renders these keys from apps/web/messages/en.json with next-intl's createTranslator.
// The English copy for every key is listed in docs/stages/stage-05-plan.md, "Strings".

export const NOTIFICATION_MESSAGE_KEYS = [
  'notifications.push.reminder.title',
  'notifications.push.reminder.dueToday',
  'notifications.push.reminder.dueOn',
  'notifications.push.reminder.markDone',
  'notifications.push.classStart.title',
  'notifications.push.classStart.room',
  'notifications.push.groupChange.cancelled',
  'notifications.push.groupChange.roomChange',
  'notifications.push.groupChange.timeChange',
  'notifications.push.groupChange.extraClass',
  'notifications.push.groupChange.changed',
  'notifications.push.groupChange.revokedCancelled',
  'notifications.push.groupChange.revokedExtraClass',
  'notifications.push.groupChange.revokedOther',
  'notifications.push.groupChange.note',
  'notifications.push.groupMoved.title',
  'notifications.push.announcement.title',
  'notifications.push.friendRequest.title',
] as const;

export type NotificationMessageKey = (typeof NOTIFICATION_MESSAGE_KEYS)[number];

/** A message to render: its key and the ICU values. Dates are `yyyy-MM-dd`, times `HH:mm`. */
export interface MessageRef {
  key: NotificationMessageKey;
  values: Readonly<Record<string, string | number>>;
}

/**
 * How a day is named relative to the delivery date (plan clarification b): "today", "tomorrow",
 * "on Tue" within the next 6 days (`week`), else "on Tue, 22 Sep" (`later`).
 */
export type RelativeDay = 'today' | 'tomorrow' | 'week' | 'later';

export function relativeDay(daysAhead: number): RelativeDay {
  if (daysAhead === 0) return 'today';
  if (daysAhead === 1) return 'tomorrow';
  if (daysAhead > 1 && daysAhead <= 6) return 'week';
  return 'later';
}

export function message(
  key: NotificationMessageKey,
  values: Readonly<Record<string, string | number>> = {},
): MessageRef {
  return { key, values };
}
