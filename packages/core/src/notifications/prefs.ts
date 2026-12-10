// notification_prefs (spec 6.6): the schema for writes, a tolerant reader for stored rows, and
// which preference turns each kind on (rule 0.4.9: never send a kind the user hasn't opted in to).
import { z } from 'zod';

export const NOTIFICATION_KINDS = [
  'reminder',
  'class_start',
  'group_change',
  'announcement',
  'friend_request',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const MINUTES_BEFORE_OPTIONS = [5, 10, 15] as const;

const localTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const minutesBefore = z.literal(MINUTES_BEFORE_OPTIONS);

/** The shape Settings saves (SEC-S-007: unknown keys are refused). */
export const notificationPrefsSchema = z.strictObject({
  reminders: z.boolean(),
  class_start: z.strictObject({ enabled: z.boolean(), minutes_before: minutesBefore }),
  group_changes: z.boolean(),
  announcements: z.boolean(),
  friend_requests: z.boolean(),
  quiet_hours: z
    .strictObject({ enabled: z.boolean(), from: localTime, to: localTime })
    // Plan clarification e: equal times would hold nothing, so Settings refuses them.
    .refine((quiet) => quiet.from !== quiet.to, {
      error: 'quiet_hours_same_times',
      path: ['to'],
    }),
});

export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;
export type QuietHours = NotificationPrefs['quiet_hours'];

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = Object.freeze({
  reminders: true,
  class_start: Object.freeze({ enabled: false, minutes_before: 10 as const }),
  group_changes: true,
  announcements: true,
  friend_requests: true,
  quiet_hours: Object.freeze({ enabled: true, from: '22:00', to: '07:00' }),
});

/** Every kind off: what invalid stored prefs mean (plan clarification f, fail closed). */
export const NOTIFICATIONS_OFF: NotificationPrefs = Object.freeze({
  reminders: false,
  class_start: Object.freeze({ enabled: false, minutes_before: 10 as const }),
  group_changes: false,
  announcements: false,
  friend_requests: false,
  quiet_hours: Object.freeze({ enabled: false, from: '22:00', to: '07:00' }),
});

const defaults = DEFAULT_NOTIFICATION_PREFS;

// Stored rows may predate a key: a missing key takes its default and unknown keys are dropped.
// A key that is present with the wrong type makes the whole value invalid.
const storedPrefsSchema = z.object({
  reminders: z.boolean().default(defaults.reminders),
  class_start: z
    .object({
      enabled: z.boolean().default(defaults.class_start.enabled),
      minutes_before: minutesBefore.default(defaults.class_start.minutes_before),
    })
    .default({ ...defaults.class_start }),
  group_changes: z.boolean().default(defaults.group_changes),
  announcements: z.boolean().default(defaults.announcements),
  friend_requests: z.boolean().default(defaults.friend_requests),
  quiet_hours: z
    .object({
      enabled: z.boolean().default(defaults.quiet_hours.enabled),
      from: localTime.default(defaults.quiet_hours.from),
      to: localTime.default(defaults.quiet_hours.to),
    })
    .default({ ...defaults.quiet_hours }),
});

/**
 * Reads `user_preferences.notification_prefs`. Null means the 6.6 defaults. A value that fails
 * validation turns every kind off and reports `valid: false`, so the job can count it.
 */
export function readNotificationPrefs(stored: unknown): {
  prefs: NotificationPrefs;
  valid: boolean;
} {
  if (stored === null || stored === undefined)
    return { prefs: DEFAULT_NOTIFICATION_PREFS, valid: true };
  const parsed = storedPrefsSchema.safeParse(stored);
  return parsed.success
    ? { prefs: parsed.data, valid: true }
    : { prefs: NOTIFICATIONS_OFF, valid: false };
}

/** Whether the user opted in to `kind` (rule 0.4.9). */
export function isKindEnabled(prefs: NotificationPrefs, kind: NotificationKind): boolean {
  switch (kind) {
    case 'reminder':
      return prefs.reminders;
    case 'class_start':
      return prefs.class_start.enabled;
    case 'group_change':
      return prefs.group_changes;
    case 'announcement':
      return prefs.announcements;
    case 'friend_request':
      return prefs.friend_requests;
  }
}
