'use client';
import type { SubjectDetails, SubjectDraft } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { useChanges, type Changes } from '../../../lib/form-sheet/use-changes';
import type { SubjectsCopy } from '../components/copy';
import type { SubjectRow } from '../subject-store';

export interface SubjectChanges extends Omit<Changes<'form' | 'archive'>, 'save' | 'say'> {
  /** New subjects, one or more. `then` runs once the device has the change. */
  add: (drafts: readonly SubjectDraft[], then: () => void) => void;
  /** `opened` is the subject as the form opened with it. */
  edit: (opened: SubjectRow, details: SubjectDetails, then: () => void) => void;
  /** Archives a subject, or restores it. */
  archive: (row: SubjectRow, archived: boolean, then: () => void) => void;
  /** Another device archived the subject that is being edited here. */
  archivedElsewhere: (row: SubjectRow) => void;
}

const loadStore = () => import('../subject-store');

/** What a student changes about their subjects (8.4, ONB-F-006), through subject-store.ts. */
export function useSubjectChanges(
  userId: string,
  { subjects: copy }: SubjectsCopy,
): SubjectChanges {
  const { save, say, ...changes } = useChanges<'form' | 'archive'>();
  return {
    ...changes,
    add(drafts, then) {
      const [first, ...others] = drafts;
      save(
        'form',
        async () => (await loadStore()).addSubjects(userId, drafts),
        fill(others.length > 0 ? copy.addedMany : copy.added, {
          name: first?.name ?? '',
          count: String(drafts.length),
        }),
        then,
      );
    },
    edit(opened, details, then) {
      save(
        'form',
        async () => (await loadStore()).editSubject(userId, opened, details),
        fill(copy.saved, { name: details.name }),
        then,
      );
    },
    archive(row, archived, then) {
      save(
        'archive',
        async () => (await loadStore()).setArchived(userId, row.id, archived),
        fill(archived ? copy.archivedOne : copy.restoredOne, { name: row.name }),
        then,
      );
    },
    archivedElsewhere(row) {
      say(fill(copy.archivedOne, { name: row.name }));
    },
  };
}
