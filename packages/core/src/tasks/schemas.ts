// Input rules for Tasks (spec 5.8 and the 6.4 text limits). Forms validate with these on the
// client (react-hook-form), and the sync layer validates again before a local write (4.4.4).
import { z } from 'zod';
import { isLocalDate } from './local-date';

export const localDateSchema = z.string().refine(isLocalDate, { error: 'Expected yyyy-MM-dd' });

/** "HH:mm", 24-hour, as the time input gives it. */
export const timeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const title = (max: number) => z.string().trim().min(1).max(max);

export const habitInputSchema = z.object({
  title: title(80),
  weekdays: z
    .array(z.int().min(1).max(7))
    .min(1)
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
});

export const boardColumnInputSchema = z.object({
  title: title(40),
});

export const cardPrioritySchema = z.enum(['none', 'low', 'medium', 'high']);

export const boardCardInputSchema = z.object({
  title: title(120),
  notes: z.string().max(2000).default(''),
  dueOn: localDateSchema.nullable().default(null),
  priority: cardPrioritySchema.default('none'),
});

export const reminderInputSchema = z.object({
  title: title(120),
  dueOn: localDateSchema,
  remindAt: timeOfDaySchema.nullable().default(null),
});

export type HabitInput = z.output<typeof habitInputSchema>;
export type BoardColumnInput = z.output<typeof boardColumnInputSchema>;
export type BoardCardInput = z.output<typeof boardCardInputSchema>;
export type ReminderInput = z.output<typeof reminderInputSchema>;
