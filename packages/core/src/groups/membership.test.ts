import { describe, expect, it } from 'vitest';
import {
  canEditGroupTimetable,
  canPostAnnouncement,
  canSeeTeacherView,
  checkJoin,
  checkPromote,
  checkRemove,
  countsTowardGroupLimit,
  isLastRepLeaving,
  MAX_ACTIVE_GROUPS,
  MAX_CLASS_REPS,
  type Actor,
  type JoinFacts,
  type Target,
} from './membership';

const joinFacts = (overrides: Partial<JoinFacts>): JoinFacts => ({
  matched: 'join',
  groupArchived: false,
  isTeacherVerified: false,
  existingStatus: null,
  countedGroups: 0,
  ...overrides,
});

const rep: Actor = { role: 'class_rep', isAdmin: false };
const student: Actor = { role: 'student', isAdmin: false };
const teacher: Actor = { role: 'teacher', isAdmin: false };
const outsider: Actor = { role: null, isAdmin: false };
const admin: Actor = { role: null, isAdmin: true };

const target = (overrides: Partial<Target>): Target => ({
  role: 'student',
  status: 'active',
  isSelf: false,
  ...overrides,
});
const open = { archived: false, repCount: 1 };

describe('joining a group', () => {
  it('GRP-F-002 a student joins with the join code', () => {
    expect(checkJoin(joinFacts({}))).toEqual({ ok: true, action: 'join', role: 'student' });
  });

  it('GRP-F-002 a student who left can join again', () => {
    expect(checkJoin(joinFacts({ existingStatus: 'left' }))).toEqual({
      ok: true,
      action: 'join',
      role: 'student',
    });
  });

  it('GRP-F-002 an active member just opens the group', () => {
    expect(checkJoin(joinFacts({ existingStatus: 'active', countedGroups: 3 }))).toEqual({
      ok: true,
      action: 'already_member',
    });
  });

  it('GRP-501 an unknown code is refused', () => {
    expect(checkJoin(joinFacts({ matched: null }))).toEqual({ ok: false, code: 'GRP-501' });
  });

  it('GRP-501 a member the reps removed cannot rejoin with the code (D6)', () => {
    expect(checkJoin(joinFacts({ existingStatus: 'removed' }))).toEqual({
      ok: false,
      code: 'GRP-501',
    });
  });

  it('GRP-502 a student in 3 groups must leave one first', () => {
    expect(MAX_ACTIVE_GROUPS).toBe(3);
    expect(checkJoin(joinFacts({ countedGroups: 2 })).ok).toBe(true);
    expect(checkJoin(joinFacts({ countedGroups: 3 }))).toEqual({ ok: false, code: 'GRP-502' });
  });

  it('GRP-505 an archived group cannot be joined', () => {
    expect(checkJoin(joinFacts({ groupArchived: true }))).toEqual({ ok: false, code: 'GRP-505' });
  });

  it('section 7 only verified teachers can use a teacher code; others see GRP-501', () => {
    expect(
      checkJoin(joinFacts({ matched: 'teacher', isTeacherVerified: true, countedGroups: 3 })),
    ).toEqual({
      ok: true,
      action: 'join',
      role: 'teacher',
    });
    expect(checkJoin(joinFacts({ matched: 'teacher', isTeacherVerified: false }))).toEqual({
      ok: false,
      code: 'GRP-501',
    });
  });

  it('GRP-F-002 only active student and rep memberships of live groups count towards 3 (D7)', () => {
    expect(countsTowardGroupLimit({ role: 'student', status: 'active' }, false)).toBe(true);
    expect(countsTowardGroupLimit({ role: 'class_rep', status: 'active' }, false)).toBe(true);
    expect(countsTowardGroupLimit({ role: 'teacher', status: 'active' }, false)).toBe(false);
    expect(countsTowardGroupLimit({ role: 'student', status: 'left' }, false)).toBe(false);
    expect(countsTowardGroupLimit({ role: 'student', status: 'removed' }, false)).toBe(false);
    expect(countsTowardGroupLimit({ role: 'student', status: 'active' }, true)).toBe(false);
  });
});

describe('promoting members', () => {
  it('GRP-F-003 a class rep promotes an active student', () => {
    expect(checkPromote(rep, target({}), open)).toEqual({ ok: true });
  });

  it('section 7 an admin can promote in any group', () => {
    expect(checkPromote(admin, target({}), open)).toEqual({ ok: true });
  });

  it('GRP-503 students, teachers and outsiders cannot promote', () => {
    for (const actor of [student, teacher, outsider]) {
      expect(checkPromote(actor, target({}), open)).toEqual({ ok: false, code: 'GRP-503' });
    }
  });

  it('GRP-504 a group has at most 3 class reps', () => {
    expect(MAX_CLASS_REPS).toBe(3);
    expect(checkPromote(rep, target({}), { archived: false, repCount: 2 })).toEqual({ ok: true });
    expect(checkPromote(rep, target({}), { archived: false, repCount: 3 })).toEqual({
      ok: false,
      code: 'GRP-504',
    });
  });

  it('GRP-508 only an active student can be promoted', () => {
    for (const t of [
      target({ role: 'teacher' }),
      target({ role: 'class_rep' }),
      target({ status: 'left' }),
    ]) {
      expect(checkPromote(rep, t, open)).toEqual({ ok: false, code: 'GRP-508' });
    }
  });

  it('GRP-505 nothing changes in an archived group', () => {
    expect(checkPromote(rep, target({}), { archived: true, repCount: 1 })).toEqual({
      ok: false,
      code: 'GRP-505',
    });
  });
});

describe('removing members', () => {
  it('GRP-F-003 a class rep removes a student or a teacher', () => {
    expect(checkRemove(rep, target({}), open)).toEqual({ ok: true });
    expect(checkRemove(rep, target({ role: 'teacher' }), open)).toEqual({ ok: true });
  });

  it('GRP-503 a class rep cannot remove another rep; an admin can (D5)', () => {
    expect(checkRemove(rep, target({ role: 'class_rep' }), open)).toEqual({
      ok: false,
      code: 'GRP-503',
    });
    expect(checkRemove(admin, target({ role: 'class_rep' }), open)).toEqual({ ok: true });
  });

  it('GRP-503 students, teachers and outsiders cannot remove anyone', () => {
    for (const actor of [student, teacher, outsider]) {
      expect(checkRemove(actor, target({}), open)).toEqual({ ok: false, code: 'GRP-503' });
    }
  });

  it('GRP-508 removing yourself or someone no longer active is refused', () => {
    expect(checkRemove(rep, target({ isSelf: true }), open)).toEqual({
      ok: false,
      code: 'GRP-508',
    });
    expect(checkRemove(rep, target({ status: 'removed' }), open)).toEqual({
      ok: false,
      code: 'GRP-508',
    });
  });

  it('GRP-505 nobody is removed from an archived group', () => {
    expect(checkRemove(rep, target({}), { archived: true })).toEqual({
      ok: false,
      code: 'GRP-505',
    });
  });
});

describe('leaving and group capabilities', () => {
  it('GRP-F-003 the last rep leaving a group with other members gets a warning, not a block (D5)', () => {
    expect(isLastRepLeaving({ role: 'class_rep' }, { repCount: 1, activeMembers: 40 })).toBe(true);
    expect(isLastRepLeaving({ role: 'class_rep' }, { repCount: 1, activeMembers: 1 })).toBe(false);
    expect(isLastRepLeaving({ role: 'class_rep' }, { repCount: 2, activeMembers: 40 })).toBe(false);
    expect(isLastRepLeaving({ role: 'student' }, { repCount: 1, activeMembers: 40 })).toBe(false);
  });

  it('GRP-F-010 only class reps edit the group timetable and post changes', () => {
    expect(canEditGroupTimetable('class_rep')).toBe(true);
    for (const role of ['student', 'teacher', null] as const)
      expect(canEditGroupTimetable(role)).toBe(false);
  });

  it('GRP-F-030 class reps and teachers post announcements', () => {
    expect(canPostAnnouncement('class_rep')).toBe(true);
    expect(canPostAnnouncement('teacher')).toBe(true);
    expect(canPostAnnouncement('student')).toBe(false);
    expect(canPostAnnouncement(null)).toBe(false);
  });

  it('GRP-F-040 only teachers see the teacher view', () => {
    expect(canSeeTeacherView('teacher')).toBe(true);
    for (const role of ['student', 'class_rep', null] as const)
      expect(canSeeTeacherView(role)).toBe(false);
  });
});
