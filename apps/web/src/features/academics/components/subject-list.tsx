'use client';
import type { CourseRecord, SubjectDetails } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { useEffect, useId, useRef, useState } from 'react';
import { fill } from '../../../lib/copy';
import { DeviceError } from '../../../lib/device-error';
import { subjectColor } from '../../../lib/subject-color';
import { useSubjectChanges } from '../hooks/use-subject-changes';
import type { SubjectRow } from '../subject-store';
import { AddSubject } from './add-subject';
import type { SubjectsCopy } from './copy';
import { SubjectForm } from './subject-form';

// The term's subjects in Settings › Academics (ONB-F-006): each with its colour, Edit and
// Archive, a way to add one, and the archived ones with Restore. The list follows the device
// database, so it shows each change at once (use-subject-changes.ts). Focus follows the subject a
// change moved, and a screen reader hears what changed.

export interface SubjectListProps {
  copy: SubjectsCopy;
  /** "Semester I". */
  semesterName: string;
  userId: string;
  term: { id: string; semester: number };
  /** The programme's courses. */
  courses: readonly CourseRecord[];
  /** The college's minimum attendance. */
  minAttendancePercent: number;
  /** The term's subjects on the device, archived ones too. */
  rows: readonly SubjectRow[];
}

export function SubjectList({
  copy,
  semesterName,
  userId,
  term,
  courses,
  minAttendancePercent,
  rows,
}: SubjectListProps) {
  const [edited, setEdited] = useState<SubjectRow | null>(null);
  const changes = useSubjectChanges(userId, copy);
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  const archivedId = useId();
  const formTitleId = useId();

  // A moved subject's button can appear a render later (the device database answers after the
  // write), so the focus waits for it.
  useEffect(() => {
    const target = focusNext.current;
    if (target === null) return;
    const element = root.current?.querySelector<HTMLElement>(`[data-focus="${target}"]`);
    if (element) {
      element.focus();
      focusNext.current = null;
    }
  });

  const active = rows.filter((row) => row.archived_at === null);
  const archived = rows.filter((row) => row.archived_at !== null);

  function save(row: SubjectRow, subject: SubjectDetails) {
    changes.edit(row, subject, () => {
      setEdited(null);
      focusNext.current = `edit-${row.id}`;
    });
  }

  function archive(row: SubjectRow, value: boolean) {
    changes.archive(row, value, () => {
      focusNext.current = value ? `restore-${row.id}` : `edit-${row.id}`;
    });
  }

  /** Shows the form for a subject, or closes it (null), and moves the focus. */
  function show(next: SubjectRow | null, focus: string) {
    // What is on its way closes the open form when it ends: that must still be its own.
    if (changes.pending) return;
    setEdited(next);
    changes.forget();
    focusNext.current = focus;
  }

  // Another device archived it meanwhile.
  if (edited !== null && !active.some((row) => row.id === edited.id)) {
    setEdited(null);
    changes.archivedElsewhere(edited);
  }
  const failedInForm = changes.failed === 'form' && edited !== null;
  const form = edited !== null && (
    <div className="flex flex-col gap-4 rounded-16 border border-line p-4">
      <h3 id={formTitleId} className="text-small font-semibold">
        {copy.subjects.editTitle}
      </h3>
      <SubjectForm
        copy={copy.form}
        labelledBy={formTitleId}
        subject={edited}
        rows={rows}
        minAttendancePercent={minAttendancePercent}
        pending={changes.pending}
        problem={failedInForm && <DeviceError copy={copy} />}
        onSave={(subject) => {
          save(edited, subject);
        }}
        onCancel={() => {
          show(null, `edit-${edited.id}`);
        }}
      />
    </div>
  );

  return (
    <div ref={root} className="flex flex-col gap-4">
      <p className="text-ink-2">{fill(copy.subjects.lead, { semester: semesterName })}</p>
      <p role="status" className="sr-only">
        {changes.status}
      </p>
      {active.length === 0 && (
        <p className="text-ink-2">
          {archived.length > 0 ? copy.subjects.none : copy.subjects.noneYet}
        </p>
      )}
      {active.length > 0 && (
        <ul className="flex flex-col gap-2">
          {active.map((row) =>
            row.id === edited?.id ? (
              <li key={row.id}>{form}</li>
            ) : (
              <li
                key={row.id}
                className="flex min-h-12 flex-wrap items-center justify-between gap-3 rounded-16 border border-line px-4 py-2"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-full"
                    style={{ background: subjectColor(row.color_index) }}
                  />
                  <span className="min-w-0">
                    {row.code !== null && <span className="font-mono text-small">{row.code} </span>}
                    {row.name}{' '}
                    <span className="text-small text-ink-2">{copy.form.types[row.type]}</span>
                  </span>
                </span>
                <span className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    data-focus={`edit-${row.id}`}
                    aria-label={fill(copy.subjects.editNamed, { name: row.name })}
                    onClick={() => {
                      show(row, 'name');
                    }}
                  >
                    {copy.subjects.edit}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={fill(copy.subjects.archiveNamed, { name: row.name })}
                    onClick={() => {
                      archive(row, true);
                    }}
                  >
                    {copy.subjects.archive}
                  </Button>
                </span>
              </li>
            ),
          )}
        </ul>
      )}

      <AddSubject
        copy={copy}
        term={term}
        courses={courses}
        minAttendancePercent={minAttendancePercent}
      />

      {changes.failed !== null && !failedInForm && <DeviceError copy={copy} />}

      {archived.length > 0 && (
        <section aria-labelledby={archivedId} className="flex flex-col gap-2">
          <h3 id={archivedId} className="text-small font-semibold">
            {copy.subjects.archived}
          </h3>
          <ul className="flex flex-col gap-2">
            {archived.map((row) => (
              <li
                key={row.id}
                className="flex min-h-12 flex-wrap items-center justify-between gap-3 rounded-16 border border-line px-4 py-2 text-ink-2"
              >
                <span className="min-w-0">
                  {row.code !== null && <span className="font-mono text-small">{row.code} </span>}
                  {row.name}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  data-focus={`restore-${row.id}`}
                  aria-label={fill(copy.subjects.restoreNamed, { name: row.name })}
                  onClick={() => {
                    archive(row, false);
                  }}
                >
                  {copy.subjects.restore}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
