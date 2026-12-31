// Field schemas shared by the synced-row schemas. They mirror the column checks in
// supabase/migrations, so a row the device accepts is one the database accepts (SEC-S-007), but for
// the few characters that Postgres can't keep: packages/sync takes them out on the way there.
import { codePointLength, isIsoDate } from '@attendo/core';
import { z } from 'zod';

// Zod checks an object with code it writes through `new Function` where that is allowed. The app's
// CSP blocks it (SEC-S-028), and the browser would report that on every page that reads a row. Zod
// falls back to the parser this setting starts with.
z.config({ jitless: true });

/** Any UUID in its 8-4-4-4-12 form: seeded pack IDs need not be RFC 9562 versions. */
export const idSchema = z.guid();

/** A `timestamptz` as JSON: ISO 8601 with `Z` or an offset (`to_jsonb` writes `+00:00`). */
export const timestampSchema = z.iso.datetime({ offset: true });

/** The first and the last day that a row can name. A term never starts before the first. */
const FIRST_DATE = '2000-01-01';
const LAST_DATE = '2099-12-31';

/** A `date` as JSON: a real day as `YYYY-MM-DD`. */
export const dateSchema = z
  .string()
  .refine((value) => isIsoDate(value) && value >= FIRST_DATE && value <= LAST_DATE, {
    error: `must be a day as YYYY-MM-DD, from ${FIRST_DATE} to ${LAST_DATE}`,
  });

/** A time of day as `HH:MM`, 00:00 to 23:59. Two of them compare as text. */
export const clockTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'must be HH:MM' });

/** Text whose length Postgres counts with `char_length`, from `min` to `max` code points. */
export function textSchema(min: number, max: number) {
  return z.string().refine(
    (value) => {
      const length = codePointLength(value);
      return length >= min && length <= max;
    },
    { error: `must be ${String(min)} to ${String(max)} characters` },
  );
}

/**
 * The 4.4.2 columns every synced row has. The server sets `updated_at`, `sync_seq` and
 * `created_at`, so a row that hasn't reached the server yet has none of them.
 */
export const syncColumns = {
  id: idSchema,
  user_id: idSchema,
  client_updated_at: timestampSchema,
  deleted_at: timestampSchema.nullable(),
  updated_at: timestampSchema.optional(),
  sync_seq: z.int().nonnegative().optional(),
  created_at: timestampSchema.optional(),
};
