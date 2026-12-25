'use client';
import type { SubjectDetails } from '@attendo/core';
import { useState } from 'react';
import { fill } from '../../../lib/copy';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import type { SubjectsCopy } from '../components/copy';
import type { SubjectRow } from '../subject-store';

type Store = typeof import('../subject-store');

export interface SubjectChanges {
  /** One is on its way to the device; until it is there no other starts. */
  pending: boolean;
  /** The last one couldn't be saved (SYS-900). */
  failed: boolean;
  /** What the last one did, for a screen reader. */
  status: string;
  /** `then` runs once the device has the change. */
  add: (termId: string, details: SubjectDetails, then: (row: SubjectRow) => void) => void;
  /** `opened` is the subject as the form opened with it. */
  edit: (opened: SubjectRow, details: SubjectDetails, then: () => void) => void;
  /** Archives a subject, or restores it. */
  archive: (row: SubjectRow, archived: boolean, then: () => void) => void;
  /** Another device archived the subject that is being edited here. */
  archivedElsewhere: (row: SubjectRow) => void;
  /** Lets go of a failure: its form opens afresh, or closes. */
  forget: () => void;
}

/**
 * What a student changes about their subjects (8.4, ONB-F-006). Every change goes to the device
 * database first (subject-store.ts), so what is read from it shows the change at once, offline too.
 */
export function useSubjectChanges(
  userId: string,
  { subjects: copy }: SubjectsCopy,
): SubjectChanges {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState('');

  function save<T>(task: (store: Store) => Promise<T>, done: string, then: (saved: T) => void) {
    if (pending) return;
    setPending(true);
    setFailed(false);
    // Said again when it's the same as before.
    setStatus('');
    import('../subject-store')
      .then(task)
      .then(
        (saved) => {
          setStatus(done);
          then(saved);
        },
        (error: unknown) => {
          reportLazily(error);
          setFailed(true);
        },
      )
      .finally(() => {
        setPending(false);
      });
  }

  return {
    pending,
    failed,
    status,
    add(termId, details, then) {
      save(
        (store) => store.addSubject(userId, termId, details),
        fill(copy.added, { name: details.name }),
        then,
      );
    },
    edit(opened, details, then) {
      save(
        (store) => store.editSubject(userId, opened, details),
        fill(copy.saved, { name: details.name }),
        then,
      );
    },
    archive(row, archived, then) {
      save(
        (store) => store.setArchived(userId, row.id, archived),
        fill(archived ? copy.archivedOne : copy.restoredOne, { name: row.name }),
        then,
      );
    },
    archivedElsewhere(row) {
      setStatus(fill(copy.archivedOne, { name: row.name }));
    },
    forget() {
      setFailed(false);
    },
  };
}
