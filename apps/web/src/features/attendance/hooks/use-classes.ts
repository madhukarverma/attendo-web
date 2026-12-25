'use client';
import {
  createSummaryMemo,
  dayBlock,
  dropUndo,
  isWeekend,
  recordUndo,
  returnUndo,
  type DayBlock,
  type IsoDate,
  type Mark,
  type UndoEntry,
  type UndoHistory,
} from '@attendo/core';
import { useState } from 'react';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useToday } from '../../../lib/use-today';
import { useStudent } from '../../academics';
import { classRows, type ClassRow } from '../class-rows';
import { handOver } from '../handed-over';
import type { MarkTarget } from '../mark-store';
import { withMark, type TermMarks } from '../term-marks';
import { useChosenDay, type ChosenDay } from './use-chosen-day';
import { useMarking, type MarkError } from './use-marking';

async function loadReader() {
  const { watchTermMarks } = await import('../mark-store');
  return watchTermMarks;
}

/** A press on a card: its subject as the student saw it, which stays if it is archived (ATT-302). */
interface ClassTarget extends MarkTarget {
  row: ClassRow;
}

/** A change of this visit to the screen, for its undo (ATT-F-030). */
interface ClassChange extends UndoEntry {
  /** The subject as the change left it: what stays if its undo finds it archived (ATT-302). */
  row: ClassRow;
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
  /** Makes the row's mark for the day this one; null for none. Gives the change once it is saved,
   * and null when nothing was. */
  mark: (row: ClassRow, mark: Mark | null) => Promise<ClassChange | null>;
  /** The visit's last change, however it was made: the next to undo. Null for none. */
  lastChange: ClassChange | null;
  /** Gives a change's day back what it held before, and shows that day (ATT-F-030). */
  undo: (change: ClassChange) => void;
  /** Why a subject's last press saved nothing, by its ID. */
  failures: ReadonlyMap<string, MarkError>;
  /** The subject's page is about to open: it starts from what is shown here (MOT-U-010). */
  open: (row: ClassRow) => void;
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
  const marking = useMarking<ClassTarget>(device.state === 'ready' ? device.value : null);
  const today = useToday(college?.timezone ?? null);
  const { date, days, choose } = useChosenDay(term, today);
  const [summaryOf] = useState(createSummaryMemo);
  const [history, setHistory] = useState<UndoHistory<ClassChange>>([]);

  if (academic.state !== 'ready') return academic;
  // Settings › Academics lets go of the semester when the college changes.
  if (college === null || term === null) return { state: 'noSubjects' };
  if (device.state !== 'ready') return device;
  const { shown } = marking;
  if (shown === null || today === null || date === null) return { state: 'loading' };
  const failures = marking.failures.filter(({ target }) => target.date === date);
  const { shortNames, timezone } = college;
  const refused = failures.filter(({ code }) => code === 'ATT-302').map(({ target }) => target.row);
  const rowsOf = (marks: TermMarks) => classRows(marks, { date, shortNames, summaryOf, refused });
  const rows = rowsOf(shown);
  if (rows.length === 0) return { state: 'noSubjects' };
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
      async mark(row, next) {
        const place = { subjectId: row.id, date };
        const marked = rowsOf(withMark(shown, place, next)).find(({ id }) => id === row.id);
        const change = { ...place, previous: row.mark, row: marked ?? row };
        setHistory((all) => recordUndo(all, change));
        if ((await marking.mark({ ...place, timezone, row }, next)) === null) return change;
        setHistory((all) => dropUndo(all, change));
        return null;
      },
      lastChange: history.at(-1) ?? null,
      undo(change) {
        const { previous, ...place } = change;
        const left = dropUndo(history, change);
        choose(place.date);
        setHistory((all) => dropUndo(all, change));
        void marking.mark({ ...place, timezone }, previous).then((failure) => {
          // The next undo tries it again, unless its subject is archived.
          if (failure === 'SYS-900') setHistory((all) => returnUndo(all, change, left));
        });
      },
      failures: new Map(failures.map(({ target, code }) => [target.subjectId, code])),
      open(row) {
        const subject = shown.subjects.find(({ id }) => id === row.id);
        if (subject === undefined) return;
        const marks = shown.marks.filter((mark) => mark.subject_id === row.id);
        handOver({ subjects: [subject], marks });
      },
    },
  };
}
