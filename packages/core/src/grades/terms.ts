// GRD-F-003: results can be entered for any earlier term of the student's programme.

export interface TermSummary {
  readonly id: string;
  readonly programmeId: string;
  readonly semesterNumber: number;
  readonly status: 'draft' | 'published';
}

/**
 * The terms a student can enter results for: the published terms of their programme up to and
 * including the current one, earliest first. Empty when the current term isn't in the list.
 */
export function termsForResults(
  terms: readonly TermSummary[],
  currentTermId: string,
): TermSummary[] {
  const current = terms.find((term) => term.id === currentTermId);
  if (current === undefined) {
    return [];
  }
  return terms
    .filter(
      (term) =>
        term.status === 'published' &&
        term.programmeId === current.programmeId &&
        term.semesterNumber <= current.semesterNumber,
    )
    .sort((a, b) => a.semesterNumber - b.semesterNumber);
}
