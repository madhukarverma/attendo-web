// Spec 9.7: mascot moods. The app passes the 9.2 tone of each subject it looks at.
import type { AttendanceTone } from '../attendance/display';

export type Mood = 'happy' | 'neutral' | 'sad';

/**
 * Pentose (Home) follows overall attendance: any subject below its target → sad; any within
 * 5 points above it → neutral; all on track → happy. No active subjects → neutral.
 */
export function pentoseMood(activeSubjectTones: readonly AttendanceTone[]): Mood {
  if (activeSubjectTones.length === 0) return 'neutral';
  if (activeSubjectTones.includes('below')) return 'sad';
  if (activeSubjectTones.includes('close')) return 'neutral';
  return 'happy';
}

/**
 * Phosphate (Classes) follows the selected day: no marks yet → neutral; any subject marked that
 * day is below its target → sad; otherwise happy.
 */
export function phosphateMood(tonesOfSubjectsMarkedThatDay: readonly AttendanceTone[]): Mood {
  if (tonesOfSubjectsMarkedThatDay.length === 0) return 'neutral';
  return tonesOfSubjectsMarkedThatDay.includes('below') ? 'sad' : 'happy';
}
