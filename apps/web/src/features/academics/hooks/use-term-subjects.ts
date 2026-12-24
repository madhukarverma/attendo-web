'use client';
import type { Loaded } from '../../../lib/loading';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import type { SubjectRow } from '../subject-store';

async function loadReader() {
  const { watchSubjects } = await import('../subject-store');
  return watchSubjects;
}

/** The term's subjects as the device database has them (spec 4.4.4), followed as they change. */
export function useTermSubjects(termId: string | null): Loaded<SubjectRow[]> {
  return useDeviceData(loadReader, termId);
}
