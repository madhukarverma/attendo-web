'use client';
import { useFormSheet, type FormSheetState } from '../../../lib/form-sheet/use-form-sheet';
import type { Loaded } from '../../../lib/loading';
import type { SubjectRow } from '../subject-store';
import type { SubjectChanges } from './use-subject-changes';
import { useTermSubjects } from './use-term-subjects';

/** The sheets' chunk, and the term's subjects on this device, archived ones too. */
type SubjectPart = typeof import('../components/subject-sheet') & { rows: readonly SubjectRow[] };

function loadSheet() {
  return import('../components/subject-sheet');
}

/**
 * The sheet that a button opens with a subject's form (8.4), and `changes`, which saves it. It
 * opens once the subjects of `termId` are read, whose codes the subject can't take; null for one
 * without a term.
 */
export function useSubjectSheet(
  changes: SubjectChanges,
  termId: string | null,
): FormSheetState<SubjectPart> {
  const sheet = useFormSheet(loadSheet, changes);
  const chunk = sheet.part;
  // Followed from the first opening on, so that the sheet keeps them as it leaves.
  const followed = useTermSubjects(sheet.opening > 0 ? termId : null);
  const rows: Loaded<SubjectRow[]> = termId === null ? { state: 'ready', value: [] } : followed;
  let part: Loaded<SubjectPart> = { state: 'loading' };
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
  return {
    ...sheet,
    part,
    show() {
      sheet.show();
      if (rows.state === 'failed') rows.retry();
    },
  };
}
