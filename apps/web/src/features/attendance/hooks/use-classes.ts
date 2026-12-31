'use client';
import {
  createSummaryMemo,
  dayBlock,
  dayPlan,
  dropUndo,
  recordUndo,
  returnUndo,
  type CollegeDays,
  type DayBlock,
  type IsoDate,
  type Mark,
  type UndoEntry,
  type UndoHistory,
} from '@attendo/core';
import { useEffect, useState } from 'react';
import type { AddSubjectProps } from '../../academics';
import { useDaysSoFar } from '../../calendar';
import { dayRows, type ClassRow, type DayRows } from '../class-rows';
import { handOver } from '../handed-over';
import type { MarkTarget } from '../mark-store';
import { withMark, type MarkPlace, type TermMarks } from '../term-marks';
import { useChosenDay, type ChosenDay } from './use-chosen-day';
import { useMarking, type MarkError } from './use-marking';
import { useTermMarks } from './use-term-marks';

/** A press on a card: its subject as the student saw it, which stays if it is archived (ATT-302). */
interface ClassTarget extends MarkTarget {
  row: ClassRow;
}

/** A change of this visit to the screen, for its undo (ATT-F-030). */
interface ClassChange extends UndoEntry {
  /** The subject as the change left it: what stays if its undo finds it archived (ATT-302). */
  row: ClassRow;
}

export interface ClassesDay extends ChosenDay, DayRows {
  date: IsoDate;
  today: IsoDate;
  /** What is on the days, and which of them are off (5.5). */
  calendar: CollegeDays;
  /** The days with a mark. */
  marked: ReadonlySet<IsoDate>;
  /** Why the day can't be marked (ATT-F-012); null when it can. */
  block: DayBlock | null;
  /** Listed or folded. */
  rows: ClassRow[];
  /** What Swipe asks about (Stage 3 D3): the listed ones, and any folded one that an undo has left
   * without a mark. */
  stack: ClassRow[];
  /** Makes the row's mark for the day this one; null for none. Gives the change once it is saved,
   * and null when nothing was. */
  mark: (row: ClassRow, mark: Mark | null) => Promise<ClassChange | null>;
  /** The visit's last change, however it was made: the next to undo. Null for none. */
  lastChange: ClassChange | null;
  /** Gives a change's day back what it held before, and shows that day (ATT-F-030). */
  undo: (change: ClassChange) => void;
  /** Why a subject's last press saved nothing, by its ID. */
  failures: ReadonlyMap<string, MarkError>;
}

/** The Classes screen (spec 8.4) in one of its 9.12 states. */
export type ClassesView =
  | { state: 'loading' }
  | { state: 'failed'; retry: () => void }
  | { state: 'noSubjects' }
  | { state: 'ready'; day: ClassesDay; adding: Omit<AddSubjectProps, 'copy'> };

/** What the Classes screen shows for a day: today, or the one in the address (`?date=`). */
export function useClasses(): ClassesView {
  const student = useTermMarks();
  const {
    term = null,
    college = null,
    marks = null,
  } = (student.state === 'ready' ? student.value : null) ?? {};
  const marking = useMarking<ClassTarget>(marks);
  const calendar = useDaysSoFar();
  const today = calendar?.today ?? null;
  const { date, days, choose } = useChosenDay(term, today, calendar?.days.events ?? []);
  const [summaryOf] = useState(createSummaryMemo);
  const [history, setHistory] = useState<UndoHistory<ClassChange>>([]);
  const [broughtBack, setBroughtBack] = useState<readonly MarkPlace[]>([]);
  const { shown } = marking;
  useEffect(() => handOver(shown), [shown]);

  if (student.state !== 'ready') return student;
  if (term === null || college === null) return { state: 'noSubjects' };
  // The timetable is on the device too: with it at once, no card changes its place.
  if (shown === null || calendar === null || today === null || date === null) {
    return { state: 'loading' };
  }
  const failures = marking.failures.filter(({ target }) => target.date === date);
  const { courses, timezone } = college;
  const refused = failures.filter(({ code }) => code === 'ATT-302').map(({ target }) => target.row);
  const { classes } = dayPlan(date, calendar.days);
  const rowsOf = (all: TermMarks) => {
    const { listed, folded } = dayRows(all, { date, classes, courses, summaryOf, refused });
    return { listed, folded, rows: [...listed, ...folded] };
  };
  const { listed, folded, rows } = rowsOf(shown);
  if (rows.length === 0) return { state: 'noSubjects' };
  return {
    state: 'ready',
    day: {
      date,
      today,
      days,
      calendar: calendar.days,
      marked: new Set(shown.marks.map((one) => one.date)),
      choose,
      block: dayBlock({ date, today, termStartsOn: term.startsOn }),
      listed,
      folded,
      rows,
      stack: [
        ...listed,
        ...folded.filter(({ id }) =>
          broughtBack.some((place) => place.subjectId === id && place.date === date),
        ),
      ],
      async mark(row, next) {
        const place = { subjectId: row.id, date };
        const marked = rowsOf(withMark(shown, place, next)).rows.find(({ id }) => id === row.id);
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
        if (previous === null) setBroughtBack((all) => [...all, place]);
        setHistory((all) => dropUndo(all, change));
        void marking.mark({ ...place, timezone }, previous).then((failure) => {
          // The next undo tries it again, unless its subject is archived.
          if (failure === 'SYS-900') setHistory((all) => returnUndo(all, change, left));
        });
      },
      failures: new Map(failures.map(({ target, code }) => [target.subjectId, code])),
    },
    adding: { term, courses, minAttendancePercent: college.minAttendancePercent },
  };
}
