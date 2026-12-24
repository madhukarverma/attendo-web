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
  noSubjects: { title: string; text: string; action: string };
  statuses: Record<MarkStatus, string>;
  /** Names a subject's three buttons, and its ×2, for screen readers. */
  marksOf: string;
  double: string;
  doubleOf: string;
  tones: Record<AttendanceTone, string>;
  lines: Record<StatusLine['kind'], string>;
  loading: string;
  stillLoading: string;
  errors: Record<MarkError, string>;
  retry: string;
  reportProblem: string;
}
