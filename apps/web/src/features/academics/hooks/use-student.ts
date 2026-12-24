'use client';
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import type { DeviceData } from '../../../lib/sync/use-device-data';
import { collegeQuery, studentQuery, type College, type Student } from '../student-queries';

export interface StudentContext {
  student: Student;
  /** Null until the student has chosen their college and programme. */
  college: College | null;
}

function unanswered(query: UseQueryResult): DeviceData<never> {
  return query.isError
    ? { state: 'failed', retry: () => void query.refetch() }
    : { state: 'loading' };
}

/**
 * The student and their college (Stage 2 clarification t), from the copy on this device and
 * refreshed in the background: what was there before stays when a refresh fails.
 */
export function useStudent(): DeviceData<StudentContext> {
  const { userId } = useDeviceSync();
  const student = useQuery(studentQuery(userId));
  const institutionId = student.data?.institutionId ?? null;
  const programmeId = student.data?.programmeId ?? null;
  const college = useQuery(collegeQuery(userId, institutionId, programmeId));

  if (student.data === undefined) return unanswered(student);
  const chosen = institutionId !== null && programmeId !== null;
  if (chosen && college.data === undefined) return unanswered(college);
  return { state: 'ready', value: { student: student.data, college: college.data ?? null } };
}

/** For Settings, once it has changed the college or the semester: asks for the student again. */
export function useRefreshStudent(): () => void {
  const { userId } = useDeviceSync();
  const client = useQueryClient();
  return () => {
    // The client reports an error; what is here meanwhile stays, and is asked for again.
    client.query({ ...studentQuery(userId), staleTime: 0 }).catch(() => undefined);
  };
}
