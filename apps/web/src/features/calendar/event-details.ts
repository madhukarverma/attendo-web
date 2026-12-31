import type { EventDetails, PersonalEventKind } from '@attendo/core';
import type { StudentEvent } from './college-events';

/** A student's own event as its form has it (CAL-F-002). */
export function detailsOf({ title, kind, startsOn, endsOn, note }: StudentEvent): EventDetails {
  // The database takes no other kind from a student.
  return { title, kind: kind as PersonalEventKind, startsOn, endsOn, note };
}
