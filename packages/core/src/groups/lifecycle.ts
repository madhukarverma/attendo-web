import { addDays, type IsoDate } from '../dates/iso-date';
import type { GroupErrorCode, GroupRole, MemberStatus } from './membership';

export const GROUP_NAME_MAX = 60;
export const GROUP_SECTION_MAX = 10;

/**
 * GRP-F-001: the default name comes from the programme, term and section, for example
 * "MCA 2026-29 Sem 1" or "MCA 2026-29 Sem 1 B". `prefix` is the batch label of the college pack
 * (`batch_label` in seed/institution_nitt.csv); without one, the programme code is used.
 */
export function defaultGroupName(parts: {
  prefix: string | null;
  programmeCode: string;
  semesterNumber: number;
  section: string | null;
}): string {
  const prefix = parts.prefix?.trim() || parts.programmeCode.trim();
  const section = parts.section?.trim();
  const name = `${prefix} Sem ${String(parts.semesterNumber)}${section ? ` ${section}` : ''}`;
  return name.slice(0, GROUP_NAME_MAX).trimEnd();
}

/** GRP-F-050: a group archives automatically 60 days after its term ends. */
export const ARCHIVE_AFTER_DAYS = 60;

export function archiveDate(termEndsOn: IsoDate): IsoDate {
  return addDays(termEndsOn, ARCHIVE_AFTER_DAYS);
}

export function isArchiveDue(termEndsOn: IsoDate, today: IsoDate): boolean {
  return today >= archiveDate(termEndsOn);
}

/**
 * GRP-F-051: "Start Semester II for this group". Only a class rep of a group that isn't archived,
 * and only once moving to the next semester is offered (ACAD-F-002).
 */
export function checkStartNextSemester(facts: {
  actorRole: GroupRole | null;
  groupArchived: boolean;
  nextSemesterOffered: boolean;
}): GroupErrorCode | 'not_offered' | null {
  if (facts.groupArchived) return 'GRP-505';
  if (facts.actorRole !== 'class_rep') return 'GRP-503';
  if (!facts.nextSemesterOffered) return 'not_offered';
  return null;
}

/**
 * Who moves to the next semester's group (GRP-F-051): every active student and class rep, with the
 * same role. Teachers teach one semester's courses, so they don't carry over; they join the new
 * group with its teacher code (decision D7).
 */
export function membersForNextSemester(
  members: readonly { userId: string; role: GroupRole; status: MemberStatus }[],
): { userId: string; role: 'student' | 'class_rep' }[] {
  return members.flatMap((member) =>
    member.status === 'active' && member.role !== 'teacher'
      ? [{ userId: member.userId, role: member.role }]
      : [],
  );
}
