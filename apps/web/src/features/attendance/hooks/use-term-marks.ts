'use client';
import type { Loaded } from '../../../lib/loading';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useStudent } from '../../academics';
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

  if (academic.state !== 'ready') return academic;
  if (college === null || term === null) return { state: 'ready', value: null };
  if (device.state !== 'ready') return device;
  // On a new device until its first pull has brought everything (HOME-U-001).
  if (device.value === null) return { state: 'loading' };
  return { state: 'ready', value: { term, college, marks: device.value } };
}
