'use client';
import { useDeviceData, type DeviceData } from '../../../lib/sync/use-device-data';
import type { SubjectRow } from '../subject-store';

async function loadReader() {
  const { watchSubjects } = await import('../subject-store');
  return watchSubjects;
}

/** The term's subjects as the device database has them (spec 4.4.4), followed as they change. */
export function useTermSubjects(termId: string | null): DeviceData<SubjectRow[]> {
  return useDeviceData(loadReader, termId);
}
