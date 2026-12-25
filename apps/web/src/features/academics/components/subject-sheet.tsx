'use client';
import { Sheet } from '@attendo/ui/components/sheet';
import type { RefObject } from 'react';
import { useTermSubjects } from '../hooks/use-term-subjects';
import type { SubjectsCopy } from './copy';
import { SubjectForm, type SubjectFormProps } from './subject-form';

// The subject form in a sheet, over the page that asks for it (8.4). A chunk of its own, for the
// first time it opens: the sheet comes with Motion (PERF-N-007).

type FieldsProps = Omit<SubjectFormProps, 'copy' | 'labelledBy' | 'rows'> & {
  copy: SubjectsCopy;
  /** The subject's term, whose codes it can't take; null when it has none. */
  termId: string | null;
};

export interface SubjectSheetProps extends Omit<FieldsProps, 'onCancel'> {
  open: boolean;
  onClose: () => void;
  /** Where the focus goes when the sheet has left. */
  opener: RefObject<HTMLElement | null>;
}

export function SubjectSheet({ open, onClose, opener, ...fields }: SubjectSheetProps) {
  const { subjects, close } = fields.copy;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={subjects.editTitle}
      closeLabel={close}
      opener={opener}
    >
      <Fields {...fields} onCancel={onClose} />
    </Sheet>
  );
}

function Fields({ copy, termId, ...form }: FieldsProps) {
  const rows = useTermSubjects(termId);
  return <SubjectForm {...form} copy={copy.form} rows={rows.state === 'ready' ? rows.value : []} />;
}
