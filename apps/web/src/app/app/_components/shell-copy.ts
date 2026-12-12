// What the app shell shows, resolved from messages/en.json on the server (shell-copy-server.ts)
// and passed to the client shell as props, like the auth forms' copy.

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
  navLabel: string;
  nav: Record<Destination, string>;
  /** The chip's words for each state (4.4.8); `problem` already ends with its code. */
  sync: { label: string; saved: string; saving: string; offline: string; problem: string };
}
