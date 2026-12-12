// SET-F-010 (Stage 1): Light, Dark, or "Match device", stored as `system` (decision D3, the
// default). tokens.css does the switching: `<html data-theme="light|dark">` forces a theme, and
// no attribute lets `prefers-color-scheme` decide, live, as the device changes. This file says
// which attribute a choice sets and which theme is showing, for code that must know (the
// browser's theme-color, a chart).

/** The choices Settings offers in Stage 1. */
export const THEME_CHOICES = ['light', 'dark', 'system'] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];

export type ResolvedTheme = 'light' | 'dark';

/** True for a value Settings can store as a theme. */
export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && (THEME_CHOICES as readonly string[]).includes(value);
}

/** The `data-theme` value for a choice; null means no attribute, so the device decides. */
export function themeAttribute(choice: ThemeChoice): ResolvedTheme | null {
  return choice === 'system' ? null : choice;
}

/** The theme on screen for a choice and the device's current preference. */
export function resolveTheme(choice: ThemeChoice, deviceIsDark: boolean): ResolvedTheme {
  if (choice !== 'system') return choice;
  return deviceIsDark ? 'dark' : 'light';
}

/** The part of `window.matchMedia` this file needs, so tests can pass a fake. */
export type MatchMedia = (
  query: string,
) => Pick<MediaQueryList, 'matches' | 'addEventListener' | 'removeEventListener'>;

export const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Calls `onChange` with the theme on screen now and again each time it changes: at once for a
 * fixed choice, and on every device switch for `system`. Returns the function that stops it.
 */
export function watchTheme(
  choice: ThemeChoice,
  matchMedia: MatchMedia,
  onChange: (theme: ResolvedTheme) => void,
): () => void {
  if (choice !== 'system') {
    onChange(choice);
    return () => undefined;
  }
  const query = matchMedia(DARK_QUERY);
  const listener = (event: { matches: boolean }) => {
    onChange(resolveTheme('system', event.matches));
  };
  onChange(resolveTheme('system', query.matches));
  query.addEventListener('change', listener);
  return () => {
    query.removeEventListener('change', listener);
  };
}
