'use client';
import type { Loaded } from '../../../lib/loading';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useAskAgain, useStudent } from '../../academics';
import type { TermMarks } from '../term-marks';

type StudentContext = Extract<ReturnType<typeof useStudent>, { state: 'ready' }>['value'];

export interface StudentTerm {
  term: NonNullable<StudentContext['student']['term']>;
  college: NonNullable<StudentContext['college']>;
  marks: TermMarks;
}

async function loadReader() {
  const { watchTermMarks } = await import('../mark-store');
  return watchTermMarks;
}

/**
 * The student's term: its dates and the college's rules from the shared data (Stage 2 clarification
 * t), and its subjects with their marks from this device, as they change (4.4.4). Null without a
 * term: Settings › Academics lets go of it when the college changes.
 */
export function useTermMarks(): Loaded<StudentTerm | null> {
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const term = student?.term ?? null;
  const device = useDeviceData(loadReader, term?.id ?? null);
  const empty = device.state === 'ready' && device.value?.subjects.length === 0;
  const asking = useAskAgain(term?.id ?? null, empty);

  if (academic.state !== 'ready') return academic;
  if (college === null || term === null) return { state: 'ready', value: null };
  if (device.state !== 'ready') return device;
  // On a new device until its first pull has brought everything (HOME-U-001), and while the student
  // may have moved to the next semester on another one (ACAD-F-002).
  if (device.value === null || asking) return { state: 'loading' };
  return { state: 'ready', value: { term, college, marks: device.value } };
}
