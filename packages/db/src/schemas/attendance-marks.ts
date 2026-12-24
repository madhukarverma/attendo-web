// An `attendance_marks` row (spec 6.4) as it travels between the device and sync_push / sync_pull:
// one student, subject and day. Strict: an unknown key is refused (SEC-S-007).
import { attendanceMarkId, isIsoDate } from '@attendo/core';
import { z } from 'zod';
import { idSchema, syncColumns } from './common';

/** The database takes no earlier day; a term never starts before it. */
const FIRST_DATE = '2000-01-01';

/** sync_push refuses a mark under any ID but the 4.4.3 one of its student, subject and day. */
function hasItsOwnId(row: { id: string; user_id: string; subject_id: string; date: string }) {
  try {
    return row.id === attendanceMarkId(row.user_id, row.subject_id, row.date);
  } catch {
    // An ID or a day that doesn't read: refused by its own field too.
    return false;
  }
}

export const attendanceMarkRowSchema = z
  .strictObject({
    ...syncColumns,
    subject_id: idSchema,
    date: z.string().refine((value) => isIsoDate(value) && value >= FIRST_DATE, {
      error: `must be a day as YYYY-MM-DD, from ${FIRST_DATE}`,
    }),
    status: z.enum(['present', 'absent', 'cancelled']),
    // 2 is a double class.
    sessions: z.literal([1, 2]),
  })
  // 5.1: "No class" always stores 1 session.
  .refine((row) => row.status !== 'cancelled' || row.sessions === 1, {
    error: 'must be 1 for "No class"',
    path: ['sessions'],
  })
  .refine(hasItsOwnId, { error: 'must be the ID of its student, subject and day', path: ['id'] });

export type AttendanceMarkRow = z.infer<typeof attendanceMarkRowSchema>;
