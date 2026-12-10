import { describe, expect, test } from 'vitest';
import {
  FOCUS_SETTINGS_DEFAULTS,
  focusSettingsSchema,
  plannedSecondsFor,
  readFocusSettings,
} from '../src/focus/settings';

describe('5.7 focus settings', () => {
  test('5.7 defaults: focus 25, short 5, long 15, a long break every 4', () => {
    expect(FOCUS_SETTINGS_DEFAULTS).toEqual({
      focus: 25,
      short: 5,
      long: 15,
      long_every: 4,
      auto_start_breaks: false,
    });
  });

  test.each([
    ['focus', 5, 90],
    ['short', 1, 30],
    ['long', 5, 60],
    ['long_every', 2, 8],
  ] as const)('5.7 %s accepts %i to %i only', (field, min, max) => {
    const valid = (value: number) =>
      focusSettingsSchema.safeParse({ ...FOCUS_SETTINGS_DEFAULTS, [field]: value }).success;
    expect(valid(min)).toBe(true);
    expect(valid(max)).toBe(true);
    expect(valid(min - 1)).toBe(false);
    expect(valid(max + 1)).toBe(false);
    expect(valid(min + 0.5)).toBe(false);
  });

  test('5.7 stored settings fall back to the default field by field', () => {
    expect(readFocusSettings(undefined)).toEqual(FOCUS_SETTINGS_DEFAULTS);
    expect(readFocusSettings('nonsense')).toEqual(FOCUS_SETTINGS_DEFAULTS);
    expect(readFocusSettings({ focus: 50, short: 99, auto_start_breaks: true })).toEqual({
      ...FOCUS_SETTINGS_DEFAULTS,
      focus: 50,
      auto_start_breaks: true,
    });
  });

  test('5.7 planned seconds come from the minutes for each kind', () => {
    const settings = { ...FOCUS_SETTINGS_DEFAULTS, focus: 50 };
    expect(plannedSecondsFor('focus', settings)).toBe(3000);
    expect(plannedSecondsFor('short_break', settings)).toBe(300);
    expect(plannedSecondsFor('long_break', settings)).toBe(900);
  });
});
