// FDB-F-001 "Include device details" (app version, browser, OS). A short, fixed list of browsers
// and systems; anything else is reported as unknown rather than guessed.

import type { DeviceDetails } from './form';

/** Checked in order: Edge, Samsung Internet and Opera also say "Chrome", so they come first. */
const BROWSERS: readonly [name: string, pattern: RegExp][] = [
  ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
  ['Samsung Internet', /SamsungBrowser\/(\d+)/],
  ['Opera', /(?:OPR|OPiOS)\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Safari', /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari\//],
];

function browserOf(userAgent: string): string | null {
  for (const [name, pattern] of BROWSERS) {
    const version = pattern.exec(userAgent)?.[1];
    if (version !== undefined) {
      return `${name} ${version}`;
    }
  }
  return null;
}

function osOf(userAgent: string): string | null {
  const apple = /(iPhone|iPad|iPod).*? OS (\d+)/.exec(userAgent);
  if (apple !== null) {
    return `${apple[1] === 'iPad' ? 'iPadOS' : 'iOS'} ${String(apple[2])}`;
  }
  // Chrome's reduced user agent always says "Android 10; K", whatever the real version.
  if (userAgent.includes('Android 10; K)')) {
    return 'Android';
  }
  const android = /Android (\d+)/.exec(userAgent)?.[1];
  if (android !== undefined) {
    return `Android ${android}`;
  }
  // Windows and macOS freeze their versions in the user agent, so only the name is reliable.
  if (userAgent.includes('Windows NT')) {
    return 'Windows';
  }
  if (userAgent.includes('CrOS')) {
    return 'ChromeOS';
  }
  if (userAgent.includes('Mac OS X')) {
    return 'macOS';
  }
  if (userAgent.includes('Linux')) {
    return 'Linux';
  }
  return null;
}

/** The device details shown in the form and, if the person keeps them on, sent. */
export function describeDevice(appVersion: string, userAgent: string): DeviceDetails {
  return { appVersion, browser: browserOf(userAgent), os: osOf(userAgent) };
}
