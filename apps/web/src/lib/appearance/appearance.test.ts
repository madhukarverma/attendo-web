// @vitest-environment jsdom
import { runInThisContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APPEARANCE_KEY,
  appearanceFromRow,
  applyAppearance,
  chooseMotion,
  chooseTheme,
  deviceDefault,
  forgetAppearance,
  mirrorPreferences,
  motionChoice,
  parseAppearance,
  PREPAINT_SCRIPT,
  readAppearance,
  storedAppearanceText,
  subscribeAppearance,
} from './appearance';

// SET-F-010 and SET-F-030 on this device: the stored copy, what a row gives, the attributes on
// <html>, and the pre-paint script that sets them before the first paint.

const root = document.documentElement;

afterEach(() => {
  window.localStorage.clear();
  delete root.dataset.theme;
  delete root.dataset.motion;
  vi.restoreAllMocks();
});

function row(theme: string, motion_mode: string, deleted_at: string | null = null) {
  return { theme, motion_mode, deleted_at };
}

describe('SET-F-010 SET-F-030 the stored appearance', () => {
  it('D3 before any choice: Match device, and motion as the device asks', () => {
    expect(deviceDefault()).toEqual({ theme: 'system', motion: null, appleHere: false });
    expect(readAppearance()).toEqual(deviceDefault());
  });

  it('reads a stored copy, and the default for anything missing, unknown or broken', () => {
    expect(parseAppearance('{"theme":"dark","motion":"none","appleHere":false}')).toEqual({
      theme: 'dark',
      motion: 'none',
      appleHere: false,
    });
    expect(parseAppearance('{"theme":"neon","motion":"fast","appleHere":"yes"}')).toEqual(
      deviceDefault(),
    );
    for (const text of ['', 'null', '7', '{', '[]']) {
      expect(parseAppearance(text)).toEqual(deviceDefault());
    }
  });

  it('SET-F-030 None saved anywhere wins; Apple only where it was picked', () => {
    expect(motionChoice('none', true)).toBe('none');
    expect(motionChoice('apple', true)).toBe('apple');
    // Apple in the row may just be the column default: the device decides.
    expect(motionChoice('apple', false)).toBeNull();
    expect(motionChoice(undefined, false)).toBeNull();
  });

  it('a row gives its theme and motion; no row, or a deleted one, gives the defaults', () => {
    expect(appearanceFromRow(row('dark', 'none'), false)).toEqual({
      theme: 'dark',
      motion: 'none',
      appleHere: false,
    });
    expect(appearanceFromRow(row('light', 'apple'), true)).toEqual({
      theme: 'light',
      motion: 'apple',
      appleHere: true,
    });
    expect(appearanceFromRow(undefined, false)).toEqual(deviceDefault());
    expect(appearanceFromRow(row('dark', 'none', '2026-12-13T00:00:00Z'), false)).toEqual(
      deviceDefault(),
    );
    expect(appearanceFromRow(row('ledger', 'none'), false).theme).toBe('system');
  });

  it('sets data-theme for Light and Dark, none for Match device, and data-motion for a choice', () => {
    applyAppearance({ theme: 'dark', motion: 'none', appleHere: false }, root);
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.motion).toBe('none');
    applyAppearance(deviceDefault(), root);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.hasAttribute('data-motion')).toBe(false);
  });

  it('choices are kept, tell listeners, and Apple or None picked here sets appleHere', () => {
    const heard = vi.fn();
    const stop = subscribeAppearance(heard);
    chooseTheme('dark');
    chooseMotion('apple');
    expect(readAppearance()).toEqual({ theme: 'dark', motion: 'apple', appleHere: true });
    chooseMotion('none');
    expect(readAppearance()).toEqual({ theme: 'dark', motion: 'none', appleHere: false });
    expect(heard).toHaveBeenCalledTimes(3);
    stop();
    chooseTheme('light');
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('the copy follows the row, keeps appleHere, and writes nothing when unchanged', () => {
    chooseMotion('apple');
    mirrorPreferences(row('dark', 'apple'));
    expect(readAppearance()).toEqual({ theme: 'dark', motion: 'apple', appleHere: true });
    const heard = vi.fn();
    const stop = subscribeAppearance(heard);
    mirrorPreferences(row('dark', 'apple'));
    expect(heard).not.toHaveBeenCalled();
    mirrorPreferences(row('dark', 'none'));
    expect(readAppearance().motion).toBe('none');
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
  });

  it('4.4.9 sign-out forgets the copy', () => {
    chooseTheme('dark');
    forgetAppearance();
    expect(storedAppearanceText()).toBe('');
    expect(window.localStorage.getItem(APPEARANCE_KEY)).toBeNull();
  });

  it('hears other tabs through the storage event, for this key only', () => {
    const heard = vi.fn();
    const stop = subscribeAppearance(heard);
    window.dispatchEvent(new StorageEvent('storage', { key: APPEARANCE_KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: APPEARANCE_KEY }));
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('storage that refuses (a private window) reads as nothing and never throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(storedAppearanceText()).toBe('');
    expect(() => {
      chooseTheme('dark');
    }).not.toThrow();
  });
});

describe('SET-F-010 the pre-paint script', () => {
  function run(): void {
    // The script runs as the page's own inline script does, with the page's globals.
    runInThisContext(PREPAINT_SCRIPT);
  }

  it('SEC-S-009 holds none of the characters React would escape, so it needs no raw HTML', () => {
    expect(PREPAINT_SCRIPT).not.toMatch(/[<>&"']/);
    expect(PREPAINT_SCRIPT).toContain(APPEARANCE_KEY);
  });

  it('sets the stored theme and motion before the page paints', () => {
    chooseTheme('dark');
    chooseMotion('none');
    run();
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.motion).toBe('none');
  });

  it('sets nothing for Match device and no motion choice, or for a broken or odd copy', () => {
    chooseTheme('system');
    run();
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.hasAttribute('data-motion')).toBe(false);
    for (const text of ['{', 'null', '{"theme":"x onload=alert(1)","motion":"fast"}']) {
      window.localStorage.setItem(APPEARANCE_KEY, text);
      expect(run).not.toThrow();
      expect(root.hasAttribute('data-theme')).toBe(false);
      expect(root.hasAttribute('data-motion')).toBe(false);
    }
  });
});
