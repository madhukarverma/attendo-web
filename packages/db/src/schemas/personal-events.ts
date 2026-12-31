// A `personal_events` row (spec 6.4) as it travels between the device and sync_push / sync_pull: an
// event of the student's own (CAL-F-002). Strict: an unknown key is refused (SEC-S-007).
import { z } from 'zod';
import { dateSchema, syncColumns, textSchema } from './common';

/** Not `classes_start` and `classes_end`: those are the college's to say. */
const PERSONAL_EVENT_KINDS = ['holiday', 'exam', 'deadline', 'event'] as const;

export const personalEventRowSchema = z
  .strictObject({
    ...syncColumns,
    starts_on: dateSchema,
    ends_on: dateSchema,
    kind: z.enum(PERSONAL_EVENT_KINDS),
    title: textSchema(1, 120).refine((value) => value.trim() !== '', {
      error: 'must not be blank',
    }),
    note: textSchema(1, 500).nullable(),
  })
  .refine((row) => row.ends_on >= row.starts_on, {
    error: 'must be on or after the start (CAL-411)',
    path: ['ends_on'],
  });

export type PersonalEventRow = z.infer<typeof personalEventRowSchema>;
