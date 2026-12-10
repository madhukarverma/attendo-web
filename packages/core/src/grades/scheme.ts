// Grading schemes (spec 5.6, 6.2 grading_schemes). The scheme comes from the student's
// institution row; nothing here assumes NIT Trichy (ACAD-F-001).
import { EPSILON } from './decimal';

export type GradingMode = 'absolute' | 'relative';

export interface GradeEntry {
  readonly letter: string;
  readonly gradePoints: number;
  readonly passing: boolean;
  /** Absolute mode only: the lowest percent that earns this letter. */
  readonly minPercent?: number | null;
}

export interface GradingScheme {
  readonly mode: GradingMode;
  readonly entries: readonly GradeEntry[];
}

function normaliseLetter(letter: string): string {
  return letter.trim().toUpperCase();
}

/** The scheme's entry for a letter, ignoring case and spaces; null when the letter isn't in it. */
export function gradeEntryFor(scheme: GradingScheme, letter: string): GradeEntry | null {
  const wanted = normaliseLetter(letter);
  return scheme.entries.find((entry) => normaliseLetter(entry.letter) === wanted) ?? null;
}

/** Spec 5.6 course result: grade points come from the scheme. Null for an unknown letter. */
export function gradePointsFor(scheme: GradingScheme, letter: string): number | null {
  return gradeEntryFor(scheme, letter)?.gradePoints ?? null;
}

/**
 * Spec 5.6 grading mode.
 * - relative: always null. The letter depends on the whole class, so it is never predicted.
 * - absolute: the highest letter whose minPercent ≤ percent, shown as "Expected (guide)".
 * Null when there is no percent yet or no letter is reached.
 */
export function expectedLetter(scheme: GradingScheme, percent: number | null): string | null {
  if (scheme.mode === 'relative' || percent === null) {
    return null;
  }
  let best: string | null = null;
  let bestMin = Number.NEGATIVE_INFINITY;
  for (const entry of scheme.entries) {
    const min = entry.minPercent;
    if (min === undefined || min === null || percent + EPSILON < min || min <= bestMin) {
      continue;
    }
    best = entry.letter;
    bestMin = min;
  }
  return best;
}
