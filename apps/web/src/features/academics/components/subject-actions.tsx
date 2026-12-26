'use client';
import { Button } from '@attendo/ui/components/button';
import { useEffect, useRef, useState } from 'react';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useFormSheet } from '../hooks/use-form-sheet';
import { useSubjectChanges } from '../hooks/use-subject-changes';
import type { SubjectRow } from '../subject-store';
import type { SubjectsCopy } from './copy';
import { DeviceError } from './device-error';
import { SheetNotes } from './sheet-notes';

// What a student does with a subject on its own page (8.4): edit it, in a sheet, archive it, or
// restore it. "Archive" and "Restore" are one button, so the focus stays on it.

export interface SubjectActionsProps {
  copy: SubjectsCopy;
  subject: SubjectRow;
  /** The college's minimum attendance. */
  minAttendancePercent: number;
}

export function SubjectActions({ copy, subject, minAttendancePercent }: SubjectActionsProps) {
  const { userId } = useDeviceSync();
  const changes = useSubjectChanges(userId, copy);
  const sheet = useFormSheet(changes, subject.term_id);
  /** The subject as it was when the sheet opened. */
  const [opened, setOpened] = useState(subject);
  const editButton = useRef<HTMLButtonElement>(null);
  const editFocused = useRef(false);
  const archiveButton = useRef<HTMLButtonElement>(null);
  const archived = subject.archived_at !== null;

  // An archive, on another device, takes "Edit subject" away, maybe from under the focus.
  useEffect(() => {
    if (!archived || !editFocused.current) return;
    editFocused.current = false;
    archiveButton.current?.focus();
  }, [archived]);

  function edit() {
    setOpened(subject);
    sheet.show();
  }

  // Another device archived it meanwhile.
  if (sheet.open && archived) {
    sheet.close();
    changes.archivedElsewhere(subject);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {!archived && (
          <Button
            ref={editButton}
            variant="secondary"
            loading={sheet.open && sheet.part.state === 'loading'}
            onClick={edit}
            onFocus={() => {
              editFocused.current = true;
            }}
            onBlur={() => {
              editFocused.current = false;
            }}
          >
            {copy.subjects.editTitle}
          </Button>
        )}
        <Button
          ref={archiveButton}
          variant={archived ? 'secondary' : 'ghost'}
          loading={changes.pending && !sheet.open}
          onClick={() => {
            // The sheet may still be on its way, or not have arrived.
            sheet.close();
            changes.archive(subject, !archived, () => undefined);
          }}
        >
          {archived ? copy.subjects.restore : copy.subjects.archive}
        </Button>
      </div>
      <SheetNotes
        copy={copy}
        changes={changes}
        sheet={sheet}
        onRetry={() => {
          editButton.current?.focus();
          edit();
        }}
      />
      {sheet.part.state === 'ready' && (
        <sheet.part.value.SubjectSheet
          copy={copy}
          title={copy.subjects.editTitle}
          sheet={sheet}
          opener={archived ? archiveButton : editButton}
        >
          <sheet.part.value.SubjectForm
            copy={copy.form}
            subject={opened}
            rows={sheet.part.value.rows}
            minAttendancePercent={minAttendancePercent}
            pending={changes.pending}
            problem={sheet.failed && <DeviceError copy={copy} />}
            onSave={(details) => {
              changes.edit(opened, details, sheet.closeSaved);
            }}
            onCancel={sheet.close}
          />
        </sheet.part.value.SubjectSheet>
      )}
    </div>
  );
}
