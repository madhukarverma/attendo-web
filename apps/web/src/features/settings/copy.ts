// The settings screens' words, resolved on the server from messages/en.json (spec 4.7) and handed
// to the client parts, as in the auth and onboarding screens.

/** The section 17 codes these screens can show. */
export type SettingsCode = 'SYS-500' | 'SYS-900' | 'SYNC-205';

export interface SettingsErrorCopy {
  errors: Record<SettingsCode, string>;
  reportProblem: string;
}

export interface AppearanceCopy extends SettingsErrorCopy {
  theme: { label: string; light: string; dark: string; system: string; hint: string };
  motion: { label: string; apple: string; none: string; hint: string; reduced: string };
}

export interface AccountCopy extends SettingsErrorCopy {
  signOut: { title: string; text: string; action: string };
  everywhere: { title: string; text: string; action: string };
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

export function helpHref(code: string): string {
  return `/help/errors/${code}`;
}

/** Fills `{name}`-style slots in a string that was resolved on the server. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (slot, key: string) => values[key] ?? slot);
}
