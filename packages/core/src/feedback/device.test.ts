import { describe, expect, test } from 'vitest';
import { describeDevice } from './device';

const UA = {
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  chromeAndroidReduced:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  safariIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  safariIpad:
    'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  chromeIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  firefoxWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  samsung:
    'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  opera:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/116.0.0.0',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  chromeOs:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
};

describe('FDB-F-001 device details', () => {
  test.each([
    [UA.chromeAndroid, 'Chrome 131', 'Android 15'],
    [UA.chromeAndroidReduced, 'Chrome 131', 'Android'],
    [UA.safariIphone, 'Safari 18', 'iOS 18'],
    [UA.safariIpad, 'Safari 17', 'iPadOS 17'],
    [UA.chromeIphone, 'Chrome 131', 'iOS 18'],
    [UA.firefoxWindows, 'Firefox 133', 'Windows'],
    [UA.edgeWindows, 'Edge 131', 'Windows'],
    [UA.samsung, 'Samsung Internet 26', 'Android 14'],
    [UA.opera, 'Opera 116', 'Windows'],
    [UA.safariMac, 'Safari 18', 'macOS'],
    [UA.chromeOs, 'Chrome 131', 'ChromeOS'],
    [UA.firefoxLinux, 'Firefox 133', 'Linux'],
  ])('FDB-F-001 %s', (userAgent, browser, os) => {
    expect(describeDevice('0.8.0', userAgent)).toEqual({ appVersion: '0.8.0', browser, os });
  });

  test('FDB-F-001 an unknown browser and system are reported as unknown, not guessed', () => {
    expect(describeDevice('0.8.0', 'curl/8.10.1')).toEqual({
      appVersion: '0.8.0',
      browser: null,
      os: null,
    });
  });
});
