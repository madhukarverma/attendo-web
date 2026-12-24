// Spec 5.1's marking rules: what a tap changes, and which days can be marked.
import type { IsoDate } from '../dates/local';
import type { Mark, MarkStatus } from './summary';

/** ATT-F-011: ×2 is for present and absent only, so not for "No class" or a day without a mark. */
export function canToggleDouble(
  current: Mark | null,
): current is Mark & { status: Exclude<MarkStatus, 'cancelled'> } {
  return current !== null && current.status !== 'cancelled';
}

/**
 * The mark after a tap on a status; null clears it (ATT-F-010: tapping the active status again).
 * ×2 carries over between present and absent. "No class" always stores 1 session, and leaving it
 * starts at 1 again (Stage 2 clarification b).
 */
export function tapStatus(current: Mark | null, tapped: MarkStatus): Mark | null {
  if (current?.status === tapped) return null;
  return { status: tapped, sessions: tapped === 'cancelled' || !current ? 1 : current.sessions };
}

/** ATT-F-011: ×2 on, or off again. Where it is disabled nothing changes. */
export function toggleDouble(current: Mark | null): Mark | null {
  if (!canToggleDouble(current)) return current;
  return { status: current.status, sessions: current.sessions === 1 ? 2 : 1 };
}

/**
 * Why a day can't be marked:
 * - `archived`: the subject is archived (ATT-302);
 * - `beforeTerm`: "This day is before the term started";
 * - `future`: "You can mark this day when it comes" (ATT-301 when a write is tried anyway).
 */
export type MarkBlock = 'archived' | 'beforeTerm' | 'future';

export interface MarkBlockInput {
  date: IsoDate;
  /** The college's date now. */
  today: IsoDate;
  /** Null for a subject outside any term. */
  termStartsOn: IsoDate | null;
  archived: boolean;
}

/**
 * ATT-F-012: a day from the term's start to today can be marked (null). Days after the term's
 * last day count too (Stage 2 clarification a). A day before the term's start never "comes", so
 * that reason wins when the term itself is still ahead.
 */
export function markBlock({
  date,
  today,
  termStartsOn,
  archived,
}: MarkBlockInput): MarkBlock | null {
  if (archived) return 'archived';
  if (termStartsOn !== null && date < termStartsOn) return 'beforeTerm';
  if (date > today) return 'future';
  return null;
}
