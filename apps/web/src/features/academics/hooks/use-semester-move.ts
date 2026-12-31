'use client';
import { semesterMoveOffer, type IsoDate } from '@attendo/core';
import { useQuery } from '@tanstack/react-query';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useToday } from '../../../lib/use-today';
import type { Term } from '../../onboarding';
import { termsQuery } from '../student-queries';
import { useStudent } from './use-student';

export interface SemesterMove {
  /** The term to move to. */
  next: Term;
  today: IsoDate;
}

/**
 * The next semester, from the day the student can move to it (ACAD-F-002); null before, and until
 * this device knows.
 */
export function useSemesterMove(): SemesterMove | null {
  const { userId } = useDeviceSync();
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const terms = useQuery(termsQuery(userId, student?.programmeId ?? null)).data;
  const today = useToday(college?.timezone ?? null);
  if (terms === undefined || today === null) return null;
  const next = semesterMoveOffer({ terms, currentTermId: student?.term?.id ?? null, today });
  return next && { next, today };
}
