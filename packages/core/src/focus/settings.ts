// Spec 5.7 timer settings, stored as `user_preferences.focus_settings` (6.6).
import { z } from 'zod';

export type FocusKind = 'focus' | 'short_break' | 'long_break';

export const FOCUS_SETTINGS_DEFAULTS = {
  focus: 25,
  short: 5,
  long: 15,
  long_every: 4,
  auto_start_breaks: false,
} as const;

/** 5.7 ranges, in minutes, for the settings form. */
export const focusSettingsSchema = z.object({
  focus: z.int().min(5).max(90),
  short: z.int().min(1).max(30),
  long: z.int().min(5).max(60),
  long_every: z.int().min(2).max(8),
  auto_start_breaks: z.boolean(),
});

export type FocusSettings = z.output<typeof focusSettingsSchema>;

const storedSettingsSchema = z
  .object({
    focus: focusSettingsSchema.shape.focus.catch(FOCUS_SETTINGS_DEFAULTS.focus),
    short: focusSettingsSchema.shape.short.catch(FOCUS_SETTINGS_DEFAULTS.short),
    long: focusSettingsSchema.shape.long.catch(FOCUS_SETTINGS_DEFAULTS.long),
    long_every: focusSettingsSchema.shape.long_every.catch(FOCUS_SETTINGS_DEFAULTS.long_every),
    auto_start_breaks: focusSettingsSchema.shape.auto_start_breaks.catch(
      FOCUS_SETTINGS_DEFAULTS.auto_start_breaks,
    ),
  })
  .catch({ ...FOCUS_SETTINGS_DEFAULTS });

/**
 * Reads stored settings. A missing or out-of-range field falls back to its default, so a row
 * written by an older or newer version never breaks the timer.
 */
export function readFocusSettings(value: unknown): FocusSettings {
  return storedSettingsSchema.parse(value);
}

/** The planned length of a session of `kind`, in seconds. */
export function plannedSecondsFor(kind: FocusKind, settings: FocusSettings): number {
  const minutes = { focus: settings.focus, short_break: settings.short, long_break: settings.long };
  return minutes[kind] * 60;
}
