import type { NoClasses } from '@attendo/core';
import { fill } from '../../../lib/copy';
import type { NoClassesCopy } from './copy';

/** "No classes today: Diwali", or why else there are none; null for a student without a timetable. */
export function noClassesText(noClasses: NoClasses, copy: NoClassesCopy): string | null {
  switch (noClasses.why) {
    case 'noTimetable':
      return null;
    case 'holiday':
      return fill(copy.holiday, { title: noClasses.title });
    default:
      return copy[noClasses.why];
  }
}
