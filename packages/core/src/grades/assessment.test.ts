import {
  SUGGESTED_ASSESSMENT_TITLES,
  assessmentIssues,
  assessmentPercent,
  subjectMarks,
  type Assessment,
} from './assessment';
import { formatPercentOneDecimal } from './decimal';

function assessment(overrides: Partial<Assessment> = {}): Assessment {
  return { title: '1st Assessment', scored: 15, maxMarks: 20, ...overrides };
}

describe('5.6 assessment percent', () => {
  test('GRD-F-001 percent is scored / maxMarks × 100', () => {
    expect(assessmentPercent({ scored: 15, maxMarks: 20 })).toBe(75);
    expect(assessmentPercent({ scored: 0, maxMarks: 50 })).toBe(0);
  });

  test('GRD-F-001 percent is clamped to 0..100', () => {
    expect(assessmentPercent({ scored: 25, maxMarks: 20 })).toBe(100);
    expect(assessmentPercent({ scored: -3, maxMarks: 20 })).toBe(0);
  });

  test('GRD-F-001 a maximum that is not positive gives 0, never a division by zero', () => {
    expect(assessmentPercent({ scored: 5, maxMarks: 0 })).toBe(0);
    expect(assessmentPercent({ scored: 5, maxMarks: Number.NaN })).toBe(0);
  });
});

describe('5.6 assessment fields', () => {
  test('GRD-F-001 a valid assessment has no issues', () => {
    expect(assessmentIssues(assessment())).toEqual([]);
    expect(assessmentIssues(assessment({ scored: 20, weightPercent: 100 }))).toEqual([]);
    expect(
      assessmentIssues(assessment({ maxMarks: 1000, scored: 0, weightPercent: null })),
    ).toEqual([]);
  });

  test('GRD-702 marks over the maximum are refused', () => {
    expect(assessmentIssues(assessment({ scored: 20.5 }))).toEqual([
      { field: 'scored', reason: 'over_max', code: 'GRD-702' },
    ]);
  });

  test('GRD-F-001 the title is required and at most 60 characters', () => {
    expect(assessmentIssues(assessment({ title: '   ' }))).toEqual([
      { field: 'title', reason: 'required' },
    ]);
    expect(assessmentIssues(assessment({ title: 'x'.repeat(60) }))).toEqual([]);
    expect(assessmentIssues(assessment({ title: 'x'.repeat(61) }))).toEqual([
      { field: 'title', reason: 'too_long' },
    ]);
  });

  test('GRD-F-001 the maximum is above 0 and at most 1000', () => {
    expect(assessmentIssues(assessment({ maxMarks: 0, scored: 0 }))).toEqual([
      { field: 'maxMarks', reason: 'out_of_range' },
    ]);
    expect(assessmentIssues(assessment({ maxMarks: 1001, scored: 0 }))).toEqual([
      { field: 'maxMarks', reason: 'out_of_range' },
    ]);
    expect(assessmentIssues(assessment({ maxMarks: Number.NaN, scored: 0 }))).toEqual([
      { field: 'maxMarks', reason: 'not_a_number' },
    ]);
  });

  test('GRD-F-001 scored is a number, 0 or more', () => {
    expect(assessmentIssues(assessment({ scored: -1 }))).toEqual([
      { field: 'scored', reason: 'negative' },
    ]);
    expect(assessmentIssues(assessment({ scored: Number.POSITIVE_INFINITY }))).toEqual([
      { field: 'scored', reason: 'not_a_number' },
    ]);
  });

  test('GRD-F-001 a weight is above 0 and at most 100', () => {
    expect(assessmentIssues(assessment({ weightPercent: 0 }))).toEqual([
      { field: 'weightPercent', reason: 'out_of_range' },
    ]);
    expect(assessmentIssues(assessment({ weightPercent: 100.5 }))).toEqual([
      { field: 'weightPercent', reason: 'out_of_range' },
    ]);
    expect(assessmentIssues(assessment({ weightPercent: Number.NaN }))).toEqual([
      { field: 'weightPercent', reason: 'not_a_number' },
    ]);
  });

  test('GRD-F-001 every issue is reported at once', () => {
    const issues = assessmentIssues({ title: '', scored: -1, maxMarks: 0, weightPercent: 0 });
    expect(issues.map((issue) => issue.field)).toEqual([
      'title',
      'maxMarks',
      'scored',
      'weightPercent',
    ]);
  });

  test('GRD-F-001 the suggested titles are the six from 5.6', () => {
    expect(SUGGESTED_ASSESSMENT_TITLES).toEqual([
      '1st Assessment',
      '2nd Assessment',
      'Compensation',
      'Assignment',
      'Lab exam',
      'End semester',
    ]);
  });
});

describe('5.6 subject marks', () => {
  test('GRD-F-001 no assessments: no marks yet', () => {
    expect(subjectMarks([])).toEqual({ status: 'none' });
  });

  test('GRD-F-001 no weights: Σ scored / Σ maxMarks × 100', () => {
    const result = subjectMarks([
      assessment({ scored: 15, maxMarks: 20 }),
      assessment({ title: 'Assignment', scored: 8, maxMarks: 10 }),
      assessment({ title: 'End semester', scored: 30, maxMarks: 50 }),
    ]);
    // 53 / 80 = 66.25%, which is not the mean of 75, 80 and 60.
    expect(result.status).toBe('ok');
    expect(result.status === 'ok' && result.percent).toBeCloseTo(66.25, 9);
    expect(result.status === 'ok' && result.weighted).toBe(false);
  });

  test('GRD-F-001 every assessment weighted: Σ (percent × weight) / Σ weight', () => {
    const result = subjectMarks([
      assessment({ scored: 15, maxMarks: 20, weightPercent: 20 }),
      assessment({ title: '2nd Assessment', scored: 10, maxMarks: 20, weightPercent: 20 }),
      assessment({ title: 'End semester', scored: 45, maxMarks: 60, weightPercent: 60 }),
    ]);
    // (75 × 20 + 50 × 20 + 75 × 60) / 100 = 70
    expect(result).toEqual({ status: 'ok', percent: 70, weighted: true });
  });

  test('GRD-F-001 weights need not add up to 100', () => {
    const result = subjectMarks([
      assessment({ scored: 20, maxMarks: 20, weightPercent: 10 }),
      assessment({ scored: 10, maxMarks: 20, weightPercent: 30 }),
    ]);
    // (100 × 10 + 50 × 30) / 40 = 62.5
    expect(result).toEqual({ status: 'ok', percent: 62.5, weighted: true });
  });

  test('GRD-701 mixed weights are refused', () => {
    const result = subjectMarks([
      assessment({ weightPercent: 40 }),
      assessment({ title: 'Assignment', weightPercent: null }),
    ]);
    expect(result).toEqual({ status: 'mixed_weights', code: 'GRD-701' });
  });

  test('GRD-F-001 a subject is clamped to 100 even if stored marks exceed the maximum', () => {
    expect(subjectMarks([assessment({ scored: 30, maxMarks: 20 })])).toEqual({
      status: 'ok',
      percent: 100,
      weighted: false,
    });
  });

  test('5.6 sums that cannot be divided give no marks (plan clarification c)', () => {
    expect(subjectMarks([assessment({ maxMarks: 0, scored: 0 })])).toEqual({ status: 'none' });
    expect(subjectMarks([assessment({ weightPercent: 0 })])).toEqual({ status: 'none' });
  });
});

describe('5.6 percent display (plan D10)', () => {
  test('GRD-F-001 a subject percent shows one decimal, rounded half-up', () => {
    expect(formatPercentOneDecimal(66.25)).toBe('66.3');
    expect(formatPercentOneDecimal(85.24)).toBe('85.2');
    expect(formatPercentOneDecimal(70)).toBe('70.0');
    expect(formatPercentOneDecimal(100)).toBe('100.0');
  });
});
