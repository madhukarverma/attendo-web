'use client';
import type { SubjectDetails } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { useEffect, useRef, useState } from 'react';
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
  /** The subject as it was when the sheet opened, and which opening that is. */
  const [form, setForm] = useState({ opening: 0, open: false, subject });
  const sheet = usePart(loadSheet, form.open);
  const editButton = useRef<HTMLButtonElement>(null);
  const editFocused = useRef(false);
  const archiveButton = useRef<HTMLButtonElement>(null);
  const archived = subject.archived_at !== null;
  const failedInForm = changes.failed === 'form' && form.open;

  // An archive, on another device, takes "Edit subject" away, maybe from under the focus.
  useEffect(() => {
    if (!archived || !editFocused.current) return;
    editFocused.current = false;
    archiveButton.current?.focus();
  }, [archived]);

  function edit() {
    setForm({ opening: form.opening + 1, open: true, subject });
    changes.forget();
    if (sheet.state === 'failed') sheet.retry();
  }

  function close() {
    setForm({ ...form, open: false });
    if (failedInForm) changes.forget();
  }

  function save(details: SubjectDetails) {
    changes.edit(form.subject, details, () => {
      // Closed while this was on its way, the sheet may be open again by now.
      setForm((now) => (now.opening === form.opening ? { ...now, open: false } : now));
    });
  }

  // Another device archived it meanwhile.
  if (form.open && archived) {
    setForm({ ...form, open: false });
    changes.archivedElsewhere(subject);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {!archived && (
          <Button
            ref={editButton}
            variant="secondary"
            loading={form.open && sheet.state === 'loading'}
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
          loading={changes.pending && !form.open}
          onClick={() => {
            // The sheet may still be on its way, or not have arrived.
            setForm({ ...form, open: false });
            changes.archive(subject, !archived, () => undefined);
          }}
        >
          {archived ? copy.subjects.restore : copy.subjects.archive}
        </Button>
      </div>
      {changes.failed !== null && !failedInForm && <DeviceError copy={copy} />}
      {form.open && sheet.state === 'failed' && (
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
          open={form.open}
          opening={form.opening}
          onClose={close}
          opener={archived ? archiveButton : editButton}
          subject={form.subject}
          termId={form.subject.term_id}
          minAttendancePercent={minAttendancePercent}
          pending={changes.pending}
          problem={failedInForm && <DeviceError copy={copy} />}
          onSave={save}
        />
      )}
    </div>
  );
}
