// Spec 5.1 marking rules: ATT-F-010 (tap again clears), ATT-F-011 (×2) and ATT-F-012 (which
// dates can be marked), with the ATT-301 and ATT-302 codes from section 17.
import type { IsoDate } from '../dates/local';
import type { MarkStatus, Sessions } from './summary';

export interface Mark {
  status: MarkStatus;
  sessions: Sessions;
}

/** A subject's mark on one date; null when there is no mark (or it was cleared). */
export type MarkValue = Mark | null;

/**
 * ATT-F-010: tapping the active status clears the mark (the row is soft-deleted). Tapping another
 * status replaces it. ×2 carries over between present and absent; "No class" always stores 1.
 */
export function tapStatus(current: MarkValue, tapped: MarkStatus): MarkValue {
  if (current?.status === tapped) return null;
  if (tapped === 'cancelled') return { status: 'cancelled', sessions: 1 };
  const sessions = current && current.status !== 'cancelled' ? current.sessions : 1;
  return { status: tapped, sessions };
}

/** ATT-F-011: ×2 applies only to present or absent; it's disabled for "No class" or no mark. */
export function canToggleDouble(current: MarkValue): current is Mark {
  return current !== null && current.status !== 'cancelled';
}

/** ATT-F-011: toggles sessions between 1 and 2. Returns `current` unchanged when disabled. */
export function toggleDouble(current: MarkValue): MarkValue {
  if (!canToggleDouble(current)) return current;
  return { status: current.status, sessions: current.sessions === 1 ? 2 : 1 };
}

/** The two marks hold the same status and sessions (both null counts as equal). */
export function sameMark(a: MarkValue, b: MarkValue): boolean {
  if (a === null || b === null) return a === b;
  return a.status === b.status && a.sessions === b.sessions;
}

export type MarkBlock =
  /** "You can mark this day when it comes" (ATT-301 if a write is attempted). */
  | { reason: 'future'; code: 'ATT-301' }
  /** The day is before the term started: read-only, no error code. */
  | { reason: 'beforeTerm'; code: null }
  /** "That subject was archived. Restore it to mark attendance." */
  | { reason: 'archived'; code: 'ATT-302' };

export interface MarkableInput {
  date: IsoDate;
  /** Today in the institution's time zone (`localDate(clock.now(), timeZone)`). */
  today: IsoDate;
  /** The term's `starts_on`; null when the subject has no term. */
  termStartsOn: IsoDate | null;
  archived: boolean;
}

/** ATT-F-012: marks can be set from the term start to today. Null means the date is markable. */
export function markBlock(input: MarkableInput): MarkBlock | null {
  if (input.archived) return { reason: 'archived', code: 'ATT-302' };
  if (input.date > input.today) return { reason: 'future', code: 'ATT-301' };
  if (input.termStartsOn !== null && input.date < input.termStartsOn) {
    return { reason: 'beforeTerm', code: null };
  }
  return null;
}
