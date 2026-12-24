import type { AttendanceTone, DayBlock, MarkStatus, StatusLine } from '@attendo/core';
import type { MarkError } from '../hooks/use-marking';

// The Classes screen's words (spec 8.4), resolved on the server from messages/en.json (4.7) and
// handed to the client parts. {name}, {day}, {target} and {count} stay in for them.

export interface ClassesCopy {
  title: string;
  /** The weekend's mascot line (5.5). */
  weekend: string;
  /** Why the day can't be marked (ATT-F-012). */
  blocked: Record<DayBlock, string>;
  /** Names the strip of days, and what screen readers hear with a day of it. */
  days: string;
  dayToday: string;
  dayMarked: string;
  /** Names the shown day's pill when pressing it goes back to today. */
  backToToday: string;
  chooseDate: string;
  noSubjects: { title: string; text: string; action: string };
  statuses: Record<MarkStatus, string>;
  /** Names a subject's three buttons, and its ×2, for screen readers. */
  marksOf: string;
  double: string;
  doubleOf: string;
  tones: Record<AttendanceTone, string>;
  lines: Record<StatusLine['kind'], string>;
  /** What a screen reader hears of a subject's numbers when a mark changes them. */
  numbersOf: string;
  /** The same after an undo, which may change no number. */
  undone: string;
  /** The toast after a mark: "Marked DSA present", with " ×2" for {marked} twice. */
  marked: Record<MarkStatus | 'twice' | 'cleared' | 'undo', string>;
  loading: string;
  stillLoading: string;
  errors: Record<MarkError, string>;
  retry: string;
  reportProblem: string;
}
