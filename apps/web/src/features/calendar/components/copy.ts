import type { MascotLine } from '@attendo/core';

// The calendar module's words, resolved on the server from messages/en.json (4.7) and handed to the
// client parts. Each screen or card has an interface of its own here, and a function in
// copy-server.ts.

/**
 * The lines of 5.5, with {title}, {day}, {of} and {count} in them: `examDay` and `eventDay` for one
 * of several days, `tomorrow` for what comes next on the next day.
 */
export type MascotLineCopy = Record<
  MascotLine['line'] | 'examDay' | 'eventDay' | 'tomorrow',
  string
>;
