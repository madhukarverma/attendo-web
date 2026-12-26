'use client';
import type { CourseRecord } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { useRef } from 'react';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useFormSheet } from '../hooks/use-form-sheet';
import { useSubjectChanges } from '../hooks/use-subject-changes';
import type { SubjectsCopy } from './copy';
import { DeviceError } from './device-error';
import { SheetNotes } from './sheet-notes';

export interface AddSubjectProps {
  copy: SubjectsCopy;
  /** The one to add to. */
  term: { id: string; semester: number };
  /** The programme's. */
  courses: readonly CourseRecord[];
  /** The college's minimum attendance, a new subject's target. */
  minAttendancePercent: number;
}

/** "Add a subject" on Classes (8.4) and in Settings › Academics (ONB-F-006): a button and its sheet. */
export function AddSubject({ copy, term, courses, minAttendancePercent }: AddSubjectProps) {
  const { userId } = useDeviceSync();
  const changes = useSubjectChanges(userId, copy);
  const sheet = useFormSheet(changes, term.id);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex flex-col gap-4">
      <Button
        ref={button}
        variant="secondary"
        // The focus comes back to it with room for what was added, said below it.
        className="scroll-mb-12 sm:self-start"
        loading={sheet.open && sheet.part.state === 'loading'}
        onClick={sheet.show}
      >
        {copy.subjects.add}
      </Button>
      <SheetNotes
        copy={copy}
        changes={changes}
        sheet={sheet}
        shown
        onRetry={() => {
          button.current?.focus();
          sheet.show();
        }}
      />
      {sheet.part.state === 'ready' && (
        <sheet.part.value.SubjectSheet
          copy={copy}
          title={copy.subjects.addTitle}
          sheet={sheet}
          opener={button}
        >
          <sheet.part.value.NewSubject
            copy={copy}
            term={term}
            courses={courses}
            rows={sheet.part.value.rows}
            minAttendancePercent={minAttendancePercent}
            pending={changes.pending}
            problem={sheet.failed && <DeviceError copy={copy} />}
            onAdd={(drafts) => {
              changes.add(drafts, sheet.closeSaved);
            }}
            onTurn={changes.forget}
            onCancel={sheet.close}
          />
        </sheet.part.value.SubjectSheet>
      )}
    </div>
  );
}
