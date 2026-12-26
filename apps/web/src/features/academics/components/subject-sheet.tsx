'use client';
import { Sheet } from '@attendo/ui/components/sheet';
import { Fragment, type ReactNode, type RefObject } from 'react';
import type { FormSheet } from '../hooks/use-form-sheet';
import type { SubjectsCopy } from './copy';

// A subject's form in a sheet, over the page that asks for it (8.4): for one that is there, or a
// new one. A chunk of its own, for the first time that one opens: the sheet comes with Motion
// (PERF-N-007).

export { NewSubject } from './new-subject';
export { SubjectForm } from './subject-form';

export interface SubjectSheetProps {
  copy: SubjectsCopy;
  title: string;
  sheet: Pick<FormSheet, 'open' | 'opening' | 'close'>;
  /** Where the focus goes when the sheet has left. */
  opener: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function SubjectSheet({ copy, title, sheet, opener, children }: SubjectSheetProps) {
  return (
    <Sheet
      open={sheet.open}
      onClose={sheet.close}
      title={title}
      closeLabel={copy.close}
      opener={opener}
    >
      {/* Also when the sheet comes back on its way out. */}
      <Fragment key={sheet.opening}>{children}</Fragment>
    </Sheet>
  );
}
