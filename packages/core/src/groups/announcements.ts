import { z } from 'zod';

/** GRP-F-030 announcements: title, body and pin, by class reps and teachers. */
export const ANNOUNCEMENT_TITLE_MAX = 80;
export const ANNOUNCEMENT_BODY_MAX = 2000;

/** Plain text only; links are detected when it's shown (SEC-S-009, see text/links). */
export const announcementInputSchema = z.strictObject({
  groupId: z.uuid(),
  title: z.string().trim().min(1).max(ANNOUNCEMENT_TITLE_MAX),
  body: z.string().trim().min(1).max(ANNOUNCEMENT_BODY_MAX),
  pinned: z.boolean().default(false),
});
export type AnnouncementInput = z.infer<typeof announcementInputSchema>;

export const announcementEditSchema = announcementInputSchema
  .omit({ groupId: true })
  .extend({ announcementId: z.uuid() });

/** An `announcements` row (6.3) as the member list needs it. */
export interface Announcement {
  id: string;
  authorId: string;
  pinned: boolean;
  createdAt: string;
  editedAt: string | null;
  hiddenAt: string | null;
  hiddenReason: string | null;
}

export type AnnouncementDisplay =
  { state: 'visible'; edited: boolean } | { state: 'hidden_by_moderator'; reason: string };

/**
 * What a viewer sees. A hidden announcement is gone for everyone except its author, who sees
 * "Hidden by a moderator: {reason}". RLS enforces the same rule; this keeps the UI in step.
 */
export function announcementDisplay(
  announcement: Announcement,
  viewerId: string,
): AnnouncementDisplay | null {
  if (announcement.hiddenAt === null) {
    return { state: 'visible', edited: announcement.editedAt !== null };
  }
  if (announcement.authorId !== viewerId) return null;
  return { state: 'hidden_by_moderator', reason: announcement.hiddenReason ?? '' };
}

/** Pinned first, then newest first. */
export function sortAnnouncements<A extends Pick<Announcement, 'pinned' | 'createdAt' | 'id'>>(
  announcements: readonly A[],
): A[] {
  return [...announcements].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      b.createdAt.localeCompare(a.createdAt) ||
      a.id.localeCompare(b.id),
  );
}
