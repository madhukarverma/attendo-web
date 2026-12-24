// The mascots' moods (spec 9.7). Each rule takes what a subject's attendance means by 9.2, one tone
// per subject the screen looks at.
import type { AttendanceTone } from '../attendance/display';

export type Mood = 'happy' | 'neutral' | 'sad';

/**
 * Pentose, on Home, follows overall attendance: sad once a subject is below its target, neutral
 * while one is close to it, happy when all are on track. With no subjects it is neutral.
 */
export function pentoseMood(activeSubjects: readonly AttendanceTone[]): Mood {
  if (activeSubjects.includes('below')) return 'sad';
  return activeSubjects.length === 0 || activeSubjects.includes('close') ? 'neutral' : 'happy';
}

/**
 * Phosphate, on Classes, follows the subjects marked on the day shown, "No class" included (Stage 2
 * clarification c): neutral before the first mark, sad when one of them is below its target,
 * happy otherwise.
 */
export function phosphateMood(subjectsMarkedThatDay: readonly AttendanceTone[]): Mood {
  if (subjectsMarkedThatDay.length === 0) return 'neutral';
  return subjectsMarkedThatDay.includes('below') ? 'sad' : 'happy';
}
