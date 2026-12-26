import type { FormSheet } from '../hooks/use-form-sheet';
import type { SubjectChanges } from '../hooks/use-subject-changes';
import type { SubjectsCopy } from './copy';
import { DeviceError } from './device-error';

export interface SheetNotesProps {
  copy: SubjectsCopy;
  changes: SubjectChanges;
  sheet: FormSheet;
  /** What was done may be out of sight on the page, so its words can be read as well as heard. */
  shown?: boolean;
  /** Asks again for what the sheet couldn't open without. The note goes, and its button with it. */
  onRetry: () => void;
}

/** What the page says below the button that opens a subject's form (8.4, 9.12). */
export function SheetNotes({ copy, changes, sheet, shown = false, onRetry }: SheetNotesProps) {
  const read = shown && changes.status !== '';
  return (
    <>
      {changes.failed !== null && !sheet.failed && <DeviceError copy={copy} />}
      {sheet.open && sheet.part.state === 'failed' && <DeviceError copy={copy} retry={onRetry} />}
      {/* An open sheet hides the page from screen readers, but not what is `aria-live`. */}
      <p role="status" aria-live="polite" className={read ? 'text-small text-ink-2' : 'sr-only'}>
        {changes.status}
      </p>
    </>
  );
}
