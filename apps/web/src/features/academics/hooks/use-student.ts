'use client';
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import type { Loaded } from '../../../lib/loading';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { tryInTime } from '../../../lib/try-in-time';
import { collegeQuery, studentQuery, type College, type Student } from '../student-queries';

export interface StudentContext {
  student: Student;
  /** Null until the student has chosen their college and programme. */
  college: College | null;
}

function unanswered(query: UseQueryResult): Loaded<never> {
  return query.isError
    ? { state: 'failed', retry: () => void query.refetch() }
    : { state: 'loading' };
}

/**
 * The student and their college (Stage 2 clarification t), from the copy on this device and
 * refreshed in the background: what was there before stays when a refresh fails.
 */
export function useStudent(): Loaded<StudentContext> {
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
export function useRefreshStudent(): () => Promise<void> {
  const { userId } = useDeviceSync();
  const client = useQueryClient();
  return async () => {
    // The client reports an error; what is here meanwhile stays, and is asked for again.
    await client.query({ ...studentQuery(userId), staleTime: 0 }).catch(() => undefined);
  };
}

/** A screen waits no longer than this for a server that may not answer. */
const ASK_FOR_MS = 8000;

/**
 * Whether the server is still to be asked again before a term without subjects counts as empty
 * (ACAD-F-002): on another device the student may have moved to the next semester, which archives
 * this one's, or this device doesn't have the new term's yet. Without a connection, or
 * without an answer in time, it is what it is.
 */
export function useAskAgain(termId: string | null, empty: boolean): boolean {
  const { userId } = useDeviceSync();
  const refreshStudent = useRefreshStudent();
  const [asked, setAsked] = useState<string | null>(null);
  const client = useQueryClient();
  /** Whether the term is empty after all. If not, the screen is about to hear why. */
  const ask = useEffectEvent(async (term: string) => {
    const [{ syncNow }, { hasSubjects }] = await Promise.all([
      import('../../../lib/sync/device-write'),
      import('../subject-store'),
    ]);
    if ((await syncNow(userId)) === null) await refreshStudent();
    const current = client.getQueryData(studentQuery(userId).queryKey)?.term?.id;
    return current === term && !(await hasSubjects(userId, term));
  });
  useEffect(() => {
    if (!empty || termId === null) return;
    let live = true;
    void tryInTime(ask(termId), ASK_FOR_MS).then((stillEmpty = true) => {
      if (live && stillEmpty) setAsked(termId);
    });
    return () => {
      live = false;
      setAsked(null);
    };
  }, [termId, empty]);
  return empty && asked !== termId;
}
