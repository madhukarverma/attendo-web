'use client';
import { Sheet } from '@attendo/ui/components/sheet';
import { Fragment, type ReactNode, type RefObject } from 'react';
import type { SheetCopy } from './copy';
import type { FormSheetState } from './use-form-sheet';

// A form in a sheet, over the page that asks for it (8.4, 8.5). The sheet comes with Motion
// (PERF-N-007), so a module exports it with its form from a chunk of their own, which
// use-form-sheet.ts loads the first time that one opens.

export interface FormSheetProps {
  copy: Pick<SheetCopy, 'close'>;
  title: string;
  sheet: Pick<FormSheetState<unknown>, 'open' | 'opening' | 'close'>;
  /** Where the focus goes, read when the sheet has left. */
  opener: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function FormSheet({ copy, title, sheet, opener, children }: FormSheetProps) {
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
