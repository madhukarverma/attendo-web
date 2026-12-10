import { describe, expect, it } from 'vitest';
import {
  announcementDisplay,
  announcementEditSchema,
  announcementInputSchema,
  sortAnnouncements,
  type Announcement,
} from './announcements';

const GROUP = '0190c3a2-7b1e-7c3d-8e4f-5a6b7c8d9e01';
const ANNOUNCEMENT = '0190c3a2-7b1e-7c3d-8e4f-5a6b7c8d9e09';

const row = (overrides: Partial<Announcement>): Announcement => ({
  id: 'a1',
  authorId: 'rep',
  pinned: false,
  createdAt: '2026-09-15T09:00:00Z',
  editedAt: null,
  hiddenAt: null,
  hiddenReason: null,
  ...overrides,
});

describe('announcement input', () => {
  it('GRP-F-030 takes a title, a body and a pin, trimmed', () => {
    expect(
      announcementInputSchema.parse({
        groupId: GROUP,
        title: ' Lab moved ',
        body: ' See you in B201. ',
      }),
    ).toEqual({
      groupId: GROUP,
      title: 'Lab moved',
      body: 'See you in B201.',
      pinned: false,
    });
  });

  it('GRP-F-030 limits the title to 80 and the body to 2,000 characters', () => {
    const ok = { groupId: GROUP, title: 'x'.repeat(80), body: 'y'.repeat(2000), pinned: true };
    expect(announcementInputSchema.safeParse(ok).success).toBe(true);
    expect(announcementInputSchema.safeParse({ ...ok, title: 'x'.repeat(81) }).success).toBe(false);
    expect(announcementInputSchema.safeParse({ ...ok, body: 'y'.repeat(2001) }).success).toBe(
      false,
    );
    expect(announcementInputSchema.safeParse({ ...ok, title: '   ' }).success).toBe(false);
    expect(announcementInputSchema.safeParse({ ...ok, authorId: GROUP }).success).toBe(false);
  });

  it('GRP-F-030 an edit names the announcement, not the group', () => {
    expect(
      announcementEditSchema.parse({
        announcementId: ANNOUNCEMENT,
        title: 'T',
        body: 'B',
        pinned: true,
      }),
    ).toEqual({
      announcementId: ANNOUNCEMENT,
      title: 'T',
      body: 'B',
      pinned: true,
    });
    expect(
      announcementEditSchema.safeParse({
        announcementId: ANNOUNCEMENT,
        groupId: GROUP,
        title: 'T',
        body: 'B',
      }).success,
    ).toBe(false);
  });
});

describe('announcement display', () => {
  it('GRP-F-030 a visible announcement shows "edited" once it was edited', () => {
    expect(announcementDisplay(row({}), 'student')).toEqual({ state: 'visible', edited: false });
    expect(announcementDisplay(row({ editedAt: '2026-09-15T10:00:00Z' }), 'student')).toEqual({
      state: 'visible',
      edited: true,
    });
  });

  it('GRP-F-030 a hidden announcement is gone for members and shows the reason to its author', () => {
    const hidden = row({ hiddenAt: '2026-09-15T11:00:00Z', hiddenReason: 'Spam link' });
    expect(announcementDisplay(hidden, 'student')).toBeNull();
    expect(announcementDisplay(hidden, 'rep')).toEqual({
      state: 'hidden_by_moderator',
      reason: 'Spam link',
    });
    expect(announcementDisplay(row({ hiddenAt: '2026-09-15T11:00:00Z' }), 'rep')).toEqual({
      state: 'hidden_by_moderator',
      reason: '',
    });
  });

  it('GRP-F-030 pinned first, then newest first', () => {
    const list = [
      row({ id: 'old', createdAt: '2026-09-01T09:00:00Z' }),
      row({ id: 'pinned-old', pinned: true, createdAt: '2026-08-20T09:00:00Z' }),
      row({ id: 'new', createdAt: '2026-09-15T09:00:00Z' }),
      row({ id: 'same-b', createdAt: '2026-09-10T09:00:00Z' }),
      row({ id: 'same-a', createdAt: '2026-09-10T09:00:00Z' }),
    ];
    expect(sortAnnouncements(list).map((a) => a.id)).toEqual([
      'pinned-old',
      'new',
      'same-a',
      'same-b',
      'old',
    ]);
    expect(list[0]?.id).toBe('old');
  });
});
