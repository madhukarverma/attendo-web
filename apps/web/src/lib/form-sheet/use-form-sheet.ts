'use client';
import { useState } from 'react';
import type { Loaded } from '../loading';
import { usePart } from '../use-part';
import type { Changes } from './use-changes';

export interface FormSheetState<Part> {
  /** What the sheet opens with, once one was wanted. */
  part: Loaded<Part>;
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

/**
 * A sheet that a button opens with a form, and `changes`, which saves it. `load` imports the
 * sheet's chunk, which exports `FormSheet` and the form; it must be the same function at each
 * render. The sheet opens once the chunk is here.
 */
export function useFormSheet<Part>(
  load: () => Promise<Part>,
  changes: Pick<Changes<string>, 'failed' | 'forget'>,
): FormSheetState<Part> {
  const [form, setForm] = useState({ opening: 0, open: false });
  const part = usePart(load, form.open);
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
