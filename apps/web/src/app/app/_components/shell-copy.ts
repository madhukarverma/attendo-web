// What the app shell shows, resolved from messages/en.json on the server (shell-copy-server.ts)
// and passed to the client shell as props, like the auth forms' copy.
import type { SignOutCopy } from '../../../features/settings';
import type { ErrorCopy } from '../../../lib/error-copy';
import type { ReleaseCopy } from '../../../lib/pwa/offline-app';

export const PRIMARY = ['home', 'classes', 'tasks', 'focus', 'stats'] as const;
export const SECONDARY = [
  'groups',
  'calendar',
  'timetable',
  'friends',
  'notifications',
  'settings',
] as const;

/** In the avatar's menu, above "Sign out" (8.3). */
export const ACCOUNT = ['groups', 'calendar', 'timetable', 'friends', 'settings'] as const;

export type Destination = (typeof PRIMARY)[number] | (typeof SECONDARY)[number];

export interface ShellCopy {
  /** Names the region that the toasts appear in. */
  messagesLabel: string;
  navLabel: string;
  nav: Record<Destination, string>;
  account: {
    /** Names the avatar's button, and its menu. */
    label: string;
    /** Where the browser offers it (4.8). */
    install: string;
    signOut: string;
    /** Names the button meanwhile. */
    signingOut: string;
  };
  /** Under the header, when signing out isn't that simple. */
  signOut: SignOutCopy;
  /** For a screen that failed (error.tsx). */
  error: ErrorCopy;
  release: ReleaseCopy;
  sync: {
    /** The chip's words for each state (4.4.8); `problem` already ends with its code. */
    label: string;
    saved: string;
    saving: string;
    offline: string;
    problem: string;
    /** The banner's (4.4.5): what stops the changes, and what the student can do. */
    problems: Record<'SYNC-202' | 'SYNC-204', string>;
    signIn: string;
    retry: string;
    reportProblem: string;
  };
}
