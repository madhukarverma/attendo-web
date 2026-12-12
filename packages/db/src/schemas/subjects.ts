// A `subjects` row (spec 6.4) as it travels between the device and sync_push / sync_pull:
// a JSON object keyed by column name. Strict: an unknown key is refused (SEC-S-007).
import { z } from 'zod';
import { idSchema, syncColumns, textSchema, timestampSchema } from './common';

export const SUBJECT_TYPES = ['theory', 'lab', 'other'] as const;

/** `credits numeric(3, 1)`: 0 to 99.9 in steps of 0.1. */
const creditsSchema = z
  .number()
  .min(0)
  .max(99.9)
  .refine((value) => Math.abs(value * 10 - Math.round(value * 10)) < 1e-9, {
    error: 'must have at most one decimal place',
  });

export const subjectRowSchema = z.strictObject({
  ...syncColumns,
  term_id: idSchema.nullable(),
  course_id: idSchema.nullable(),
  // The database refuses a name of spaces only (btrim). trim() also strips other Unicode
  // whitespace, so the device is a little stricter than the database, which is harmless.
  name: textSchema(1, 80).refine((value) => value.trim() !== '', { error: 'must not be blank' }),
  code: textSchema(1, 12).nullable(),
  type: z.enum(SUBJECT_TYPES),
  target_percent: z.int().min(1).max(100),
  lecture_hours: z.int().min(0).max(200).nullable(),
  credits: creditsSchema.nullable(),
  color_index: z.int().min(0).max(7),
  archived_at: timestampSchema.nullable(),
});

export type SubjectRow = z.infer<typeof subjectRowSchema>;
