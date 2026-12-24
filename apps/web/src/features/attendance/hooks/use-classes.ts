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
import { useChosenDay, type ChosenDay } from './use-chosen-day';
import { useMarking, type MarkError } from './use-marking';

async function loadReader() {
  const { watchTermMarks } = await import('../mark-store');
  return watchTermMarks;
}

export interface ClassesDay extends ChosenDay {
  date: IsoDate;
  today: IsoDate;
  /** The days with a mark. */
  marked: ReadonlySet<IsoDate>;
  /** Today is one, and it is the day shown. */
  weekend: boolean;
  /** Why the day can't be marked (ATT-F-012); null when it can. */
  block: DayBlock | null;
  rows: ClassRow[];
  /** Makes the row's mark for the day this one; null for none. Gives whether it was saved. */
  mark: (row: ClassRow, mark: Mark | null) => Promise<boolean>;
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
 * What the Classes screen shows for a day, today or the one in the address (`?date=`): the term
 * and the college from the shared data (Stage 2 clarification t), and the subjects with their
 * marks from this device, as they change (4.4.4).
 */
export function useClasses(): ClassesView {
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const term = student?.term ?? null;
  const device = useDeviceData(loadReader, term?.id ?? null);
  const marking = useMarking(device.state === 'ready' ? device.value : null);
  const today = useToday(college?.timezone ?? null);
  const { date, days, choose } = useChosenDay(term, today);
  const [summaryOf] = useState(createSummaryMemo);

  if (academic.state !== 'ready') return academic;
  // Settings › Academics lets go of the semester when the college changes.
  if (college === null || term === null) return { state: 'noSubjects' };
  if (device.state !== 'ready') return device;
  const { shown, mark } = marking;
  if (shown === null || today === null || date === null) return { state: 'loading' };
  const failures = marking.failures.filter(({ target }) => target.date === date);
  const rows = classRows(shown, {
    date,
    shortNames: college.shortNames,
    summaryOf,
    refused: failures.filter(({ code }) => code === 'ATT-302').map(({ target }) => target.row),
  });
  if (rows.length === 0) return { state: 'noSubjects' };
  const { timezone } = college;
  return {
    state: 'ready',
    day: {
      date,
      today,
      days,
      marked: new Set(shown.marks.map((one) => one.date)),
      choose,
      weekend: date === today && isWeekend(today, college.weekendDays),
      block: dayBlock({ date, today, termStartsOn: term.startsOn }),
      rows,
      mark: (row, next) => mark({ subjectId: row.id, date, timezone, row }, next),
      failures: new Map(failures.map(({ target, code }) => [target.subjectId, code])),
    },
  };
}
