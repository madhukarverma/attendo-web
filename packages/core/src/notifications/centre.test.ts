import { describe, expect, test } from 'vitest';
import { CENTRE_DAYS, groupForCentre, unreadIds } from './centre';

const TZ = 'Asia/Kolkata';
const at = (local: string): Date => new Date(`${local}+05:30`);
const NOW = at('2026-09-15T09:00:00');

const item = (id: string, local: string, read = false) => ({
  id,
  fireAt: at(local),
  readAt: read ? NOW : null,
});

describe('notification centre (NTF-F-006)', () => {
  test('NTF-F-006 groups by local day, newest first, with unread counts', () => {
    const items = [
      item('late-14th', '2026-09-14T23:30:00', true),
      item('early-15th', '2026-09-15T00:10:00'),
      item('morning-15th', '2026-09-15T08:00:00'),
      item('10th', '2026-09-10T12:00:00'),
    ];
    const { days, unread } = groupForCentre(items, NOW, TZ);
    expect(
      days.map((day) => [day.date, day.relative, day.items.map((i) => i.id), day.unread]),
    ).toEqual([
      ['2026-09-15', 'today', ['morning-15th', 'early-15th'], 2],
      ['2026-09-14', 'yesterday', ['late-14th'], 0],
      ['2026-09-10', null, ['10th'], 1],
    ]);
    expect(unread).toBe(3);
  });

  test('NTF-F-006 PRV-P-007 shows only the last 60 days', () => {
    expect(CENTRE_DAYS).toBe(60);
    const exactly60 = {
      id: 'kept',
      fireAt: new Date(NOW.getTime() - 60 * 86_400_000),
      readAt: null,
    };
    const older = {
      id: 'gone',
      fireAt: new Date(NOW.getTime() - 60 * 86_400_000 - 1),
      readAt: null,
    };
    const { days } = groupForCentre([exactly60, older], NOW, TZ);
    expect(days.flatMap((day) => day.items.map((i) => i.id))).toEqual(['kept']);
  });

  test('NTF-F-006 empty list', () => {
    expect(groupForCentre([], NOW, TZ)).toEqual({ days: [], unread: 0 });
  });

  test('NTF-F-006 "Mark all as read" updates only unread items', () => {
    const items = [item('a', '2026-09-15T08:00:00'), item('b', '2026-09-15T08:30:00', true)];
    expect(unreadIds(items)).toEqual(['a']);
  });
});
