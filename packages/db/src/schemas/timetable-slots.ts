// A `timetable_slots` row (spec 6.4) as it travels between the device and sync_push / sync_pull: a
// class of the student's week (5.4). Strict: an unknown key is refused (SEC-S-007).
import { z } from 'zod';
import { clockTimeSchema, idSchema, syncColumns, textSchema } from './common';

export const timetableSlotRowSchema = z
  .strictObject({
    ...syncColumns,
    subject_id: idSchema,
    // 1 for Monday to 7 for Sunday.
    weekday: z.int().min(1).max(7),
    // What the clock at the college shows.
    starts_at: clockTimeSchema,
    ends_at: clockTimeSchema,
    room: textSchema(1, 30).nullable(),
  })
  .refine((row) => row.starts_at < row.ends_at, {
    error: 'must be after the start (TT-401)',
    path: ['ends_at'],
  });

export type TimetableSlotRow = z.infer<typeof timetableSlotRowSchema>;
