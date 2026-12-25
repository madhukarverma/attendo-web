import type { FormSheet } from '../hooks/use-form-sheet';
import type { SubjectChanges } from '../hooks/use-subject-changes';
import type { SubjectsCopy } from './copy';
import { DeviceError } from './device-error';

export interface SheetNotesProps {
  copy: SubjectsCopy;
  changes: SubjectChanges;
  sheet: FormSheet;
  /** Asks again for a sheet that didn't arrive. The note goes, and its button with it. */
  onRetry: () => void;
}

/** What the page says below the button that opens a subject's form (8.4, 9.12). */
export function SheetNotes({ copy, changes, sheet, onRetry }: SheetNotesProps) {
  return (
    <>
      {changes.failed !== null && !sheet.failed && <DeviceError copy={copy} />}
      {sheet.open && sheet.part.state === 'failed' && <DeviceError copy={copy} retry={onRetry} />}
      {/* An open sheet hides the page from screen readers, but not what is `aria-live`. */}
      <p role="status" aria-live="polite" className="sr-only">
        {changes.status}
      </p>
    </>
  );
}
