'use client';
import { createSummaryMemo, type IsoDate, type Mark } from '@attendo/core';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useStudent, type SubjectRow } from '../../academics';
import { subjectNumbers, type SubjectNumbers } from '../class-rows';
import { dropHandedOver, handedOver } from '../handed-over';
import { useMarking, type MarkError } from './use-marking';

async function loadReader() {
  const { watchSubjectMarks } = await import('../mark-store');
  return watchSubjectMarks;
}

/** A day of the history (spec 8.4). */
export interface HistoryDay {
  date: IsoDate;
  /** Null only for a day whose mark was just cleared. */
  mark: Mark | null;
}

export interface SubjectAttendance {
  subject: SubjectRow;
  numbers: SubjectNumbers;
  /** The marked days, newest first. */
  days: readonly HistoryDay[];
  /** The college's. */
  minAttendancePercent: number;
  /** Makes a day's mark this one; null for none. Gives why nothing was saved; null once it is. */
  mark: (date: IsoDate, mark: Mark | null) => Promise<MarkError | null>;
  /** The days whose last press saved nothing, and why. */
  failures: ReadonlyMap<IsoDate, MarkError>;
}

/** A subject's page (spec 8.4) in one of its 9.12 states. */
export type SubjectView =
  | { state: 'loading' }
  | { state: 'failed'; retry: () => void }
  | { state: 'notFound' }
  | { state: 'ready'; value: SubjectAttendance };

/**
 * The subject that the address names, with its numbers and every mark, from this device as they
 * change (4.4.4). The ID comes from the address itself, not from the page's own parameters: one
 * kept copy of the page serves every subject without a connection (Stage 2 D3).
 */
export function useSubject(): SubjectView {
  const id = usePathname().split('/').at(-1) ?? '';
  const academic = useStudent();
  const device = useDeviceData(loadReader, id, handedOver);
  useEffect(dropHandedOver, []);
  const marking = useMarking(device.state === 'ready' ? device.value : null);
  const [summaryOf] = useState(createSummaryMemo);

  if (academic.state !== 'ready') return academic;
  if (device.state !== 'ready') return device;
  const { shown } = marking;
  if (shown === null) return { state: 'loading' };
  const { college } = academic.value;
  const subject = shown.subjects.at(0);
  // Settings › Academics lets go of the college's rules until the semester is chosen again.
  if (college === null || subject === undefined) return { state: 'notFound' };
  const { shortNames, timezone, minAttendancePercent } = college;
  // "Restore it" is over once it is.
  const failures = marking.failures.filter(
    ({ code }) => code !== 'ATT-302' || subject.archived_at !== null,
  );
  return {
    state: 'ready',
    value: {
      subject,
      numbers: subjectNumbers(subject, shown.marks, { shortNames, summaryOf }),
      days: shown.marks
        .map(({ date, status, sessions }) => ({ date, mark: { status, sessions } }))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
      minAttendancePercent,
      mark: (date, mark) => marking.mark({ subjectId: subject.id, date, timezone }, mark),
      failures: new Map(failures.map(({ target, code }) => [target.date, code])),
    },
  };
}
