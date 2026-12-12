// A `user_preferences` row (spec 6.1, with the 6.6 JSON shapes) as it travels between the device
// and sync_push / sync_pull. Strict at every level: an unknown key is refused (SEC-S-007). The
// stages that build each screen may narrow these checks (Stage 5 notifications, Stage 6 focus,
// Stage 2 home).
import { z } from 'zod';
import { syncColumns } from './common';

/** D3: "Match device" (`system`) is the default; Stage 9 adds its themes. */
export const THEMES = ['light', 'dark', 'system'] as const;
/** Stage 9 adds the font picker (SET-F-020). */
export const FONTS = ['system'] as const;
export const MOTION_MODES = ['apple', 'none'] as const;
/** The Home cards (HOME-F-002), in their default order (6.6). */
export const HOME_CARDS = [
  'attendance',
  'next_class',
  'focus',
  'checklist',
  'board',
  'reminders',
  'exams',
] as const;

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'must be HH:MM' });

export const notificationPrefsSchema = z.strictObject({
  reminders: z.boolean(),
  class_start: z.strictObject({
    enabled: z.boolean(),
    minutes_before: z.union([z.literal(5), z.literal(10), z.literal(15)]),
  }),
  group_changes: z.boolean(),
  announcements: z.boolean(),
  friend_requests: z.boolean(),
  quiet_hours: z.strictObject({ enabled: z.boolean(), from: clockTime, to: clockTime }),
});

const minutes = z.int().min(1).max(180);

export const focusSettingsSchema = z.strictObject({
  focus: minutes,
  short: minutes,
  long: minutes,
  long_every: z.int().min(1).max(12),
  auto_start_breaks: z.boolean(),
});

const cardList = z
  .array(z.enum(HOME_CARDS))
  .refine((cards) => new Set(cards).size === cards.length, { error: 'must not repeat a card' });

export const homeLayoutSchema = z.strictObject({ order: cardList, hidden: cardList });

export const userPreferencesRowSchema = z
  .strictObject({
    ...syncColumns,
    theme: z.enum(THEMES),
    font: z.enum(FONTS),
    motion_mode: z.enum(MOTION_MODES),
    notification_prefs: notificationPrefsSchema,
    focus_settings: focusSettingsSchema,
    home_layout: homeLayoutSchema,
  })
  // 4.4.3: one row per user, keyed by the user.
  .refine((row) => row.id === row.user_id, { error: 'id must equal user_id', path: ['id'] });

export type UserPreferencesRow = z.infer<typeof userPreferencesRowSchema>;
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;
export type FocusSettings = z.infer<typeof focusSettingsSchema>;
export type HomeLayout = z.infer<typeof homeLayoutSchema>;

/** The preference columns, without the 4.4.2 sync columns. */
export type PreferenceValues = Omit<UserPreferencesRow, keyof typeof syncColumns>;

/**
 * The preferences a user has before their first change: the column defaults (6.1, 6.6, D3).
 * A new object on every call, so a caller can change it freely.
 */
export function userPreferencesDefaults(): PreferenceValues {
  return {
    theme: 'system',
    font: 'system',
    motion_mode: 'apple',
    notification_prefs: {
      reminders: true,
      class_start: { enabled: false, minutes_before: 10 },
      group_changes: true,
      announcements: true,
      friend_requests: true,
      quiet_hours: { enabled: true, from: '22:00', to: '07:00' },
    },
    focus_settings: { focus: 25, short: 5, long: 15, long_every: 4, auto_start_breaks: false },
    home_layout: { order: [...HOME_CARDS], hidden: [] },
  };
}
