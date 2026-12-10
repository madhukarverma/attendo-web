import { describe, expect, test } from 'vitest';
import {
  eventLookbackStart,
  planNotifications,
  type AnnouncementEvent,
  type ClassOccurrence,
  type FriendRequestEvent,
  type GroupChangeEvent,
  type PlanInput,
  type ReminderCandidate,
  type UserContext,
} from './plan';

const TZ = 'Asia/Kolkata';
/** Local Asia/Kolkata time, `yyyy-MM-ddTHH:mm[:ss]`. */
const at = (local: string): Date => new Date(`${local}+05:30`);
/** The fixed test clock from spec 14.3: Tue 15 Sep 2026, 09:00 IST. */
const TEST_NOW = at('2026-09-15T09:00:00');

const CLASS_ALERTS = { class_start: { enabled: true, minutes_before: 10 } };

function user(overrides: Partial<UserContext> = {}): UserContext {
  return {
    userId: 'student',
    timeZone: TZ,
    prefs: CLASS_ALERTS,
    followedGroupIds: ['g1'],
    memberGroupIds: ['g1'],
    ...overrides,
  };
}

function dsa(overrides: Partial<ClassOccurrence> = {}): ClassOccurrence {
  return {
    userId: 'student',
    refType: 'group_timetable_slot',
    refId: 'slot-dsa',
    subject: 'DSA',
    date: '2026-09-15',
    startsAt: '09:10',
    room: 'B201',
    ...overrides,
  };
}

function plan(input: Partial<PlanInput> & { now: Date }) {
  return planNotifications({ users: [user()], ...input });
}

describe('class_start (NTF-F-003, exit gate: timing with a mocked clock)', () => {
  test('NTF-F-003 class_start fires exactly minutes_before ahead at the mocked time', () => {
    const { drafts } = plan({ now: TEST_NOW, classes: [dsa()] });
    expect(drafts).toEqual([
      {
        userId: 'student',
        kind: 'class_start',
        refType: 'group_timetable_slot',
        refId: 'slot-dsa',
        fireAt: at('2026-09-15T09:00:00'),
        expiresAt: at('2026-09-15T09:10:00'),
        urgency: 'high',
        url: '/app/classes',
        title: {
          key: 'notifications.push.classStart.title',
          values: { subject: 'DSA', minutes: 10 },
        },
        body: { key: 'notifications.push.classStart.room', values: { room: 'B201' } },
        actions: [],
        dedupeKey: `student|class_start|slot-dsa|${at('2026-09-15T09:00:00').toISOString()}`,
      },
    ]);
  });

  test('NTF-F-004 class_start is due only inside the 2-minute window', () => {
    const classes = [dsa()];
    expect(plan({ now: at('2026-09-15T08:59:59'), classes }).drafts).toHaveLength(0);
    expect(plan({ now: at('2026-09-15T09:01:00'), classes }).drafts).toHaveLength(1);
    expect(plan({ now: at('2026-09-15T09:02:00'), classes }).drafts).toHaveLength(1);
    expect(plan({ now: at('2026-09-15T09:02:01'), classes }).drafts).toHaveLength(0);
  });

  test('NTF-F-004 two ticks of the same class give the same dedupe key', () => {
    const first = plan({ now: at('2026-09-15T09:00:00'), classes: [dsa()] }).drafts[0];
    const second = plan({ now: at('2026-09-15T09:01:00'), classes: [dsa()] }).drafts[0];
    expect(second?.dedupeKey).toBe(first?.dedupeKey);
  });

  test('NTF-F-003 class_start honours 5 and 15 minutes before', () => {
    for (const minutes of [5, 15]) {
      const users = [user({ prefs: { class_start: { enabled: true, minutes_before: minutes } } })];
      const fireAt = new Date(at('2026-09-15T09:10:00').getTime() - minutes * 60_000);
      const { drafts } = planNotifications({ now: fireAt, users, classes: [dsa()] });
      expect(drafts.map((draft) => draft.fireAt)).toEqual([fireAt]);
      expect(drafts[0]?.title.values).toEqual({ subject: 'DSA', minutes });
    }
  });

  test('NTF-F-003 a class on another day does not fire', () => {
    expect(plan({ now: TEST_NOW, classes: [dsa({ date: '2026-09-16' })] }).drafts).toEqual([]);
  });

  test('0.4.9 class_start is off by default and sends nothing until enabled', () => {
    const users = [user({ prefs: null })];
    expect(planNotifications({ now: TEST_NOW, users, classes: [dsa()] }).drafts).toEqual([]);
  });

  test('NTF-F-003 a class without a room has no body', () => {
    for (const room of [null, ' ']) {
      expect(plan({ now: TEST_NOW, classes: [dsa({ room })] }).drafts[0]?.body).toBeNull();
    }
  });

  test('NTF-F-004 the same class twice in the input gives one notification', () => {
    expect(plan({ now: TEST_NOW, classes: [dsa(), dsa()] }).drafts).toHaveLength(1);
  });
});

describe('quiet hours in the planner (NTF-F-005)', () => {
  test('NTF-F-005 a class at 07:05 is held to 07:00 and says 5 minutes', () => {
    const classes = [dsa({ startsAt: '07:05' })];
    expect(plan({ now: at('2026-09-15T06:55:00'), classes }).drafts).toEqual([]);
    const { drafts } = plan({ now: at('2026-09-15T07:00:00'), classes });
    expect(drafts.map((draft) => draft.fireAt)).toEqual([at('2026-09-15T07:00:00')]);
    expect(drafts[0]?.title.values).toEqual({ subject: 'DSA', minutes: 5 });
  });

  test('NTF-F-005 a held class that has started by the end of quiet hours is dropped', () => {
    for (const startsAt of ['06:30', '07:00']) {
      const classes = [dsa({ startsAt })];
      for (const now of ['06:20', '06:50', '07:00', '07:01']) {
        expect(plan({ now: at(`2026-09-15T${now}:00`), classes }).drafts).toEqual([]);
      }
    }
  });

  test('NTF-F-005 a held class one minute away says "1 minute"', () => {
    const users = [user({ prefs: { class_start: { enabled: true, minutes_before: 5 } } })];
    const { drafts } = planNotifications({
      now: at('2026-09-15T07:00:00'),
      users,
      classes: [dsa({ startsAt: '07:01' })],
    });
    expect(drafts[0]?.title.values).toEqual({ subject: 'DSA', minutes: 1 });
  });

  test('NTF-F-005 with quiet hours off an early class fires on time', () => {
    const users = [
      user({
        prefs: { ...CLASS_ALERTS, quiet_hours: { enabled: false, from: '22:00', to: '07:00' } },
      }),
    ];
    const classes = [dsa({ startsAt: '06:30' })];
    const { drafts } = planNotifications({ now: at('2026-09-15T06:20:00'), users, classes });
    expect(drafts.map((draft) => draft.fireAt)).toEqual([at('2026-09-15T06:20:00')]);
  });
});

function reminder(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    id: 'rem-1',
    userId: 'student',
    title: 'Submit the DBMS assignment',
    dueOn: '2026-09-15',
    remindAt: '23:00',
    doneAt: null,
    deletedAt: null,
    ...overrides,
  };
}

describe('reminders (NTF-F-003)', () => {
  test('NTF-F-003 a reminder fires at remind_at, inside quiet hours, with "Mark done"', () => {
    const { drafts } = plan({ now: at('2026-09-15T23:00:00'), reminders: [reminder()] });
    expect(drafts).toEqual([
      expect.objectContaining({
        kind: 'reminder',
        refType: 'reminder',
        refId: 'rem-1',
        fireAt: at('2026-09-15T23:00:00'),
        expiresAt: at('2026-09-16T00:00:00'),
        urgency: 'high',
        url: '/app/tasks?tab=reminders',
        title: {
          key: 'notifications.push.reminder.title',
          values: { title: 'Submit the DBMS assignment' },
        },
        body: { key: 'notifications.push.reminder.dueToday', values: {} },
        actions: ['mark-done'],
      }),
    ]);
  });

  test('NTF-F-003 a reminder sent after midnight says "Due {date}"', () => {
    const { drafts } = plan({
      now: at('2026-09-16T00:00:30'),
      reminders: [reminder({ remindAt: '23:59' })],
    });
    expect(drafts[0]?.body).toEqual({
      key: 'notifications.push.reminder.dueOn',
      values: { date: '2026-09-15' },
    });
  });

  test('NTF-F-003 no notification without a time, once done, or once deleted', () => {
    const now = at('2026-09-15T23:00:00');
    const reminders = [
      reminder({ id: 'earlier', remindAt: '08:00' }),
      reminder({ id: 'a', remindAt: null }),
      reminder({ id: 'b', doneAt: at('2026-09-15T20:00:00') }),
      reminder({ id: 'c', deletedAt: at('2026-09-15T20:00:00') }),
      reminder({ id: 'd', userId: 'someone-else' }),
    ];
    expect(plan({ now, reminders }).drafts).toEqual([]);
  });

  test('0.4.9 reminders turned off send nothing', () => {
    const users = [user({ prefs: { reminders: false } })];
    const now = at('2026-09-15T23:00:00');
    expect(planNotifications({ now, users, reminders: [reminder()] }).drafts).toEqual([]);
  });
});

function change(overrides: Partial<GroupChangeEvent> = {}): GroupChangeEvent {
  return {
    id: 'chg-1',
    groupId: 'g1',
    kind: 'cancelled',
    subject: 'DSA',
    date: '2026-09-17',
    newStartsAt: null,
    newRoom: null,
    note: null,
    createdBy: 'rep',
    createdAt: at('2026-09-15T10:00:00'),
    revokedAt: null,
    ...overrides,
  };
}

const NOON = at('2026-09-15T10:00:00');

describe('group changes (NTF-F-003, GRP-F-011)', () => {
  test('NTF-F-003 a cancellation reaches followers, with the note as the body', () => {
    const { drafts } = plan({ now: NOON, groupChanges: [change({ note: 'Lab instead' })] });
    expect(drafts).toEqual([
      expect.objectContaining({
        userId: 'student',
        kind: 'group_change',
        refType: 'group_change',
        refId: 'chg-1',
        fireAt: NOON,
        expiresAt: at('2026-09-18T00:00:00'),
        urgency: 'normal',
        url: '/app/groups/g1',
        title: {
          key: 'notifications.push.groupChange.cancelled',
          values: { subject: 'DSA', day: 'week', date: '2026-09-17' },
        },
        body: { key: 'notifications.push.groupChange.note', values: { note: 'Lab instead' } },
      }),
    ]);
  });

  test('plan D6 the author and members who do not follow the timetable are not told', () => {
    const users = [
      user({ userId: 'rep' }),
      user({ userId: 'not-following', followedGroupIds: [] }),
      user({ userId: 'other-group', followedGroupIds: ['g2'], memberGroupIds: ['g2'] }),
    ];
    expect(planNotifications({ now: NOON, users, groupChanges: [change()] }).drafts).toEqual([]);
  });

  test('plan clarification b names the day relative to delivery', () => {
    const dayOf = (date: string) =>
      plan({ now: NOON, groupChanges: [change({ date })] }).drafts[0]?.title.values['day'];
    expect(dayOf('2026-09-15')).toBe('today');
    expect(dayOf('2026-09-16')).toBe('tomorrow');
    expect(dayOf('2026-09-21')).toBe('week');
    expect(dayOf('2026-09-22')).toBe('later');
  });

  test('plan clarification b has a message for every kind of change', () => {
    const titleOf = (overrides: Partial<GroupChangeEvent>) =>
      plan({ now: NOON, groupChanges: [change(overrides)] }).drafts[0]?.title;
    const base = { subject: 'DSA', day: 'week', date: '2026-09-17' };
    expect(titleOf({ kind: 'room_change', newRoom: 'B201' })).toEqual({
      key: 'notifications.push.groupChange.roomChange',
      values: { ...base, room: 'B201' },
    });
    expect(titleOf({ kind: 'time_change', newStartsAt: '14:00' })).toEqual({
      key: 'notifications.push.groupChange.timeChange',
      values: { ...base, time: '14:00' },
    });
    expect(titleOf({ kind: 'extra_class', newStartsAt: '14:00' })).toEqual({
      key: 'notifications.push.groupChange.extraClass',
      values: { ...base, time: '14:00' },
    });
    for (const kind of ['room_change', 'time_change', 'extra_class'] as const) {
      expect(titleOf({ kind })?.key).toBe('notifications.push.groupChange.changed');
    }
  });

  test('GRP-F-011 revoking a delivered change sends an update', () => {
    const revokedAt = at('2026-09-15T11:00:00');
    const keyFor = (kind: GroupChangeEvent['kind']) =>
      plan({
        now: revokedAt,
        groupChanges: [change({ kind, revokedAt, newStartsAt: '14:00', newRoom: 'B2' })],
      }).drafts.map((draft) => [draft.fireAt, draft.title.key]);
    expect(keyFor('cancelled')).toEqual([
      [revokedAt, 'notifications.push.groupChange.revokedCancelled'],
    ]);
    expect(keyFor('extra_class')).toEqual([
      [revokedAt, 'notifications.push.groupChange.revokedExtraClass'],
    ]);
    expect(keyFor('room_change')).toEqual([
      [revokedAt, 'notifications.push.groupChange.revokedOther'],
    ]);
    expect(keyFor('time_change')).toEqual([
      [revokedAt, 'notifications.push.groupChange.revokedOther'],
    ]);
  });

  test('plan clarification c a change posted and revoked in quiet hours sends nothing', () => {
    const groupChanges = [
      change({ createdAt: at('2026-09-15T23:00:00'), revokedAt: at('2026-09-15T23:30:00') }),
    ];
    for (const now of ['2026-09-15T23:00:00', '2026-09-15T23:30:00', '2026-09-16T07:00:00']) {
      expect(plan({ now: at(now), groupChanges }).drafts).toEqual([]);
    }
  });

  test('NTF-F-005 a change held overnight is delivered at 07:00, then its revoke later', () => {
    const groupChanges = [
      change({ createdAt: at('2026-09-15T23:00:00'), revokedAt: at('2026-09-16T08:00:00') }),
    ];
    const morning = plan({ now: at('2026-09-16T07:00:00'), groupChanges }).drafts;
    expect(morning.map((draft) => [draft.fireAt, draft.title.key])).toEqual([
      [at('2026-09-16T07:00:00'), 'notifications.push.groupChange.cancelled'],
    ]);
    expect(morning[0]?.title.values['day']).toBe('tomorrow');
    const later = plan({ now: at('2026-09-16T08:00:00'), groupChanges }).drafts;
    expect(later.map((draft) => draft.title.key)).toEqual([
      'notifications.push.groupChange.revokedCancelled',
    ]);
  });

  test('NTF-F-005 a held change for a day that has passed is dropped', () => {
    const groupChanges = [change({ date: '2026-09-15', createdAt: at('2026-09-15T23:00:00') })];
    expect(plan({ now: at('2026-09-16T07:00:00'), groupChanges }).drafts).toEqual([]);
  });

  test('NTF-F-005 a held revoke for a day that has passed is dropped', () => {
    const groupChanges = [change({ date: '2026-09-15', revokedAt: at('2026-09-15T23:30:00') })];
    expect(plan({ now: at('2026-09-16T07:00:00'), groupChanges }).drafts).toEqual([]);
  });

  test('NTF-F-004 changes outside the window, in the future or for unfollowed groups are skipped', () => {
    const groupChanges = [
      change({ id: 'old', createdAt: at('2026-09-15T09:00:00') }),
      change({ id: 'future', createdAt: at('2026-09-15T10:05:00') }),
      change({ id: 'other-group', groupId: 'g9' }),
    ];
    expect(plan({ now: NOON, groupChanges }).drafts).toEqual([]);
  });

  test('0.4.9 group changes turned off send nothing', () => {
    const users = [user({ prefs: { group_changes: false } })];
    expect(planNotifications({ now: NOON, users, groupChanges: [change()] }).drafts).toEqual([]);
  });
});

describe('group moves (GRP-F-051)', () => {
  test('GRP-F-051 members of the new group are told, the class rep who moved it is not', () => {
    const users = [user(), user({ userId: 'rep' })];
    const { drafts } = planNotifications({
      now: NOON,
      users,
      groupMoves: [{ groupId: 'g1', semester: 'Semester II', actorId: 'rep', createdAt: NOON }],
    });
    expect(drafts).toEqual([
      expect.objectContaining({
        userId: 'student',
        kind: 'group_change',
        refType: 'class_group',
        refId: 'g1',
        url: '/app/groups/g1',
        title: { key: 'notifications.push.groupMoved.title', values: { semester: 'Semester II' } },
        body: null,
      }),
    ]);
  });

  test('GRP-F-051 a move in quiet hours waits for the morning', () => {
    const groupMoves = [
      {
        groupId: 'g1',
        semester: 'Semester II',
        actorId: 'rep',
        createdAt: at('2026-09-15T23:00:00'),
      },
    ];
    expect(plan({ now: at('2026-09-15T23:00:00'), groupMoves }).drafts).toEqual([]);
    expect(plan({ now: at('2026-09-16T07:00:00'), groupMoves }).drafts).toHaveLength(1);
  });
});

function announcement(overrides: Partial<AnnouncementEvent> = {}): AnnouncementEvent {
  return {
    id: 'ann-1',
    groupId: 'g1',
    groupName: 'MCA 2026-29 Sem 1',
    authorId: 'rep',
    title: 'Lab record due Friday',
    createdAt: NOON,
    hiddenAt: null,
    ...overrides,
  };
}

describe('announcements (NTF-F-003)', () => {
  test('NTF-F-003 members get "{Group}: {title}", the author does not', () => {
    const users = [user({ followedGroupIds: [] }), user({ userId: 'rep' })];
    const { drafts } = planNotifications({ now: NOON, users, announcements: [announcement()] });
    expect(drafts).toEqual([
      expect.objectContaining({
        userId: 'student',
        kind: 'announcement',
        refType: 'announcement',
        refId: 'ann-1',
        url: '/app/groups/g1',
        title: {
          key: 'notifications.push.announcement.title',
          values: { group: 'MCA 2026-29 Sem 1', title: 'Lab record due Friday' },
        },
      }),
    ]);
  });

  test('NTF-F-005 a held announcement hidden before morning is dropped', () => {
    const createdAt = at('2026-09-15T23:00:00');
    const morning = at('2026-09-16T07:00:00');
    const hidden = [announcement({ createdAt, hiddenAt: at('2026-09-16T06:00:00') })];
    expect(plan({ now: morning, announcements: hidden }).drafts).toEqual([]);
    const hiddenLater = [announcement({ createdAt, hiddenAt: at('2026-09-16T09:00:00') })];
    expect(plan({ now: morning, announcements: hiddenLater }).drafts).toHaveLength(1);
  });

  test('NTF-F-004 announcements outside the window or in other groups are skipped', () => {
    const announcements = [
      announcement({ id: 'old', createdAt: at('2026-09-15T09:00:00') }),
      announcement({ id: 'future', createdAt: at('2026-09-15T10:05:00') }),
      announcement({ id: 'other-group', groupId: 'g9' }),
    ];
    expect(plan({ now: NOON, announcements }).drafts).toEqual([]);
    const groupMoves = [
      { groupId: 'g9', semester: 'Semester II', actorId: 'rep', createdAt: NOON },
    ];
    expect(plan({ now: NOON, groupMoves }).drafts).toEqual([]);
  });

  test('0.4.9 announcements turned off send nothing', () => {
    const users = [user({ prefs: { announcements: false } })];
    expect(planNotifications({ now: NOON, users, announcements: [announcement()] }).drafts).toEqual(
      [],
    );
  });
});

function friendRequest(overrides: Partial<FriendRequestEvent> = {}): FriendRequestEvent {
  return {
    id: 'fr-1',
    fromUserId: 'friend',
    toUserId: 'student',
    fromName: 'Asha',
    createdAt: NOON,
    pending: true,
    ...overrides,
  };
}

describe('friend requests (NTF-F-003)', () => {
  test('NTF-F-003 the receiver gets "{name} sent you a friend request"', () => {
    const { drafts } = plan({ now: NOON, friendRequests: [friendRequest()] });
    expect(drafts).toEqual([
      expect.objectContaining({
        userId: 'student',
        kind: 'friend_request',
        refType: 'friend_request',
        refId: 'fr-1',
        url: '/app/friends',
        expiresAt: at('2026-09-22T10:00:00'),
        title: { key: 'notifications.push.friendRequest.title', values: { name: 'Asha' } },
      }),
    ]);
  });

  test('plan D2 a request in quiet hours waits until 07:00 and only if still pending', () => {
    const createdAt = at('2026-09-15T23:00:00');
    expect(plan({ now: createdAt, friendRequests: [friendRequest({ createdAt })] }).drafts).toEqual(
      [],
    );
    const morning = at('2026-09-16T07:00:00');
    expect(
      plan({ now: morning, friendRequests: [friendRequest({ createdAt })] }).drafts,
    ).toHaveLength(1);
    const answered = [friendRequest({ createdAt, pending: false })];
    expect(plan({ now: morning, friendRequests: answered }).drafts).toEqual([]);
  });

  test('NTF-F-003 no notification for unknown receivers, self requests or when turned off', () => {
    const requests = [
      friendRequest({ id: 'a', toUserId: 'unknown' }),
      friendRequest({ id: 'b', fromUserId: 'student' }),
    ];
    expect(plan({ now: NOON, friendRequests: requests }).drafts).toEqual([]);
    const users = [user({ prefs: { friend_requests: false } })];
    expect(
      planNotifications({ now: NOON, users, friendRequests: [friendRequest()] }).drafts,
    ).toEqual([]);
  });
});

describe('planning a whole tick (NTF-F-004, PERF-N-012)', () => {
  test('plan clarification f users with a bad time zone or invalid prefs get nothing', () => {
    const users = [
      user({ userId: 'bad-zone', timeZone: 'Nowhere/Here' }),
      user({ userId: 'bad-prefs', prefs: { reminders: 'yes' } }),
    ];
    const result = planNotifications({
      now: TEST_NOW,
      users,
      classes: [dsa({ userId: 'bad-zone' }), dsa({ userId: 'bad-prefs' })],
    });
    expect(result).toEqual({
      drafts: [],
      skippedUserIds: ['bad-zone'],
      invalidPrefsUserIds: ['bad-prefs'],
      invalidItemCount: 0,
    });
  });

  test('NTF-F-004 a malformed row is counted and skipped, the rest still go out', () => {
    const result = plan({
      now: TEST_NOW,
      classes: [dsa({ refId: 'broken', startsAt: '9:10' }), dsa()],
      reminders: [reminder({ dueOn: '15/09/2026' })],
      announcements: [announcement({ createdAt: new Date(Number.NaN) })],
    });
    expect(result.drafts.map((draft) => draft.refId)).toEqual(['slot-dsa']);
    expect(result.invalidItemCount).toBe(3);
  });

  test('NTF-F-004 a programming error is not swallowed', () => {
    const broken = {
      ...announcement(),
      createdAt: '2026-09-15T10:00:00',
    } as unknown as AnnouncementEvent;
    expect(() => plan({ now: NOON, announcements: [broken] })).toThrow(TypeError);
  });

  test('NTF-F-004 times read from Postgres with seconds work the same', () => {
    const { drafts } = plan({
      now: NOON,
      classes: [dsa({ startsAt: '10:10:00' })],
      groupChanges: [change({ kind: 'time_change', newStartsAt: '14:00:00' })],
    });
    expect(drafts.map((draft) => draft.title.values)).toEqual([
      { subject: 'DSA', minutes: 10 },
      { subject: 'DSA', day: 'week', date: '2026-09-17', time: '14:00' },
    ]);
  });

  test('NTF-F-004 a user listed twice is planned once', () => {
    const { drafts } = planNotifications({
      now: TEST_NOW,
      users: [user(), user()],
      classes: [dsa()],
    });
    expect(drafts).toHaveLength(1);
  });

  test('NTF-F-004 drafts are ordered by time, then user', () => {
    const users = [user({ userId: 'b' }), user({ userId: 'a' })];
    const classes = [
      dsa({ userId: 'b' }),
      dsa({ userId: 'a' }),
      dsa({ userId: 'a', refId: 'early', startsAt: '09:09' }),
    ];
    const { drafts } = planNotifications({ now: at('2026-09-15T09:00:30'), users, classes });
    expect(drafts.map((draft) => `${draft.userId}:${draft.refId}`)).toEqual([
      'a:early',
      'a:slot-dsa',
      'b:slot-dsa',
    ]);
  });

  test('NTF-F-004 the window must be at least a minute', () => {
    expect(() => plan({ now: TEST_NOW, windowMinutes: 0 })).toThrow(RangeError);
  });

  test('NTF-F-004 PERF-N-012 2,000 users plan well within the 10-second budget', () => {
    const users: UserContext[] = [];
    const classes: ClassOccurrence[] = [];
    const reminders: ReminderCandidate[] = [];
    for (let index = 0; index < 2000; index += 1) {
      const userId = `user-${String(index)}`;
      const groupId = `group-${String(index % 40)}`;
      users.push(user({ userId, followedGroupIds: [groupId], memberGroupIds: [groupId] }));
      for (let slot = 0; slot < 6; slot += 1) {
        for (const date of ['2026-09-15', '2026-09-16']) {
          classes.push(
            dsa({
              userId,
              refId: `slot-${String(slot)}`,
              date,
              startsAt: `${String(9 + slot).padStart(2, '0')}:10`,
            }),
          );
        }
      }
      reminders.push(reminder({ id: `rem-${String(index)}`, userId, remindAt: '09:00' }));
    }
    const groupChanges = Array.from({ length: 80 }, (_, index) =>
      change({
        id: `chg-${String(index)}`,
        groupId: `group-${String(index % 40)}`,
        createdAt: TEST_NOW,
      }),
    );
    const announcements = Array.from({ length: 80 }, (_, index) =>
      announcement({
        id: `ann-${String(index)}`,
        groupId: `group-${String(index % 40)}`,
        createdAt: TEST_NOW,
      }),
    );
    const started = performance.now();
    const { drafts } = planNotifications({
      now: TEST_NOW,
      users,
      classes,
      reminders,
      groupChanges,
      announcements,
    });
    const elapsed = performance.now() - started;
    // Each user: one class start, one reminder, 2 changes and 2 announcements for their group.
    expect(drafts).toHaveLength(2000 * 6);
    expect(elapsed).toBeLessThan(1000);
  });
});

describe('event lookback (NTF-F-005)', () => {
  test('NTF-F-005 loads from the start of a quiet period that ends in the window', () => {
    const morning = at('2026-09-16T07:00:00');
    expect(eventLookbackStart({ now: morning, users: [user()] })).toEqual(
      at('2026-09-15T22:00:00'),
    );
  });

  test('NTF-F-004 otherwise loads only the window', () => {
    expect(eventLookbackStart({ now: NOON, users: [user()] })).toEqual(at('2026-09-15T09:58:00'));
    expect(
      eventLookbackStart({
        now: at('2026-09-16T07:00:00'),
        users: [
          user({ timeZone: 'Nowhere/Here' }),
          user({ prefs: { quiet_hours: { enabled: false } } }),
        ],
      }),
    ).toEqual(at('2026-09-16T06:58:00'));
  });
});
