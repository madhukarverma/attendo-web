'use client';
import { Button } from '@attendo/ui/components/button';
import { useRef, useState } from 'react';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { usePart } from '../../../lib/use-part';
import { useSubjectChanges } from '../hooks/use-subject-changes';
import type { SubjectRow } from '../subject-store';
import type { SubjectsCopy } from './copy';
import { DeviceError } from './device-error';

// What a student does with a subject on its own page (8.4): edit it, in a sheet, archive it, or
// restore it. "Archive" and "Restore" are one button, so the focus stays on it.

export interface SubjectActionsProps {
  copy: SubjectsCopy;
  subject: SubjectRow;
  /** The college's minimum attendance. */
  minAttendancePercent: number;
}

function loadSheet() {
  return import('./subject-sheet');
}

export function SubjectActions({ copy, subject, minAttendancePercent }: SubjectActionsProps) {
  const { userId } = useDeviceSync();
  const changes = useSubjectChanges(userId, copy);
  const [open, setOpen] = useState(false);
  /** The subject as the sheet opened with it, which it keeps while it leaves. */
  const [opened, setOpened] = useState(subject);
  const sheet = usePart(loadSheet, open);
  const editButton = useRef<HTMLButtonElement>(null);
  const archiveButton = useRef<HTMLButtonElement>(null);
  const archived = subject.archived_at !== null;

  function edit() {
    setOpened(subject);
    setOpen(true);
    changes.forget();
    if (sheet.state === 'failed') sheet.retry();
  }

  function close() {
    setOpen(false);
    changes.forget();
  }

  // Another device archived it meanwhile.
  if (open && archived) {
    setOpen(false);
    changes.archivedElsewhere(subject);
  }
  const failure = changes.failed && <DeviceError copy={copy} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {!archived && (
          <Button
            ref={editButton}
            variant="secondary"
            loading={open && sheet.state === 'loading'}
            onClick={edit}
          >
            {copy.subjects.editTitle}
          </Button>
        )}
        <Button
          ref={archiveButton}
          variant={archived ? 'secondary' : 'ghost'}
          onClick={() => {
            changes.archive(subject, !archived, () => undefined);
          }}
        >
          {archived ? copy.subjects.restore : copy.subjects.archive}
        </Button>
      </div>
      {!open && failure}
      {open && sheet.state === 'failed' && (
        <DeviceError
          copy={copy}
          retry={() => {
            // The note goes, and its button with it.
            editButton.current?.focus();
            edit();
          }}
        />
      )}
      {/* An open sheet hides the page from screen readers, but not what is `aria-live`. */}
      <p role="status" aria-live="polite" className="sr-only">
        {changes.status}
      </p>
      {sheet.state === 'ready' && (
        <sheet.value.SubjectSheet
          copy={copy}
          open={open}
          onClose={close}
          opener={archived ? archiveButton : editButton}
          subject={opened}
          termId={opened.term_id}
          minAttendancePercent={minAttendancePercent}
          pending={changes.pending}
          problem={failure}
          onSave={(details) => {
            changes.edit(opened, details, close);
          }}
        />
      )}
    </div>
  );
}
