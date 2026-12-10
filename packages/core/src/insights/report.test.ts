import { buildAttendanceReport, type ReportInput } from './report';
import { dlco, dsa, lab, os, snapshot } from './test-snapshots';

const input: ReportInput = {
  studentName: 'Test Student',
  institutionName: 'National Institute of Technology Tiruchirappalli',
  termName: 'July 2026 session',
  generatedOn: '2026-09-15',
  institutionTargetPercent: 75,
  subjects: [dsa, os, dlco, lab],
};

describe('5.10 report model (INS-F-001)', () => {
  const report = buildAttendanceReport(input);

  test('INS-F-001 the header has the student, institution, term and generation date', () => {
    expect(report).toMatchObject({
      studentName: 'Test Student',
      institutionName: 'National Institute of Technology Tiruchirappalli',
      termName: 'July 2026 session',
      generatedOn: '2026-09-15',
    });
  });

  test('INS-F-001 one row per subject: present, absent, held, percent, target, status', () => {
    expect(report.rows).toEqual([
      {
        subjectId: 'dsa',
        name: 'DSA',
        present: 34,
        absent: 6,
        held: 40,
        percent: '85.0',
        targetPercent: 75,
        status: { kind: 'can_miss', count: 5 },
      },
      {
        subjectId: 'os',
        name: 'OS',
        present: 28,
        absent: 12,
        held: 40,
        percent: '70.0',
        targetPercent: 75,
        status: { kind: 'attend_next', count: 8 },
      },
      {
        subjectId: 'dlco',
        name: 'DLCO',
        present: 10,
        absent: 10,
        held: 20,
        percent: '50.0',
        targetPercent: 75,
        status: { kind: 'attend_next', count: 20 },
      },
      {
        subjectId: 'lab',
        name: 'Python Lab',
        present: 3,
        absent: 1,
        held: 4,
        percent: '75.0',
        targetPercent: 100,
        status: { kind: 'unreachable' },
      },
    ]);
  });

  test('INS-F-001 the overall percent sums every subject', () => {
    // (34 + 28 + 10 + 3) / (40 + 40 + 20 + 4) = 75 / 104 = 72.115…% → "72.1"
    expect(report.overall).toEqual({ present: 75, absent: 29, held: 104, percent: '72.1' });
  });

  test('INS-F-001 a percent just under the target never shows as the target', () => {
    const nearly = snapshot({
      present: 2999,
      absent: 1001,
      held: 4000,
      percent: 74.975,
      isOnTrack: false,
    });
    const result = buildAttendanceReport({ ...input, subjects: [nearly] });
    expect(result.rows[0]?.percent).toBe('74.9');
    expect(result.overall.percent).toBe('74.9');
  });

  test('INS-F-001 an empty term reports 0.0 overall', () => {
    const result = buildAttendanceReport({ ...input, subjects: [] });
    expect(result.rows).toEqual([]);
    expect(result.overall).toEqual({ present: 0, absent: 0, held: 0, percent: '0.0' });
  });
});
