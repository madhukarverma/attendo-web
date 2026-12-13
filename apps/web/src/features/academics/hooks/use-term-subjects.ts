'use client';
import { useEffect, useState } from 'react';
import type { SubjectRow } from '../subject-store';

// The term's subjects as the device database has them (spec 4.4.4), followed as they change:
// this page's writes, a pull, or another tab. The store loads after the page (its own chunk).

export type TermSubjects =
  { state: 'loading' } | { state: 'ready'; rows: SubjectRow[] } | { state: 'failed' };

function report(error: unknown): void {
  void import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

const LOADING: TermSubjects = { state: 'loading' };

export function useTermSubjects(userId: string, termId: string | null): TermSubjects {
  const [seen, setSeen] = useState<{ termId: string; subjects: TermSubjects } | null>(null);

  useEffect(() => {
    if (termId === null) return;
    let live = true;
    let stop: (() => void) | null = null;
    const failed = (error: unknown) => {
      report(error);
      if (live) setSeen({ termId, subjects: { state: 'failed' } });
    };
    import('../subject-store')
      .then(({ watchSubjects }) => {
        if (!live) return;
        stop = watchSubjects(
          userId,
          termId,
          (rows) => {
            setSeen({ termId, subjects: { state: 'ready', rows } });
          },
          failed,
        );
      })
      .catch(failed);
    return () => {
      live = false;
      stop?.();
    };
  }, [userId, termId]);

  // A term just changed to shows loading until its own rows arrive.
  return seen !== null && seen.termId === termId ? seen.subjects : LOADING;
}
