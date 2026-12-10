import { expectedLetter, gradeEntryFor, gradePointsFor, type GradingScheme } from './scheme';

const relative: GradingScheme = {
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

// An absolute scheme for another institution (ACAD-F-001): entries in no particular order.
const absolute: GradingScheme = {
  mode: 'absolute',
  entries: [
    { letter: 'B', gradePoints: 8, passing: true, minPercent: 70 },
    { letter: 'O', gradePoints: 10, passing: true, minPercent: 90 },
    { letter: 'F', gradePoints: 0, passing: false, minPercent: 0 },
    { letter: 'A', gradePoints: 9, passing: true, minPercent: 80 },
    { letter: 'P', gradePoints: 4, passing: true, minPercent: 40 },
    { letter: 'I', gradePoints: 0, passing: false },
  ],
};

describe('5.6 grade points come from the scheme', () => {
  test('GRD-F-001 NIT Trichy letters map to S 10, A 9, B 8, C 7, D 6, E 5, F 0', () => {
    const points = ['S', 'A', 'B', 'C', 'D', 'E', 'F'].map((l) => gradePointsFor(relative, l));
    expect(points).toEqual([10, 9, 8, 7, 6, 5, 0]);
  });

  test('GRD-F-001 letters match without regard to case or spaces', () => {
    expect(gradePointsFor(relative, ' a ')).toBe(9);
    expect(gradeEntryFor(relative, 'f')?.passing).toBe(false);
  });

  test('GRD-F-001 an unknown letter has no grade points', () => {
    expect(gradePointsFor(relative, 'Z')).toBeNull();
    expect(gradeEntryFor(relative, '')).toBeNull();
  });
});

describe('5.6 expected letter', () => {
  test('GRD-F-001 relative mode: the expected letter is null for every percent', () => {
    for (let percent = 0; percent <= 100; percent += 0.5) {
      expect(expectedLetter(relative, percent)).toBeNull();
    }
    expect(expectedLetter(relative, null)).toBeNull();
  });

  test('GRD-F-001 absolute mode: the highest letter whose min_percent ≤ percent', () => {
    expect(expectedLetter(absolute, 95)).toBe('O');
    expect(expectedLetter(absolute, 90)).toBe('O');
    expect(expectedLetter(absolute, 89.99)).toBe('A');
    expect(expectedLetter(absolute, 72)).toBe('B');
    expect(expectedLetter(absolute, 40)).toBe('P');
    expect(expectedLetter(absolute, 12)).toBe('F');
  });

  test('GRD-F-001 absolute mode tolerates floating-point noise at a boundary', () => {
    expect(expectedLetter(absolute, 80 - 1e-12)).toBe('A');
  });

  test('GRD-F-001 absolute mode: no percent, or none reached, gives null', () => {
    expect(expectedLetter(absolute, null)).toBeNull();
    const noFloor: GradingScheme = {
      mode: 'absolute',
      entries: [{ letter: 'A', gradePoints: 9, passing: true, minPercent: 80 }],
    };
    expect(expectedLetter(noFloor, 50)).toBeNull();
  });
});
