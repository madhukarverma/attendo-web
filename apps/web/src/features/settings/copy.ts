// The settings screens' words, resolved on the server from messages/en.json (spec 4.7) and handed
// to the client parts, as in the auth and onboarding screens.
import type { DeviceCopy } from '../../lib/device-copy';

/** The section 17 codes these screens can show. */
export type SettingsCode = 'SYS-500' | 'SYS-900' | 'SYNC-205';

export interface SettingsErrorCopy {
  errors: Record<SettingsCode, string>;
  reportProblem: string;
}

export interface AppearanceCopy extends DeviceCopy {
  theme: { label: string; light: string; dark: string; system: string; hint: string };
  motion: { label: string; apple: string; none: string; hint: string; reduced: string };
}

/** What can stand in the way of signing out (4.4.9), in Settings and under the app's header. */
export interface SignOutCopy extends SettingsErrorCopy {
  confirm: {
    question: string;
    /** "1 change on this device will be lost." */
    lostOne: string;
    /** "{count} changes on this device will be lost." */
    lostMany: string;
    go: string;
    cancel: string;
  };
  offline: string;
}

export interface AccountCopy extends SignOutCopy {
  signOut: { title: string; text: string; action: string };
  everywhere: { title: string; text: string; action: string };
}
