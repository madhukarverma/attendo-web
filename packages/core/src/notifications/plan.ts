// The minute job's rules (NTF-F-003, NTF-F-004, NTF-F-005): which notifications are due in the
// window [now - 2 min, now], for whom, with what text, URL and dedupe key. Pure: the job loads
// every candidate in batched queries and passes them in as arrays (PERF-N-012).
import { message, relativeDay, type MessageRef } from './messages';
import {
  isKindEnabled,
  readNotificationPrefs,
  type NotificationKind,
  type NotificationPrefs,
} from './prefs';
import { deliveryTime, quietPeriodEndingBetween } from './quiet-hours';
import {
  addDays,
  daysBetween,
  fromLocal,
  isValidTimeZone,
  normalizeTime,
  toLocal,
  type LocalDate,
  type LocalTime,
} from './time';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const DEFAULT_WINDOW_MINUTES = 2;

export type NotificationRefType =
  | 'reminder'
  | 'timetable_slot'
  | 'group_timetable_slot'
  | 'group_change'
  | 'class_group'
  | 'announcement'
  | 'friend_request';

export type ChangeKind = 'cancelled' | 'room_change' | 'time_change' | 'extra_class';

export interface UserContext {
  userId: string;
  /** The user's institution time zone (spec 0.6). */
  timeZone: string;
  /** `user_preferences.notification_prefs` as stored (null means the 6.6 defaults). */
  prefs: unknown;
  /** Groups whose timetable the user follows (GRP-F-020): changes are sent for these. */
  followedGroupIds: readonly string[];
  /** Groups the user is an active member of: announcements and group moves. */
  memberGroupIds: readonly string[];
}

export interface ReminderCandidate {
  id: string;
  userId: string;
  title: string;
  dueOn: LocalDate;
  remindAt: LocalTime | null;
  doneAt: Date | null;
  deletedAt: Date | null;
}

/** One class in a user's effective timetable (5.4) on a class day (5.5), built by the job. */
export interface ClassOccurrence {
  userId: string;
  refType: 'timetable_slot' | 'group_timetable_slot' | 'group_change';
  refId: string;
  /** The subject's short name (5.2), for example "DSA". */
  subject: string;
  date: LocalDate;
  startsAt: LocalTime;
  room: string | null;
}

export interface GroupChangeEvent {
  id: string;
  groupId: string;
  kind: ChangeKind;
  subject: string;
  date: LocalDate;
  newStartsAt: LocalTime | null;
  newRoom: string | null;
  note: string | null;
  createdBy: string;
  createdAt: Date;
  revokedAt: Date | null;
}

/** A group carried into the next semester (GRP-F-051). `groupId` is the new group. */
export interface GroupMoveEvent {
  groupId: string;
  /** The new term's name as shown to students, for example "Semester II". */
  semester: string;
  actorId: string;
  createdAt: Date;
}

export interface AnnouncementEvent {
  id: string;
  groupId: string;
  groupName: string;
  authorId: string;
  title: string;
  createdAt: Date;
  hiddenAt: Date | null;
}

export interface FriendRequestEvent {
  id: string;
  fromUserId: string;
  toUserId: string;
  fromName: string;
  createdAt: Date;
  /** False once the request was accepted, declined or withdrawn. */
  pending: boolean;
}

export interface PlanInput {
  now: Date;
  windowMinutes?: number;
  users: readonly UserContext[];
  reminders?: readonly ReminderCandidate[];
  classes?: readonly ClassOccurrence[];
  groupChanges?: readonly GroupChangeEvent[];
  groupMoves?: readonly GroupMoveEvent[];
  announcements?: readonly AnnouncementEvent[];
  friendRequests?: readonly FriendRequestEvent[];
}

export type NotificationAction = 'mark-done';

export interface NotificationDraft {
  userId: string;
  kind: NotificationKind;
  refType: NotificationRefType;
  refId: string;
  /** When it's delivered: the `fire_at` stored and part of the dedupe key. */
  fireAt: Date;
  /** After this the push service may drop it (Web Push TTL, plan clarification k). */
  expiresAt: Date;
  urgency: 'high' | 'normal';
  /** A same-origin path (plan clarification h). */
  url: string;
  title: MessageRef;
  body: MessageRef | null;
  actions: readonly NotificationAction[];
  /** Mirrors the table's unique key (user_id, kind, ref_id, fire_at). */
  dedupeKey: string;
}

export interface PlanResult {
  /** Sorted by fireAt, then user, then dedupe key. */
  drafts: NotificationDraft[];
  /** Users skipped because their time zone isn't valid. */
  skippedUserIds: string[];
  /** Users whose stored prefs failed validation: everything is off for them (clarification f). */
  invalidPrefsUserIds: string[];
  /** Candidates skipped because a date or time was malformed. The rest of the tick goes on. */
  invalidItemCount: number;
}

interface PreparedUser {
  userId: string;
  timeZone: string;
  prefs: NotificationPrefs;
}

type DraftFields = Omit<NotificationDraft, 'dedupeKey' | 'userId' | 'kind'>;

export function dedupeKey(
  userId: string,
  kind: NotificationKind,
  refId: string,
  fireAt: Date,
): string {
  return `${userId}|${kind}|${refId}|${fireAt.toISOString()}`;
}

function groupUrl(groupId: string): string {
  return `/app/groups/${encodeURIComponent(groupId)}`;
}

function windowMs(windowMinutes: number | undefined): number {
  const minutes = windowMinutes ?? DEFAULT_WINDOW_MINUTES;
  if (!Number.isFinite(minutes) || minutes < 1) {
    throw new RangeError(`windowMinutes must be at least 1, got ${String(minutes)}`);
  }
  return minutes * MINUTE_MS;
}

function addToIndex(index: Map<string, PreparedUser[]>, key: string, user: PreparedUser): void {
  const list = index.get(key);
  if (list === undefined) index.set(key, [user]);
  else list.push(user);
}

/** Computes every notification due in the window (NTF-F-004). */
export function planNotifications(input: PlanInput): PlanResult {
  const { now } = input;
  const windowStart = now.getTime() - windowMs(input.windowMinutes);
  const inWindow = (at: Date): boolean =>
    at.getTime() >= windowStart && at.getTime() <= now.getTime();

  // Holding only delays, so anything due after `now` can't be in the window: skip it early. Most
  // candidates are later today or tomorrow, and this keeps the tick cheap (plan risks).
  // Thousands of classes share a few dozen (date, time, zone) triples: convert each once per tick.
  const instants = new Map<string, Date>();
  const instantOf = (date: LocalDate, time: LocalTime, timeZone: string): Date => {
    const key = `${timeZone}|${date}|${time}`;
    let instant = instants.get(key);
    if (instant === undefined) {
      instant = fromLocal(date, time, timeZone);
      instants.set(key, instant);
    }
    return instant;
  };
  const deliver = (kind: NotificationKind, dueAt: Date, user: PreparedUser): Date | null =>
    dueAt.getTime() > now.getTime() ? null : deliveryTime(kind, dueAt, user.prefs, user.timeZone);

  const users = new Map<string, PreparedUser>();
  const followers = new Map<string, PreparedUser[]>();
  const members = new Map<string, PreparedUser[]>();
  const skippedUserIds: string[] = [];
  const invalidPrefsUserIds: string[] = [];

  for (const context of input.users) {
    if (users.has(context.userId)) continue;
    if (!isValidTimeZone(context.timeZone)) {
      skippedUserIds.push(context.userId);
      continue;
    }
    const { prefs, valid } = readNotificationPrefs(context.prefs);
    if (!valid) invalidPrefsUserIds.push(context.userId);
    const user: PreparedUser = { userId: context.userId, timeZone: context.timeZone, prefs };
    users.set(user.userId, user);
    for (const groupId of new Set(context.followedGroupIds)) addToIndex(followers, groupId, user);
    for (const groupId of new Set(context.memberGroupIds)) addToIndex(members, groupId, user);
  }

  let invalidItemCount = 0;
  // One malformed row must not stop everyone else's notifications.
  const each = <T>(items: readonly T[] | undefined, plan: (item: T) => void): void => {
    for (const item of items ?? []) {
      try {
        plan(item);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        invalidItemCount += 1;
      }
    }
  };

  const drafts = new Map<string, NotificationDraft>();
  const add = (user: PreparedUser, kind: NotificationKind, fields: DraftFields): void => {
    // Rule 0.4.9: never a kind the user hasn't opted in to.
    if (!isKindEnabled(user.prefs, kind)) return;
    const key = dedupeKey(user.userId, kind, fields.refId, fields.fireAt);
    if (!drafts.has(key)) drafts.set(key, { ...fields, userId: user.userId, kind, dedupeKey: key });
  };

  // Reminders: never held (6.6), sent when remind_at is reached on the due date.
  each(input.reminders, (reminder) => {
    const user = users.get(reminder.userId);
    if (user === undefined || reminder.remindAt === null) return;
    if (reminder.doneAt !== null || reminder.deletedAt !== null) return;
    const fireAt = instantOf(reminder.dueOn, reminder.remindAt, user.timeZone);
    if (!inWindow(fireAt)) return;
    const today = toLocal(now, user.timeZone).date;
    add(user, 'reminder', {
      refType: 'reminder',
      refId: reminder.id,
      fireAt,
      expiresAt: new Date(fireAt.getTime() + HOUR_MS),
      urgency: 'high',
      url: '/app/tasks?tab=reminders',
      title: message('notifications.push.reminder.title', { title: reminder.title }),
      body:
        reminder.dueOn === today
          ? message('notifications.push.reminder.dueToday')
          : message('notifications.push.reminder.dueOn', { date: reminder.dueOn }),
      actions: ['mark-done'],
    });
  });

  // Class starts: minutes_before ahead; a held one is dropped once the class has started.
  each(input.classes, (occurrence) => {
    const user = users.get(occurrence.userId);
    if (user === undefined || !user.prefs.class_start.enabled) return;
    const startsAt = instantOf(occurrence.date, occurrence.startsAt, user.timeZone);
    const dueAt = new Date(startsAt.getTime() - user.prefs.class_start.minutes_before * MINUTE_MS);
    const fireAt = deliver('class_start', dueAt, user);
    if (fireAt === null || !inWindow(fireAt) || startsAt.getTime() <= fireAt.getTime()) return;
    const minutes = Math.round((startsAt.getTime() - fireAt.getTime()) / MINUTE_MS);
    add(user, 'class_start', {
      refType: occurrence.refType,
      refId: occurrence.refId,
      fireAt,
      expiresAt: startsAt,
      urgency: 'high',
      url: '/app/classes',
      title: message('notifications.push.classStart.title', {
        subject: occurrence.subject,
        minutes,
      }),
      body:
        occurrence.room === null || occurrence.room.trim() === ''
          ? null
          : message('notifications.push.classStart.room', { room: occurrence.room }),
      actions: [],
    });
  });

  // Group changes: to followers except the author; a revoke only after a delivered posting.
  each(input.groupChanges, (change) => {
    for (const user of followers.get(change.groupId) ?? []) {
      if (user.userId === change.createdBy) continue;
      planChange(user, change, now, inWindow, add);
    }
  });

  each(input.groupMoves, (move) => {
    for (const user of members.get(move.groupId) ?? []) {
      if (user.userId === move.actorId) continue;
      const fireAt = deliver('group_change', move.createdAt, user);
      if (fireAt === null || !inWindow(fireAt)) continue;
      add(user, 'group_change', {
        refType: 'class_group',
        refId: move.groupId,
        fireAt,
        expiresAt: new Date(fireAt.getTime() + DAY_MS),
        urgency: 'normal',
        url: groupUrl(move.groupId),
        title: message('notifications.push.groupMoved.title', { semester: move.semester }),
        body: null,
        actions: [],
      });
    }
  });

  each(input.announcements, (announcement) => {
    for (const user of members.get(announcement.groupId) ?? []) {
      if (user.userId === announcement.authorId) continue;
      const fireAt = deliver('announcement', announcement.createdAt, user);
      if (fireAt === null || !inWindow(fireAt)) continue;
      if (announcement.hiddenAt !== null && announcement.hiddenAt.getTime() <= fireAt.getTime())
        continue;
      add(user, 'announcement', {
        refType: 'announcement',
        refId: announcement.id,
        fireAt,
        expiresAt: new Date(fireAt.getTime() + DAY_MS),
        urgency: 'normal',
        url: groupUrl(announcement.groupId),
        title: message('notifications.push.announcement.title', {
          group: announcement.groupName,
          title: announcement.title,
        }),
        body: null,
        actions: [],
      });
    }
  });

  each(input.friendRequests, (request) => {
    const user = users.get(request.toUserId);
    if (user === undefined || !request.pending || request.fromUserId === request.toUserId) return;
    const fireAt = deliver('friend_request', request.createdAt, user);
    if (fireAt === null || !inWindow(fireAt)) return;
    add(user, 'friend_request', {
      refType: 'friend_request',
      refId: request.id,
      fireAt,
      expiresAt: new Date(fireAt.getTime() + 7 * DAY_MS),
      urgency: 'normal',
      url: '/app/friends',
      title: message('notifications.push.friendRequest.title', { name: request.fromName }),
      body: null,
      actions: [],
    });
  });

  return {
    drafts: [...drafts.values()].sort(
      (a, b) =>
        a.fireAt.getTime() - b.fireAt.getTime() ||
        compareText(a.userId, b.userId) ||
        compareText(a.dedupeKey, b.dedupeKey),
    ),
    skippedUserIds,
    invalidPrefsUserIds,
    invalidItemCount,
  };
}

function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function changeTitle(
  change: GroupChangeEvent,
  revoked: boolean,
  deliveredOn: LocalDate,
): MessageRef {
  const days = daysBetween(deliveredOn, change.date);
  const base = { subject: change.subject, day: relativeDay(days), date: change.date };
  if (revoked) {
    if (change.kind === 'cancelled')
      return message('notifications.push.groupChange.revokedCancelled', base);
    if (change.kind === 'extra_class')
      return message('notifications.push.groupChange.revokedExtraClass', base);
    return message('notifications.push.groupChange.revokedOther', base);
  }
  switch (change.kind) {
    case 'cancelled':
      return message('notifications.push.groupChange.cancelled', base);
    case 'room_change':
      return change.newRoom === null
        ? message('notifications.push.groupChange.changed', base)
        : message('notifications.push.groupChange.roomChange', { ...base, room: change.newRoom });
    case 'time_change':
    case 'extra_class':
      if (change.newStartsAt === null)
        return message('notifications.push.groupChange.changed', base);
      return message(
        change.kind === 'time_change'
          ? 'notifications.push.groupChange.timeChange'
          : 'notifications.push.groupChange.extraClass',
        { ...base, time: normalizeTime(change.newStartsAt) },
      );
  }
}

function planChange(
  user: PreparedUser,
  change: GroupChangeEvent,
  now: Date,
  inWindow: (at: Date) => boolean,
  add: (user: PreparedUser, kind: NotificationKind, fields: DraftFields) => void,
): void {
  if (change.createdAt.getTime() > now.getTime()) return;
  const postedAt = deliveryTime('group_change', change.createdAt, user.prefs, user.timeZone);
  const expiresAt = fromLocal(addDays(change.date, 1), '00:00', user.timeZone);
  const body =
    change.note === null || change.note.trim() === ''
      ? null
      : message('notifications.push.groupChange.note', { note: change.note });
  const common = {
    refType: 'group_change' as const,
    refId: change.id,
    expiresAt,
    urgency: 'normal' as const,
    url: groupUrl(change.groupId),
    body,
    actions: [],
  };
  const notPassed = (at: Date): boolean => change.date >= toLocal(at, user.timeZone).date;

  const revokedBeforePosting =
    change.revokedAt !== null && change.revokedAt.getTime() <= postedAt.getTime();
  if (inWindow(postedAt) && !revokedBeforePosting && notPassed(postedAt)) {
    add(user, 'group_change', {
      ...common,
      fireAt: postedAt,
      title: changeTitle(change, false, toLocal(postedAt, user.timeZone).date),
    });
  }

  // Plan clarification c: a revoke is news only to members whose posting was delivered.
  if (change.revokedAt === null || revokedBeforePosting) return;
  if (change.revokedAt.getTime() > now.getTime()) return;
  const revokedAt = deliveryTime('group_change', change.revokedAt, user.prefs, user.timeZone);
  if (inWindow(revokedAt) && notPassed(revokedAt)) {
    add(user, 'group_change', {
      ...common,
      fireAt: revokedAt,
      title: changeTitle(change, true, toLocal(revokedAt, user.timeZone).date),
    });
  }
}

/**
 * How far back the job must load group events, announcements and friend requests: the window,
 * or the start of any quiet period that ends inside it, so held items are found (NTF-F-005).
 */
export function eventLookbackStart(input: {
  now: Date;
  windowMinutes?: number;
  users: readonly Pick<UserContext, 'timeZone' | 'prefs'>[];
}): Date {
  const from = new Date(input.now.getTime() - windowMs(input.windowMinutes));
  let earliest = from.getTime();
  for (const user of input.users) {
    if (!isValidTimeZone(user.timeZone)) continue;
    const { prefs } = readNotificationPrefs(user.prefs);
    const period = quietPeriodEndingBetween(from, input.now, prefs.quiet_hours, user.timeZone);
    if (period !== null) earliest = Math.min(earliest, period.start.getTime());
  }
  return new Date(earliest);
}
