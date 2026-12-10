// SGPA, CGPA and the what-if SGPA (spec 5.6, GRD-F-001, GRD-F-002; plan D3, D8).
import { divideRoundHalfUp, formatHundredths, toTenths } from './decimal';
import { gradePointsFor, type GradingScheme } from './scheme';

/** One course's result as it counts towards a GPA. */
export interface ResultLine {
  /** Course code, for the "Credits missing for: ..." notice. */
  readonly code: string;
  /** numeric(3,1); null when the course has no credits recorded. */
  readonly credits: number | null;
  /** numeric(3,1), from the scheme (F counts as 0). */
  readonly gradePoints: number;
}

export interface GradePointAverage {
  /** Full precision, for further sums (spec 5.6: inputs keep full precision). */
  readonly value: number;
  /** Two decimals, rounded half-up on the exact fraction: 7.125 → "7.13". */
  readonly display: string;
  /** Σ credits that counted. */
  readonly credits: number;
}

function hasCredits(line: ResultLine): line is ResultLine & { readonly credits: number } {
  return line.credits !== null && Number.isFinite(line.credits);
}

/**
 * Σ(credits × gradePoints) / Σ credits over the lines, computed in tenths so it's exact.
 * Lines without credits are left out (see creditsMissing). Null when nothing counts:
 * the screen shows "No results yet".
 */
function average(lines: readonly ResultLine[]): GradePointAverage | null {
  let weightedTenthsSquared = 0;
  let creditTenths = 0;
  for (const line of lines) {
    if (!hasCredits(line)) {
      continue;
    }
    const credits = toTenths(line.credits);
    weightedTenthsSquared += credits * toTenths(line.gradePoints);
    creditTenths += credits;
  }
  if (creditTenths <= 0) {
    return null;
  }
  // value = (Σ c×p in hundredths) / (Σ c in tenths × 10); hundredths of the value for display.
  const denominator = creditTenths * 10;
  return {
    value: weightedTenthsSquared / denominator,
    display: formatHundredths(divideRoundHalfUp(weightedTenthsSquared * 100, denominator)),
    credits: creditTenths / 10,
  };
}

/** Spec 5.6: SGPA(term) = Σ(credits × gradePoints) / Σ credits over that term's results. */
export function sgpa(termResults: readonly ResultLine[]): GradePointAverage | null {
  return average(termResults);
}

/** Spec 5.6: CGPA is the same sum over every term's results. */
export function cgpa(resultsByTerm: readonly (readonly ResultLine[])[]): GradePointAverage | null {
  return average(resultsByTerm.flat());
}

/** Spec 5.6: the codes for "Credits missing for: CA701", in order, without repeats. */
export function creditsMissing(results: readonly ResultLine[]): string[] {
  const codes: string[] = [];
  for (const line of results) {
    if (!hasCredits(line) && !codes.includes(line.code)) {
      codes.push(line.code);
    }
  }
  return codes;
}

/** A course of the term, as offered in the what-if panel. */
export interface WhatIfCourse {
  readonly code: string;
  readonly credits: number | null;
}

export interface WhatIfSgpa {
  /** Null until at least one picked course has credits. */
  readonly sgpa: GradePointAverage | null;
  /** Courses with a valid pick: "Based on N of M courses" until N = M (plan D8). */
  readonly picked: number;
  readonly total: number;
  readonly creditsMissing: string[];
}

/**
 * GRD-F-002: the SGPA the hoped-for letters would give. Picks are keyed by course code and are
 * never saved. A course without a pick, or with a letter the scheme doesn't have, is left out.
 */
export function whatIfSgpa(
  scheme: GradingScheme,
  courses: readonly WhatIfCourse[],
  picks: Readonly<Record<string, string | undefined>>,
): WhatIfSgpa {
  const lines: ResultLine[] = [];
  for (const course of courses) {
    const letter = picks[course.code];
    const gradePoints = letter === undefined ? null : gradePointsFor(scheme, letter);
    if (gradePoints !== null) {
      lines.push({ code: course.code, credits: course.credits, gradePoints });
    }
  }
  return {
    sgpa: average(lines),
    picked: lines.length,
    total: courses.length,
    creditsMissing: creditsMissing(lines),
  };
}
