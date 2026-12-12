import { describe, expect, it, vi } from 'vitest';
import {
  DARK_QUERY,
  isThemeChoice,
  resolveTheme,
  themeAttribute,
  watchTheme,
  type MatchMedia,
} from './resolve-theme';

function fakeMedia(initiallyDark: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const query = {
    matches: initiallyDark,
    addEventListener: vi.fn((_type: string, listener: (event: { matches: boolean }) => void) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: (event: { matches: boolean }) => void) => {
      listeners.delete(listener);
    }),
  };
  const matchMedia = vi.fn(() => query) as unknown as MatchMedia & ReturnType<typeof vi.fn>;
  return {
    matchMedia,
    query,
    flip(dark: boolean) {
      query.matches = dark;
      for (const listener of listeners) listener({ matches: dark });
    },
    listeners,
  };
}

describe('SET-F-010 themes: Light, Dark, Match device', () => {
  it('SET-F-010 a fixed choice sets data-theme; Match device sets none', () => {
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('dark')).toBe('dark');
    expect(themeAttribute('system')).toBeNull();
  });

  it('SET-F-010 Match device shows the device theme; a fixed choice ignores it', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('SET-F-010 only the three Stage 1 choices are stored', () => {
    for (const value of ['light', 'dark', 'system']) expect(isThemeChoice(value)).toBe(true);
    for (const value of ['device', 'ledger', '', null, 1]) expect(isThemeChoice(value)).toBe(false);
  });

  it('SET-F-010 Match device follows the device live, until stopped', () => {
    const media = fakeMedia(false);
    const seen: string[] = [];
    const stop = watchTheme('system', media.matchMedia, (theme) => seen.push(theme));
    expect(media.matchMedia).toHaveBeenCalledWith(DARK_QUERY);
    media.flip(true);
    media.flip(false);
    stop();
    media.flip(true);
    expect(seen).toEqual(['light', 'dark', 'light']);
    expect(media.listeners.size).toBe(0);
  });

  it('SET-F-010 a fixed choice reports once and never listens', () => {
    const media = fakeMedia(true);
    const seen: string[] = [];
    watchTheme('light', media.matchMedia, (theme) => seen.push(theme))();
    expect(seen).toEqual(['light']);
    expect(media.matchMedia).not.toHaveBeenCalled();
  });
});
