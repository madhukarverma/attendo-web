'use client';
import { useState } from 'react';
import type { Loaded } from '../../../lib/loading';
import { usePart } from '../../../lib/use-part';
import type { SubjectChanges } from './use-subject-changes';

export interface FormSheet {
  /** The sheets' chunk, once one was wanted. */
  part: Loaded<typeof import('../components/subject-sheet')>;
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

/** The sheet that a button opens with a subject's form (8.4), and `changes`, which saves it. */
export function useFormSheet(changes: SubjectChanges): FormSheet {
  const [form, setForm] = useState({ opening: 0, open: false });
  const part = usePart(loadSheet, form.open);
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
