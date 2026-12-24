'use client';
import { createSummaryMemo, dayBlock, isWeekend, type DayBlock, type IsoDate } from '@attendo/core';
import { useState } from 'react';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useToday } from '../../../lib/use-today';
import { useStudent } from '../../academics';
import { classRows, type ClassRow } from '../class-rows';
import type { MarkChange } from '../term-marks';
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
  mark: (subjectId: string, change: MarkChange) => void;
  /** The last press that saved nothing, if its subject hasn't been marked since. */
  failure: { subjectId: string; code: MarkError } | null;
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
  const { shown, mark, failure } = marking;
  if (shown === null || today === null) return { state: 'loading' };
  if (shown.subjects.length === 0) return { state: 'noSubjects' };
  const { timezone } = college;
  return {
    state: 'ready',
    day: {
      date: today,
      weekend: isWeekend(today, college.weekendDays),
      block: dayBlock({ date: today, today, termStartsOn: term.startsOn }),
      rows: classRows(shown, { date: today, shortNames: college.shortNames, summaryOf }),
      mark(subjectId, change) {
        mark({ subjectId, date: today, timezone }, change);
      },
      failure:
        failure?.target.date === today
          ? { subjectId: failure.target.subjectId, code: failure.code }
          : null,
    },
  };
}
