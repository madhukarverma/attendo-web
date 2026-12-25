'use client';
import { useState } from 'react';
import type { Loaded } from '../../../lib/loading';
import { usePart } from '../../../lib/use-part';
import type { SubjectRow } from '../subject-store';
import type { SubjectChanges } from './use-subject-changes';
import { useTermSubjects } from './use-term-subjects';

/** The sheets' chunk, and the term's subjects on this device, archived ones too. */
type FormPart = typeof import('../components/subject-sheet') & { rows: readonly SubjectRow[] };

export interface FormSheet {
  /** What the sheet opens with, once one was wanted. */
  part: Loaded<FormPart>;
  open: boolean;
  /** Which opening this is: each has a form of its own. */
  opening: number;
  /** The form couldn't be saved, and the sheet is there to say so. */
  failed: boolean;
  show: () => void;
  close: () => void;
  /** For the end of a save. */
  closeSaved: () => void;
}

function loadSheet() {
  return import('../components/subject-sheet');
}

/**
 * The sheet that a button opens with a subject's form (8.4), and `changes`, which saves it. It
 * opens once the subjects of `termId` are read, whose codes the subject can't take; null for one
 * without a term.
 */
export function useFormSheet(changes: SubjectChanges, termId: string | null): FormSheet {
  const [form, setForm] = useState({ opening: 0, open: false });
  const chunk = usePart(loadSheet, form.open);
  // Followed from the first opening on, so that the sheet keeps them as it leaves.
  const followed = useTermSubjects(form.opening > 0 ? termId : null);
  const rows: Loaded<SubjectRow[]> = termId === null ? { state: 'ready', value: [] } : followed;
  let part: Loaded<FormPart> = { state: 'loading' };
  if (chunk.state === 'failed' || rows.state === 'failed') {
    part = {
      state: 'failed',
      retry() {
        for (const missing of [chunk, rows]) if (missing.state === 'failed') missing.retry();
      },
    };
  } else if (chunk.state === 'ready' && rows.state === 'ready') {
    part = { state: 'ready', value: { ...chunk.value, rows: rows.value } };
  }
  const failed = changes.failed === 'form' && form.open;
  return {
    ...form,
    part,
    failed,
    show() {
      setForm({ opening: form.opening + 1, open: true });
      changes.forget();
      if (part.state === 'failed') part.retry();
    },
    close() {
      setForm({ ...form, open: false });
      if (failed) changes.forget();
    },
    closeSaved() {
      // Closed while the save was on its way, the sheet may be open again by now.
      setForm((now) => (now.opening === form.opening ? { ...now, open: false } : now));
    },
  };
}
