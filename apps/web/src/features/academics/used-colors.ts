import type { SubjectRow } from './subject-store';

/** The colours of the term's active subjects: a new one gets the one they use least (9.2). */
export function usedColors(rows: readonly SubjectRow[]): number[] {
  return rows.filter((row) => row.archived_at === null).map((row) => row.color_index);
}
