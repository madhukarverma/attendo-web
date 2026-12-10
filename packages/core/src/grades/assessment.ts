// Assessments and subject marks (spec 5.6, GRD-F-001).
import { clamp } from './decimal';

/** Spec 5.6: offered as one-tap chips in the add form. */
export const SUGGESTED_ASSESSMENT_TITLES = [
  '1st Assessment',
  '2nd Assessment',
  'Compensation',
  'Assignment',
  'Lab exam',
  'End semester',
] as const;

/** Spec 5.6 and 6.4 field limits. */
export const ASSESSMENT_LIMITS = {
  titleMaxLength: 60,
  maxMarksMax: 1000,
  weightPercentMax: 100,
} as const;

export interface Assessment {
  readonly title: string;
  readonly scored: number;
  readonly maxMarks: number;
  /** ISO date (yyyy-mm-dd), optional. */
  readonly assessedOn?: string | null;
  readonly weightPercent?: number | null;
}

export type AssessmentField = 'title' | 'scored' | 'maxMarks' | 'weightPercent';

export type AssessmentIssueReason =
  | 'required'
  | 'too_long'
  | 'not_a_number'
  | 'negative'
  | 'out_of_range'
  /** GRD-702 "Marks can't be more than the maximum." */
  | 'over_max';

export interface AssessmentIssue {
  readonly field: AssessmentField;
  readonly reason: AssessmentIssueReason;
  /** The section 17 error code, where the issue has one. */
  readonly code?: 'GRD-702';
}

/**
 * Checks one assessment against spec 5.6: a title of 1 to 60 characters, scored ≥ 0,
 * 0 < maxMarks ≤ 1000, scored ≤ maxMarks (GRD-702), and an optional weight above 0, at most 100.
 * The forms (Zod) and the database checks enforce the same rules; an empty list means valid.
 */
export function assessmentIssues(assessment: Assessment): AssessmentIssue[] {
  const issues: AssessmentIssue[] = [];
  const title = assessment.title.trim();
  if (title.length === 0) {
    issues.push({ field: 'title', reason: 'required' });
  } else if (title.length > ASSESSMENT_LIMITS.titleMaxLength) {
    issues.push({ field: 'title', reason: 'too_long' });
  }

  const { scored, maxMarks, weightPercent } = assessment;
  const maxIsValid = Number.isFinite(maxMarks) && maxMarks > 0;
  if (!Number.isFinite(maxMarks)) {
    issues.push({ field: 'maxMarks', reason: 'not_a_number' });
  } else if (!maxIsValid || maxMarks > ASSESSMENT_LIMITS.maxMarksMax) {
    issues.push({ field: 'maxMarks', reason: 'out_of_range' });
  }

  if (!Number.isFinite(scored)) {
    issues.push({ field: 'scored', reason: 'not_a_number' });
  } else if (scored < 0) {
    issues.push({ field: 'scored', reason: 'negative' });
  } else if (maxIsValid && scored > maxMarks) {
    issues.push({ field: 'scored', reason: 'over_max', code: 'GRD-702' });
  }

  if (weightPercent !== undefined && weightPercent !== null) {
    if (!Number.isFinite(weightPercent)) {
      issues.push({ field: 'weightPercent', reason: 'not_a_number' });
    } else if (weightPercent <= 0 || weightPercent > ASSESSMENT_LIMITS.weightPercentMax) {
      issues.push({ field: 'weightPercent', reason: 'out_of_range' });
    }
  }
  return issues;
}

/** Spec 5.6: percent = clamp(scored / maxMarks × 100, 0, 100). 0 when maxMarks isn't positive. */
export function assessmentPercent(assessment: Pick<Assessment, 'scored' | 'maxMarks'>): number {
  if (!(assessment.maxMarks > 0)) {
    return 0;
  }
  return clamp((assessment.scored / assessment.maxMarks) * 100, 0, 100);
}

export type SubjectMarks =
  /** No assessments yet: "No marks yet". */
  | { readonly status: 'none' }
  /** Some assessments have a weight and some don't: GRD-701. */
  | { readonly status: 'mixed_weights'; readonly code: 'GRD-701' }
  | { readonly status: 'ok'; readonly percent: number; readonly weighted: boolean };

function hasWeight(assessment: Assessment): boolean {
  return assessment.weightPercent !== undefined && assessment.weightPercent !== null;
}

/**
 * Spec 5.6 subject marks.
 * - No weights: Σ scored / Σ maxMarks × 100.
 * - Every assessment weighted: Σ (assessment percent × weight) / Σ weight.
 * - Mixed: GRD-701 "Give every assessment a weight, or none".
 * Pass the subject's live assessments only (soft-deleted rows filtered out).
 */
export function subjectMarks(assessments: readonly Assessment[]): SubjectMarks {
  if (assessments.length === 0) {
    return { status: 'none' };
  }
  const weightedCount = assessments.filter(hasWeight).length;
  if (weightedCount !== 0 && weightedCount !== assessments.length) {
    return { status: 'mixed_weights', code: 'GRD-701' };
  }

  if (weightedCount === 0) {
    let scored = 0;
    let max = 0;
    for (const assessment of assessments) {
      scored += assessment.scored;
      max += assessment.maxMarks;
    }
    if (!(max > 0)) {
      return { status: 'none' };
    }
    return { status: 'ok', percent: clamp((scored / max) * 100, 0, 100), weighted: false };
  }

  let weightedSum = 0;
  let totalWeight = 0;
  for (const assessment of assessments) {
    const weight = assessment.weightPercent ?? 0;
    weightedSum += assessmentPercent(assessment) * weight;
    totalWeight += weight;
  }
  if (!(totalWeight > 0)) {
    return { status: 'none' };
  }
  return { status: 'ok', percent: clamp(weightedSum / totalWeight, 0, 100), weighted: true };
}
