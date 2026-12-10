import { z } from 'zod';

/** Reports (6.3) and the moderator actions on them (CON-F-002). */
export const REPORT_TARGETS = ['announcement', 'profile', 'group'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const REPORT_REASONS = ['spam', 'abuse', 'wrong_info', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['open', 'actioned', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_DETAILS_MAX = 500;
/** Reports are limited in SQL to 20 a day per reporter (SEC-S-018). */
export const REPORTS_PER_DAY = 20;

export const reportInputSchema = z.strictObject({
  targetType: z.enum(REPORT_TARGETS),
  targetId: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  details: z
    .string()
    .trim()
    .max(REPORT_DETAILS_MAX)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional(),
});
export type ReportInput = z.infer<typeof reportInputSchema>;

/** Suspensions last 1, 7 or 30 days (CON-F-002, section 7). */
export const SUSPENSION_DAYS = [1, 7, 30] as const;
export type SuspensionDays = (typeof SUSPENSION_DAYS)[number];

/** Moderator reasons are required and short; they're shown to the author (decision D11). */
export const MODERATION_REASON_MAX = 200;
const reason = z.string().trim().min(1).max(MODERATION_REASON_MAX);

export const moderationActionSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('hide_announcement'), reportId: z.uuid(), reason }),
  z.strictObject({ action: z.literal('dismiss'), reportId: z.uuid() }),
  z.strictObject({
    action: z.literal('suspend_user'),
    userId: z.uuid(),
    reportId: z.uuid().optional(),
    days: z.literal(SUSPENSION_DAYS),
    reason,
  }),
  z.strictObject({ action: z.literal('unsuspend_user'), userId: z.uuid(), reason }),
]);
export type ModerationAction = z.infer<typeof moderationActionSchema>;

const DAY_MS = 86_400_000;

export function suspendedUntil(now: Date, days: SuspensionDays): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/** AUTH-109: a user is suspended while `suspended_until` is in the future. */
export function isSuspended(until: string | null, now: Date): boolean {
  return until !== null && Date.parse(until) > now.getTime();
}
