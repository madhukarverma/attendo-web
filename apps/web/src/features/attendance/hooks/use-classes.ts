'use client';
import {
  createSummaryMemo,
  dayBlock,
  isWeekend,
  type DayBlock,
  type IsoDate,
  type Mark,
} from '@attendo/core';
import { useState } from 'react';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useToday } from '../../../lib/use-today';
import { useStudent } from '../../academics';
import { classRows, type ClassRow } from '../class-rows';
import { useMarking, type MarkError } from './use-marking';

async function loadReader() {
  const { watchTermMarks } = await import('../mark-store');
  return watchTermMarks;
}

interface ClassesDay {
  date: IsoDate;
  weekend: boolean;
  /** Why the day can't be marked (ATT-F-012); null when it can. */
  block: DayBlock | null;
  rows: ClassRow[];
  /** Makes the row's mark for the day this one; null for none. */
  mark: (row: ClassRow, mark: Mark | null) => void;
  /** Why a subject's last press saved nothing, by its ID. */
  failures: ReadonlyMap<string, MarkError>;
}

/** The Classes screen (spec 8.4) in one of its 9.12 states. */
export type ClassesView =
  | { state: 'loading' }
  | { state: 'failed'; retry: () => void }
  | { state: 'noSubjects' }
  | { state: 'ready'; day: ClassesDay };

/**
 * What the Classes screen shows today: the term and the college from the shared data (Stage 2
 * clarification t), and the subjects with their marks from this device, as they change (4.4.4).
 */
export function useClasses(): ClassesView {
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const term = student?.term ?? null;
  const device = useDeviceData(loadReader, term?.id ?? null);
  const marking = useMarking(device.state === 'ready' ? device.value : null);
  const today = useToday(college?.timezone ?? null);
  const [summaryOf] = useState(createSummaryMemo);

  if (academic.state !== 'ready') return academic;
  // Settings › Academics lets go of the semester when the college changes.
  if (college === null || term === null) return { state: 'noSubjects' };
  if (device.state !== 'ready') return device;
  const { shown, mark } = marking;
  if (shown === null || today === null) return { state: 'loading' };
  const failures = marking.failures.filter(({ target }) => target.date === today);
  const rows = classRows(shown, {
    date: today,
    shortNames: college.shortNames,
    summaryOf,
    refused: failures.filter(({ code }) => code === 'ATT-302').map(({ target }) => target.row),
  });
  if (rows.length === 0) return { state: 'noSubjects' };
  const { timezone } = college;
  return {
    state: 'ready',
    day: {
      date: today,
      weekend: isWeekend(today, college.weekendDays),
      block: dayBlock({ date: today, today, termStartsOn: term.startsOn }),
      rows,
      mark(row, next) {
        mark({ subjectId: row.id, date: today, timezone, row }, next);
      },
      failures: new Map(failures.map(({ target, code }) => [target.subjectId, code])),
    },
  };
}
