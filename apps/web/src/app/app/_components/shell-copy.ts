// What the app shell shows, resolved from messages/en.json on the server (shell-copy-server.ts)
// and passed to the client shell as props, like the auth forms' copy.
import type { ErrorCopy } from '../../../lib/error-copy';

export const PRIMARY = ['home', 'classes', 'tasks', 'focus', 'stats'] as const;
export const SECONDARY = [
  'groups',
  'calendar',
  'timetable',
  'friends',
  'notifications',
  'settings',
] as const;

export type Destination = (typeof PRIMARY)[number] | (typeof SECONDARY)[number];

export interface ShellCopy {
  /** Names the region that the toasts appear in. */
  messagesLabel: string;
  navLabel: string;
  nav: Record<Destination, string>;
  /** For a screen that failed (error.tsx). */
  error: ErrorCopy;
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
