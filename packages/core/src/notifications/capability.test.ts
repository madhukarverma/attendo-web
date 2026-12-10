import { describe, expect, test } from 'vitest';
import { isAppleMobile, pushCapability, type BrowserPushFacts } from './capability';

const CHROME: BrowserPushFacts = {
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  permission: 'default',
  isAppleMobile: false,
  isStandalone: false,
};

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const IPAD_UA =
  'Mozilla/5.0 (iPad; CPU OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';
const MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

describe('push capability (NTF-F-001)', () => {
  test('NTF-F-001 asks for permission only when the browser can push and nothing was decided', () => {
    expect(pushCapability(CHROME)).toEqual({ state: 'needs_permission' });
    expect(pushCapability({ ...CHROME, permission: 'granted' })).toEqual({ state: 'ready' });
  });

  test('NTF-601 notifications blocked for the site', () => {
    expect(pushCapability({ ...CHROME, permission: 'denied' })).toEqual({
      state: 'blocked',
      code: 'NTF-601',
    });
  });

  test('NTF-602 a browser without the push APIs', () => {
    for (const missing of ['hasServiceWorker', 'hasPushManager', 'hasNotification'] as const) {
      expect(pushCapability({ ...CHROME, [missing]: false })).toEqual({
        state: 'unsupported',
        code: 'NTF-602',
      });
    }
  });

  test('NTF-603 an iPhone or iPad in a browser tab is told to add Attendo to the Home Screen', () => {
    const tab = { ...CHROME, isAppleMobile: true, hasPushManager: false };
    expect(pushCapability(tab)).toEqual({ state: 'install_to_home_screen', code: 'NTF-603' });
    expect(pushCapability({ ...tab, hasPushManager: true })).toEqual({
      state: 'install_to_home_screen',
      code: 'NTF-603',
    });
  });

  test('NTF-F-001 an installed iPhone app works like any browser; an old iOS is unsupported', () => {
    const installed = { ...CHROME, isAppleMobile: true, isStandalone: true };
    expect(pushCapability(installed)).toEqual({ state: 'needs_permission' });
    expect(pushCapability({ ...installed, hasPushManager: false })).toEqual({
      state: 'unsupported',
      code: 'NTF-602',
    });
  });

  test('NTF-603 iPhone and iPad detection, including iPadOS asking for desktop sites', () => {
    expect(isAppleMobile({ userAgent: IPHONE_UA, platform: 'iPhone', maxTouchPoints: 5 })).toBe(
      true,
    );
    expect(isAppleMobile({ userAgent: IPAD_UA, platform: 'iPad', maxTouchPoints: 5 })).toBe(true);
    expect(isAppleMobile({ userAgent: MAC_UA, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(
      true,
    );
    expect(isAppleMobile({ userAgent: MAC_UA, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(
      false,
    );
    expect(
      isAppleMobile({ userAgent: ANDROID_UA, platform: 'Linux armv8l', maxTouchPoints: 5 }),
    ).toBe(false);
  });
});
