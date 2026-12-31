'use client';
import type { Loaded } from '../../../lib/loading';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useAskAgain, useStudent } from '../../academics';
import { timetableOf, type Timetable } from '../timetable';

async function loadReader() {
  const { watchTermSlots } = await import('../timetable-store');
  return watchTermSlots;
}

/** The student's current term, and their timetable in it as far as this device has it. */
function useTermTimetable(): { termId: string | null; soFar: Loaded<Timetable | null> } {
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const termId = student?.term?.id ?? null;
  const device = useDeviceData(loadReader, termId);
  if (academic.state !== 'ready') return { termId, soFar: academic };
  // Settings › Academics lets go of the term when the college changes.
  if (college === null || termId === null) {
    return { termId, soFar: { state: 'ready', value: { subjects: [], classes: [] } } };
  }
  if (device.state !== 'ready') return { termId, soFar: device };
  const value = device.value && timetableOf(device.value, college.courses);
  return { termId, soFar: { state: 'ready', value } };
}

/**
 * The timetable, for screens that never wait for it (Classes, Home): null while this device has no
 * class of the term but there may still be some on the server (see `watchTermSlots`).
 */
export function useTimetableSoFar(): Loaded<Timetable | null> {
  return useTermTimetable().soFar;
}

/**
 * The timetable, for its own page: loading until it is known, so that a new device never says "No
 * timetable yet" too early, nor one whose student has moved to the next semester on another
 * (ACAD-F-002).
 */
export function useTimetable(): Loaded<Timetable> {
  const { termId, soFar } = useTermTimetable();
  const value = soFar.state === 'ready' ? soFar.value : null;
  const asking = useAskAgain(termId, value?.subjects.length === 0);
  if (soFar.state === 'failed') return soFar;
  return value === null || asking ? { state: 'loading' } : { state: 'ready', value };
}
