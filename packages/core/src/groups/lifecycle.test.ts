import { describe, expect, it } from 'vitest';
import {
  archiveDate,
  ARCHIVE_AFTER_DAYS,
  checkStartNextSemester,
  defaultGroupName,
  isArchiveDue,
  membersForNextSemester,
} from './lifecycle';

describe('default group name', () => {
  it('GRP-F-001 comes from the batch label, semester and section', () => {
    expect(
      defaultGroupName({
        prefix: 'MCA 2026-29',
        programmeCode: 'MCA',
        semesterNumber: 1,
        section: null,
      }),
    ).toBe('MCA 2026-29 Sem 1');
    expect(
      defaultGroupName({
        prefix: 'MCA 2026-29',
        programmeCode: 'MCA',
        semesterNumber: 2,
        section: ' B ',
      }),
    ).toBe('MCA 2026-29 Sem 2 B');
  });

  it('GRP-F-001 falls back to the programme code and keeps to 60 characters', () => {
    expect(
      defaultGroupName({ prefix: null, programmeCode: 'MCA', semesterNumber: 1, section: '' }),
    ).toBe('MCA Sem 1');
    expect(
      defaultGroupName({ prefix: '  ', programmeCode: 'MCA', semesterNumber: 1, section: null }),
    ).toBe('MCA Sem 1');
    const long = defaultGroupName({
      prefix: 'X'.repeat(70),
      programmeCode: 'MCA',
      semesterNumber: 1,
      section: null,
    });
    expect(long).toHaveLength(60);
  });
});

describe('archiving', () => {
  it('GRP-F-050 a group archives 60 days after its term ends', () => {
    expect(ARCHIVE_AFTER_DAYS).toBe(60);
    // The July 2026 term ends on 17 Dec 2026 (seed/nitt_mca_terms.csv).
    expect(archiveDate('2026-12-17')).toBe('2027-02-15');
    expect(isArchiveDue('2026-12-17', '2027-02-14')).toBe(false);
    expect(isArchiveDue('2026-12-17', '2027-02-15')).toBe(true);
    expect(isArchiveDue('2026-12-17', '2027-03-01')).toBe(true);
  });
});

describe('moving a group to the next semester', () => {
  const offered = {
    actorRole: 'class_rep' as const,
    groupArchived: false,
    nextSemesterOffered: true,
  };

  it('GRP-F-051 a class rep can start the next semester once it is offered', () => {
    expect(checkStartNextSemester(offered)).toBeNull();
    expect(checkStartNextSemester({ ...offered, nextSemesterOffered: false })).toBe('not_offered');
  });

  it('GRP-F-051 only a class rep of a live group can do it', () => {
    expect(checkStartNextSemester({ ...offered, actorRole: 'student' })).toBe('GRP-503');
    expect(checkStartNextSemester({ ...offered, actorRole: 'teacher' })).toBe('GRP-503');
    expect(checkStartNextSemester({ ...offered, actorRole: null })).toBe('GRP-503');
    expect(checkStartNextSemester({ ...offered, groupArchived: true })).toBe('GRP-505');
  });

  it('GRP-F-051 every active student and rep moves with the same role; teachers do not (D7)', () => {
    expect(
      membersForNextSemester([
        { userId: 'rep', role: 'class_rep', status: 'active' },
        { userId: 'student', role: 'student', status: 'active' },
        { userId: 'teacher', role: 'teacher', status: 'active' },
        { userId: 'left', role: 'student', status: 'left' },
        { userId: 'removed', role: 'student', status: 'removed' },
      ]),
    ).toEqual([
      { userId: 'rep', role: 'class_rep' },
      { userId: 'student', role: 'student' },
    ]);
  });
});
