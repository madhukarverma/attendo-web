// FDB-F-001 to FDB-F-003: the feedback form's rules. The form validates with this schema; the
// server action (Stage 8 TG11) validates again with it before the RPC, which checks in SQL too.

import { z } from 'zod';

/** Stored values (spec 6.5). "bug" is labelled "Problem" in the form (8.14). */
export const FEEDBACK_CATEGORIES = ['bug', 'idea', 'praise', 'other'] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_LIMITS = {
  /** A message needs at least this many characters unless the person gives a rating. */
  messageMinChars: 10,
  messageMaxChars: 2000,
  contactMaxChars: 100,
  /** `user_agent` column limit (6.5). */
  deviceMaxChars: 200,
  /** FDB-F-002, SEC-S-018: per person, or per IP address when signed out. */
  perMinute: 1,
  perDay: 10,
} as const;

export const FEEDBACK_ERRORS = {
  /** "Add a rating or a message of at least 10 characters." */
  ratingOrMessage: 'FDB-901',
  /** Over the 1-a-minute limit: "You just sent feedback. Try again in a minute." */
  tooSoon: 'FDB-902',
  /** Over the 10-a-day limit (spec 17 has no feedback code for it). */
  tooMany: 'SYS-429',
} as const;

/** Characters as Postgres `char_length` counts them (code points, not UTF-16 units). */
function charCount(text: string): number {
  return Array.from(text).length;
}

export const feedbackInputSchema = z
  .strictObject({
    /**
     * Made on the device (spec 20.6), so a retried send isn't stored twice. It must be a random
     * v4 UUID: the reference shows its first 8 characters, which in a v7 UUID are a timestamp
     * shared by every send in the same minute.
     */
    id: z.uuidv4(),
    rating: z.int().min(1).max(5).nullable(),
    category: z.enum(FEEDBACK_CATEGORIES),
    message: z
      .string()
      .trim()
      .refine((text) => charCount(text) <= FEEDBACK_LIMITS.messageMaxChars),
    /** Optional email for a reply. An empty field means none. */
    contact: z
      .string()
      .trim()
      .pipe(z.union([z.literal(''), z.email().max(FEEDBACK_LIMITS.contactMaxChars)]))
      .transform((text) => (text === '' ? null : text)),
    /** "Include device details": on by default, and shown before sending. */
    includeDeviceDetails: z.boolean(),
  })
  .refine(
    (input) => input.rating !== null || charCount(input.message) >= FEEDBACK_LIMITS.messageMinChars,
    { error: FEEDBACK_ERRORS.ratingOrMessage, path: ['message'] },
  );

/** What the form sends. */
export type FeedbackFormValues = z.input<typeof feedbackInputSchema>;

/** The form's values after validation. */
export type FeedbackInput = z.output<typeof feedbackInputSchema>;

export interface DeviceDetails {
  appVersion: string;
  /** "Chrome 131", or null when the browser isn't recognised. */
  browser: string | null;
  /** "Android 15", or null when the system isn't recognised. */
  os: string | null;
}

/** The row for `submit_feedback` (6.5). `user_id` and `status` are set by the database. */
export interface FeedbackRow {
  id: string;
  /** 0 means no rating. */
  rating: number;
  category: FeedbackCategory;
  message: string;
  contact: string | null;
  app_version: string | null;
  user_agent: string | null;
}

/**
 * Builds the row to store. With device details on, only the browser and system names are kept,
 * never the full user agent (PRV-P-001).
 */
export function toFeedbackRow(input: FeedbackInput, device: DeviceDetails | null): FeedbackRow {
  return {
    id: input.id,
    rating: input.rating ?? 0,
    category: input.category,
    message: input.message,
    contact: input.contact,
    app_version: device === null ? null : device.appVersion,
    user_agent: device === null ? null : deviceSummary(device),
  };
}

/** "Chrome 131; Android 15": product names only, not prose, so it needs no translation. */
export function deviceSummary(device: DeviceDetails): string {
  return Array.from(`${device.browser ?? 'other'}; ${device.os ?? 'other'}`)
    .slice(0, FEEDBACK_LIMITS.deviceMaxChars)
    .join('');
}

/** FDB-F-003: the reference shown after sending is the first 8 characters of the ID, upper case. */
export function feedbackReference(id: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new RangeError('A feedback reference needs a UUID.');
  }
  return id.slice(0, 8).toUpperCase();
}

const ERROR_CODE = /^[A-Z]{2,4}-\d{3}$/;

/**
 * FDB-F-001: "Report this problem" on an error screen opens the form with the error code. The
 * code arrives in the URL, so anything that isn't shaped like a code from spec 17 is ignored.
 */
export function parseErrorCodeParam(value: string | null | undefined): string | null {
  return typeof value === 'string' && ERROR_CODE.test(value) ? value : null;
}
