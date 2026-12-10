import { cgpa, creditsMissing, sgpa, whatIfSgpa, type ResultLine } from './gpa';
import { gradePointsFor, type GradingScheme } from './scheme';

// seed/nitt_grading_scheme.csv, mode from seed/institution_nitt.csv.
const nitt: GradingScheme = {
  mode: 'relative',
  entries: [
    { letter: 'S', gradePoints: 10, passing: true },
    { letter: 'A', gradePoints: 9, passing: true },
    { letter: 'B', gradePoints: 8, passing: true },
    { letter: 'C', gradePoints: 7, passing: true },
    { letter: 'D', gradePoints: 6, passing: true },
    { letter: 'E', gradePoints: 5, passing: true },
    { letter: 'F', gradePoints: 0, passing: false },
  ],
};

function line(code: string, credits: number | null, letter: string): ResultLine {
  const gradePoints = gradePointsFor(nitt, letter);
  if (gradePoints === null) {
    throw new Error(`unknown letter ${letter}`);
  }
  return { code, credits, gradePoints };
}

// Spec 5.6 test vector: NIT Trichy MCA Semester I.
const mcaSemesterOne: ResultLine[] = [
  line('CA711', 3, 'A'),
  line('CA713', 4, 'S'),
  line('CA715', 3, 'B'),
  line('CA717', 3, 'A'),
  line('CA719', 4, 'S'),
  line('CA701', 2, 'S'),
  line('CA703', 2, 'A'),
];

describe('5.6 SGPA test vectors (GRD-F-001)', () => {
  test('GRD-F-001 credits 4, 4, 3 with points 10, 8, 9 give 9.00', () => {
    const result = sgpa([
      { code: 'X1', credits: 4, gradePoints: 10 },
      { code: 'X2', credits: 4, gradePoints: 8 },
      { code: 'X3', credits: 3, gradePoints: 9 },
    ]);
    expect(result?.value).toBeCloseTo(99 / 11, 9);
    expect(result?.display).toBe('9.00');
    expect(result?.credits).toBe(11);
  });

  test('GRD-F-001 credits 3 (S), 3 (A), 2 (F) give 7.125, shown as 7.13', () => {
    const result = sgpa([line('X1', 3, 'S'), line('X2', 3, 'A'), line('X3', 2, 'F')]);
    expect(result?.value).toBe(7.125);
    expect(result?.display).toBe('7.13');
  });

  test('GRD-F-001 NIT Trichy MCA Semester I gives 196 / 21, shown as 9.33', () => {
    const result = sgpa(mcaSemesterOne);
    expect(result?.value).toBeCloseTo(196 / 21, 9);
    expect(result?.display).toBe('9.33');
    expect(result?.credits).toBe(21);
  });

  test('GRD-F-001 no results gives null ("No results yet")', () => {
    expect(sgpa([])).toBeNull();
    expect(cgpa([])).toBeNull();
    expect(cgpa([[], []])).toBeNull();
  });
});

describe('5.6 rounding is exact half-up (plan D3)', () => {
  test('5.6 values exactly halfway round up', () => {
    // (1 × 9 + 7 × 8) / 8 = 8.125 → "8.13"; (5 × 10 + 3 × 9) / 8 = 9.625 → "9.63"
    expect(sgpa([line('A1', 1, 'A'), line('A2', 7, 'B')])?.display).toBe('8.13');
    expect(sgpa([line('B1', 5, 'S'), line('B2', 3, 'A')])?.display).toBe('9.63');
  });

  test('5.6 other values round to the nearest hundredth', () => {
    // (2 × 9 + 1 × 8) / 3 = 8.666… → "8.67"; (1 × 9 + 2 × 8) / 3 = 8.333… → "8.33"
    expect(sgpa([line('C1', 2, 'A'), line('C2', 1, 'B')])?.display).toBe('8.67');
    expect(sgpa([line('D1', 1, 'A'), line('D2', 2, 'B')])?.display).toBe('8.33');
  });

  test('5.6 half credits and half points stay exact', () => {
    // (1.5 × 8.5 + 2.5 × 7) / 4 = (12.75 + 17.5) / 4 = 7.5625 → "7.56"
    const result = sgpa([
      { code: 'H1', credits: 1.5, gradePoints: 8.5 },
      { code: 'H2', credits: 2.5, gradePoints: 7 },
    ]);
    expect(result?.value).toBe(7.5625);
    expect(result?.display).toBe('7.56');
    expect(result?.credits).toBe(4);
  });

  test('5.6 a straight 10 shows as 10.00 and all F as 0.00', () => {
    expect(sgpa([line('S1', 4, 'S')])?.display).toBe('10.00');
    expect(sgpa([line('F1', 4, 'F')])?.display).toBe('0.00');
  });
});

describe('5.6 credits missing', () => {
  test('GRD-F-001 courses without credits are left out and listed', () => {
    const results = [...mcaSemesterOne.slice(0, 5), line('CA701', null, 'S')];
    // (27 + 40 + 24 + 27 + 40) / 17 = 158 / 17 = 9.294… → "9.29"
    expect(sgpa(results)?.display).toBe('9.29');
    expect(creditsMissing(results)).toEqual(['CA701']);
  });

  test('GRD-F-001 the notice lists each code once, in order', () => {
    const results = [line('CA703', null, 'A'), line('CA701', null, 'S'), line('CA703', null, 'B')];
    expect(creditsMissing(results)).toEqual(['CA703', 'CA701']);
    expect(creditsMissing(mcaSemesterOne)).toEqual([]);
  });

  test('GRD-F-001 a term where no result has credits gives null', () => {
    expect(sgpa([line('CA701', null, 'S')])).toBeNull();
  });

  test('5.6 zero-credit courses add nothing to either sum', () => {
    expect(sgpa([line('Z1', 0, 'F'), line('Z2', 4, 'S')])?.display).toBe('10.00');
    expect(sgpa([line('Z1', 0, 'S')])).toBeNull();
  });
});

describe('5.6 CGPA', () => {
  test('GRD-F-001 CGPA is the same sum over every term', () => {
    const semesterTwo = [line('CA710', 4, 'A'), line('CA712', 3, 'B')];
    // (196 + 36 + 24) / (21 + 7) = 256 / 28 = 9.142… → "9.14"
    const result = cgpa([mcaSemesterOne, semesterTwo]);
    expect(result?.value).toBeCloseTo(256 / 28, 9);
    expect(result?.display).toBe('9.14');
    expect(result?.credits).toBe(28);
  });

  test('GRD-F-001 CGPA is not the mean of the SGPAs', () => {
    const one = [line('P1', 4, 'S')];
    const two = [line('Q1', 1, 'F')];
    // Mean of SGPAs would be 5.00; the credit-weighted sum is 40 / 5 = 8.00.
    expect(cgpa([one, two])?.display).toBe('8.00');
  });
});

describe('GRD-F-002 what-if SGPA', () => {
  const courses = [
    { code: 'CA711', credits: 3 },
    { code: 'CA713', credits: 4 },
    { code: 'CA701', credits: null },
  ];

  test('GRD-F-002 every course picked gives the SGPA those letters would give', () => {
    const result = whatIfSgpa(
      nitt,
      courses.slice(0, 2),
      { CA711: 'A', CA713: 'S' }, // (27 + 40) / 7 = 9.571… → "9.57"
    );
    expect(result.sgpa?.display).toBe('9.57');
    expect(result.picked).toBe(2);
    expect(result.total).toBe(2);
    expect(result.creditsMissing).toEqual([]);
  });

  test('GRD-F-002 unpicked courses are left out and counted (plan D8)', () => {
    const result = whatIfSgpa(nitt, courses, { CA713: 's' });
    expect(result.sgpa?.display).toBe('10.00');
    expect(result.picked).toBe(1);
    expect(result.total).toBe(3);
  });

  test('GRD-F-002 a letter the scheme lacks counts as no pick', () => {
    const result = whatIfSgpa(nitt, courses, { CA711: 'Z', CA713: undefined });
    expect(result.sgpa).toBeNull();
    expect(result.picked).toBe(0);
  });

  test('GRD-F-002 a picked course without credits is listed as missing', () => {
    const result = whatIfSgpa(nitt, courses, { CA701: 'S' });
    expect(result.sgpa).toBeNull();
    expect(result.picked).toBe(1);
    expect(result.creditsMissing).toEqual(['CA701']);
  });

  test('GRD-F-002 picks are not changed by the calculation', () => {
    const picks = Object.freeze({ CA711: 'B' });
    whatIfSgpa(nitt, courses, picks);
    expect(picks).toEqual({ CA711: 'B' });
  });
});
