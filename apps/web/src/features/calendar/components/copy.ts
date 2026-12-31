import type { MascotLine, NoClasses } from '@attendo/core';
import type { DayTint } from '@attendo/ui/components/day-kind';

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

/**
 * Why today has no classes, where a screen says how many there are (Stage 3 clarifications d and e),
 * with {title} for the holiday's. Without a timetable each says something else, or nothing.
 */
export type NoClassesCopy = Record<Exclude<NoClasses['why'], 'noTimetable'>, string>;

/** The word for each kind of day (5.5), beside its colour and its mark (9.2). */
export type KindsCopy = Record<DayTint, string>;
