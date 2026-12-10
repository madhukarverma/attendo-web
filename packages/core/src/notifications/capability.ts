// Whether this browser can get push notifications (NTF-F-001), with the error code Settings shows
// (section 17: NTF-601 blocked, NTF-602 unsupported, NTF-603 iPhone not installed). Pure: the
// feature hook reads the browser and passes the facts in.

export interface BrowserPushFacts {
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  /** `Notification.permission`. */
  permission: 'default' | 'granted' | 'denied';
  /** iPhone, iPod or iPad (see `isAppleMobile`). */
  isAppleMobile: boolean;
  /** Opened from the Home Screen (`display-mode: standalone` or `navigator.standalone`). */
  isStandalone: boolean;
}

export type PushCapability =
  | { state: 'ready' }
  | { state: 'needs_permission' }
  | { state: 'blocked'; code: 'NTF-601' }
  | { state: 'unsupported'; code: 'NTF-602' }
  | { state: 'install_to_home_screen'; code: 'NTF-603' };

export function pushCapability(facts: BrowserPushFacts): PushCapability {
  // On iOS and iPadOS, push works only for a Home Screen app (16.4 and later).
  if (facts.isAppleMobile && !facts.isStandalone) {
    return { state: 'install_to_home_screen', code: 'NTF-603' };
  }
  if (!facts.hasServiceWorker || !facts.hasPushManager || !facts.hasNotification) {
    return { state: 'unsupported', code: 'NTF-602' };
  }
  if (facts.permission === 'denied') return { state: 'blocked', code: 'NTF-601' };
  if (facts.permission === 'default') return { state: 'needs_permission' };
  return { state: 'ready' };
}

/**
 * iPhone, iPod and iPad. iPadOS asks for desktop sites, so an iPad reports itself as a Mac:
 * `MacIntel` with a touch screen.
 */
export function isAppleMobile(device: {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}): boolean {
  if (/\b(iPhone|iPod|iPad)\b/.test(device.userAgent)) return true;
  return device.platform === 'MacIntel' && device.maxTouchPoints > 1;
}
