/**
 * Membership rules for class groups (GRP-F-002, GRP-F-003, section 7). The UI uses them to show
 * or hide actions; the RPCs repeat every check in SQL (SEC-S-004).
 */
export const GROUP_ROLES = ['student', 'class_rep', 'teacher'] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export const MEMBER_STATUSES = ['active', 'left', 'removed'] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

/** A student can be in at most 3 active groups (GRP-F-002). */
export const MAX_ACTIVE_GROUPS = 3;
/** A group can have at most 3 class reps (GRP-F-003). */
export const MAX_CLASS_REPS = 3;

export type GroupErrorCode = 'GRP-501' | 'GRP-502' | 'GRP-503' | 'GRP-504' | 'GRP-505' | 'GRP-508';
type Check = { ok: true } | { ok: false; code: GroupErrorCode };

const OK: Check = { ok: true };
const fail = (code: GroupErrorCode): Check => ({ ok: false, code });

/**
 * Only student and class rep memberships of groups that aren't archived count towards the limit
 * of 3. Teachers teach several classes, so their memberships don't count (decision D7).
 */
export function countsTowardGroupLimit(
  membership: { role: GroupRole; status: MemberStatus },
  groupArchived: boolean,
): boolean {
  return membership.status === 'active' && membership.role !== 'teacher' && !groupArchived;
}

export interface JoinFacts {
  /** Which code of a group matched; null when none did. */
  matched: 'join' | 'teacher' | null;
  groupArchived: boolean;
  isTeacherVerified: boolean;
  /** The caller's existing row in that group, if any. */
  existingStatus: MemberStatus | null;
  /** The caller's memberships that count towards the limit (countsTowardGroupLimit). */
  countedGroups: number;
}

export type JoinOutcome =
  | { ok: true; action: 'already_member' }
  | { ok: true; action: 'join'; role: 'student' | 'teacher' }
  | { ok: false; code: GroupErrorCode };

/**
 * GRP-F-002 join rules:
 * - an unknown code, a teacher code used by someone who isn't a verified teacher (section 7), and
 *   a member the reps removed (D6) all get GRP-501, so a code can't be probed for what it is;
 * - an archived group gets GRP-505;
 * - an active member just opens the group;
 * - a student already in 3 counted groups gets GRP-502.
 */
export function checkJoin(facts: JoinFacts): JoinOutcome {
  if (
    facts.matched === null ||
    (facts.matched === 'teacher' && !facts.isTeacherVerified) ||
    facts.existingStatus === 'removed'
  ) {
    return { ok: false, code: 'GRP-501' };
  }
  if (facts.groupArchived) return { ok: false, code: 'GRP-505' };
  if (facts.existingStatus === 'active') return { ok: true, action: 'already_member' };
  if (facts.matched === 'join' && facts.countedGroups >= MAX_ACTIVE_GROUPS) {
    return { ok: false, code: 'GRP-502' };
  }
  return { ok: true, action: 'join', role: facts.matched === 'join' ? 'student' : 'teacher' };
}

export interface Actor {
  /** The actor's active role in this group, or null when not an active member. */
  role: GroupRole | null;
  /** Platform admin or super admin: may promote or remove members of any group (section 7). */
  isAdmin: boolean;
}

export interface Target {
  role: GroupRole;
  status: MemberStatus;
  isSelf: boolean;
}

function isRepOrAdmin(actor: Actor): boolean {
  return actor.isAdmin || actor.role === 'class_rep';
}

/** GRP-F-003: a class rep promotes an active student to class rep, up to 3 reps. */
export function checkPromote(
  actor: Actor,
  target: Target,
  group: { archived: boolean; repCount: number },
): Check {
  if (group.archived) return fail('GRP-505');
  if (!isRepOrAdmin(actor)) return fail('GRP-503');
  if (target.status !== 'active' || target.role !== 'student') return fail('GRP-508');
  if (group.repCount >= MAX_CLASS_REPS) return fail('GRP-504');
  return OK;
}

/**
 * GRP-F-003: a class rep removes a student or a teacher. Reps can't remove other reps; only an
 * admin can (decision D5). Leaving yourself is a separate action.
 */
export function checkRemove(actor: Actor, target: Target, group: { archived: boolean }): Check {
  if (group.archived) return fail('GRP-505');
  if (!isRepOrAdmin(actor)) return fail('GRP-503');
  if (target.isSelf || target.status !== 'active') return fail('GRP-508');
  if (target.role === 'class_rep' && !actor.isAdmin) return fail('GRP-503');
  return OK;
}

/**
 * Anyone can leave (GRP-F-003), even an archived group. When the last class rep leaves a group
 * that still has other members, the app asks them to promote someone first (D5); it doesn't
 * block them.
 */
export function isLastRepLeaving(
  leaver: { role: GroupRole },
  group: { repCount: number; activeMembers: number },
): boolean {
  return leaver.role === 'class_rep' && group.repCount === 1 && group.activeMembers > 1;
}

/** Class reps edit the timetable and post changes (section 7). */
export function canEditGroupTimetable(role: GroupRole | null): boolean {
  return role === 'class_rep';
}

/** Class reps and teachers post announcements (GRP-F-030). */
export function canPostAnnouncement(role: GroupRole | null): boolean {
  return role === 'class_rep' || role === 'teacher';
}

/** Teachers see the aggregate view of their group (GRP-F-040). */
export function canSeeTeacherView(role: GroupRole | null): boolean {
  return role === 'teacher';
}
