'use client';
import type { SubjectFields } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { useEffect, useId, useRef, useState } from 'react';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { fill, type OnboardingCopy } from '../../onboarding';
import type { SubjectRow } from '../subject-store';
import type { AcademicsCopy } from './copy';
import { SubjectForm } from './subject-form';

// The term's subjects in Settings › Academics (ONB-F-006): each with Edit and Archive, a way to
// add one, and the archived ones with Restore. Every change goes to the device database first
// (subject-store.ts), so the list, which reads it, shows the change at once, offline too; then
// the tab running sync is asked to push it. Focus follows the subject a change moved, and a
// screen reader hears what changed.

type Store = typeof import('../subject-store');

type Editing = { kind: 'add' } | { kind: 'edit'; id: string } | null;

export interface SubjectListProps {
  copy: AcademicsCopy;
  fields: OnboardingCopy['subjects'];
  /** "Semester I". */
  semesterName: string;
  userId: string;
  termId: string;
  /** A new subject's target: the college's minimum attendance. */
  targetPercent: number;
  /** The term's subjects on the device, archived ones too. */
  rows: readonly SubjectRow[];
}

function reportUnexpected(error: unknown): void {
  void import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

export function SubjectList({
  copy,
  fields,
  semesterName,
  userId,
  termId,
  targetPercent,
  rows,
}: SubjectListProps) {
  const device = useDeviceSync();
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  const archivedId = useId();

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

  /** Runs a write; on success asks for a push, says what changed and moves focus. */
  function write(
    task: (store: Store) => Promise<SubjectRow | null>,
    done: (row: SubjectRow | null) => { status: string; focus: string },
  ) {
    if (pending) return;
    setPending(true);
    setFailed(false);
    import('../subject-store')
      .then(task)
      .then(
        (row) => {
          device.sync();
          const next = done(row);
          setStatus(next.status);
          setEditing(null);
          focusNext.current = next.focus;
        },
        (error: unknown) => {
          reportUnexpected(error);
          setFailed(true);
        },
      )
      .finally(() => {
        setPending(false);
      });
  }

  function add(subject: SubjectFields) {
    write(
      (store) => store.addSubject(userId, { termId, fields: subject, targetPercent }),
      (row) => ({
        status: fill(copy.subjects.added, { name: subject.name }),
        focus: row === null ? 'add' : `edit-${row.id}`,
      }),
    );
  }

  function edit(id: string, subject: SubjectFields) {
    write(
      (store) => store.editSubject(userId, id, subject),
      () => ({ status: fill(copy.subjects.saved, { name: subject.name }), focus: `edit-${id}` }),
    );
  }

  function archive(row: SubjectRow, value: boolean) {
    write(
      (store) => store.setArchived(userId, row.id, value),
      () =>
        value
          ? {
              status: fill(copy.subjects.archivedOne, { name: row.name }),
              focus: `restore-${row.id}`,
            }
          : {
              status: fill(copy.subjects.restoredOne, { name: row.name }),
              focus: `edit-${row.id}`,
            },
    );
  }

  function cancel(focus: string) {
    setEditing(null);
    setFailed(false);
    focusNext.current = focus;
  }

  const codesBesides = (id: string | null) =>
    rows.filter((row) => row.id !== id).map((row) => row.code);

  return (
    <div ref={root} className="flex flex-col gap-4">
      <p className="text-ink-2">{fill(copy.subjects.lead, { semester: semesterName })}</p>
      <p role="status" className="sr-only">
        {status}
      </p>
      {active.length === 0 && (
        <p className="text-ink-2">
          {archived.length > 0 ? copy.subjects.none : copy.subjects.noneYet}
        </p>
      )}
      {active.length > 0 && (
        <ul className="flex flex-col gap-2">
          {active.map((row) =>
            editing?.kind === 'edit' && editing.id === row.id ? (
              <li key={row.id}>
                <SubjectForm
                  copy={copy}
                  fields={fields}
                  title={copy.subjects.editTitle}
                  initial={{ name: row.name, code: row.code ?? '', type: row.type }}
                  otherCodes={codesBesides(row.id)}
                  pending={pending}
                  onSave={(subject) => {
                    edit(row.id, subject);
                  }}
                  onCancel={() => {
                    cancel(`edit-${row.id}`);
                  }}
                />
              </li>
            ) : (
              <li
                key={row.id}
                className="flex min-h-12 flex-wrap items-center justify-between gap-3 rounded-16 border border-line px-4 py-2"
              >
                <span className="min-w-0">
                  {row.code !== null && <span className="font-mono text-small">{row.code} </span>}
                  {row.name} <span className="text-small text-ink-2">{fields.types[row.type]}</span>
                </span>
                <span className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    data-focus={`edit-${row.id}`}
                    aria-label={fill(copy.subjects.editNamed, { name: row.name })}
                    onClick={() => {
                      setFailed(false);
                      setEditing({ kind: 'edit', id: row.id });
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

      {editing?.kind === 'add' ? (
        <SubjectForm
          copy={copy}
          fields={fields}
          title={copy.subjects.addTitle}
          initial={{ name: '', code: '', type: 'theory' }}
          otherCodes={codesBesides(null)}
          pending={pending}
          onSave={add}
          onCancel={() => {
            cancel('add');
          }}
        />
      ) : (
        <Button
          variant="secondary"
          data-focus="add"
          onClick={() => {
            setFailed(false);
            setEditing({ kind: 'add' });
          }}
        >
          {copy.subjects.add}
        </Button>
      )}

      {failed && (
        <ErrorNote
          announce
          message={copy.failed}
          code="SYS-900"
          report={{ href: '/help/errors/SYS-900', label: copy.reportProblem }}
        />
      )}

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
