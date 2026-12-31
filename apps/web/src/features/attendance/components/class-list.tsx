'use client';
import type { Mark } from '@attendo/core';
import { CaretRightIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useRef } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import type { ClassRow } from '../class-rows';
import { withDay } from '../../../lib/day-address';
import type { ClassesDay } from '../hooks/use-classes';
import { useFold } from '../hooks/use-fold';
import { useMarkedToast } from '../hooks/use-marked-toast';
import { useTold } from '../hooks/use-told';
import { ClassNote } from './class-note';
import type { ClassesCopy } from './copy';
import { LIST } from './layout';
import { numbersText } from './mark-text';
import { SubjectCard } from './subject-card';

// List mode (spec 8.4): a card for each subject of the day, and the others under "Not on today's
// timetable", which opens. Once a mark is saved a toast offers to undo that very one (ATT-F-030);
// one that couldn't be saved is taken back, and says why on its own card.

export function ClassList({ copy, day }: { copy: ClassesCopy; day: ClassesDay }) {
  const toast = useMarkedToast(copy.marked);
  const [told, tell] = useTold(day);
  const isToday = day.date === day.today;
  // What the student has marked or undone there is in sight (Stage 3 clarification c).
  const [open, toggle] = useFold(
    day.date,
    day.folded.some((row) => row.mark !== null || row.id === told?.row.id),
  );
  // For "Undo", which may be pressed when tomorrow is today.
  const latest = useRef(day);
  useEffect(() => {
    latest.current = day;
  });

  function press(row: ClassRow, next: Mark | null) {
    tell({ subjectId: row.id, date: day.date, undone: false });
    void day.mark(row, next).then((change) => {
      if (change === null) return;
      toast(row.shortName, next, () => {
        latest.current.undo(change);
        tell({ subjectId: row.id, date: change.date, undone: true });
      });
    });
  }

  const cards = (rows: readonly ClassRow[]) => (
    <ul className={LIST}>
      {rows.map((row) => {
        const failure = day.failures.get(row.id);
        return (
          <SubjectCard
            key={row.id}
            copy={copy}
            row={row}
            href={withDay(`/app/classes/${row.id}`, isToday ? null : day.date)}
            date={day.date}
            dayReadOnly={day.block !== null}
            onMark={press}
            note={failure && <ClassNote copy={copy} code={failure} />}
          />
        );
      })}
    </ul>
  );
  return (
    <>
      {cards(day.listed)}
      {day.folded.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={toggle}
            className="flex min-h-12 cursor-pointer items-center gap-2 self-start rounded-6 text-left font-bold"
          >
            <CaretRightIcon
              size={20}
              weight="bold"
              className={`text-ink-2 ${open ? 'rotate-90' : ''}`}
              aria-hidden
            />
            {fill(isToday ? copy.folded.today : copy.folded.otherDay, {
              count: String(day.folded.length),
            })}
          </button>
          {open && cards(day.folded)}
        </>
      )}
      {/* What the mark or its undo did, for a student who can't see the card change. */}
      <div role="status" className="sr-only">
        {told && <p>{numbersText(told.row, told.undone, copy)}</p>}
        {/* An undo may have come back to another day. */}
        {told?.undone && <p>{formatDay(day.date)}</p>}
      </div>
    </>
  );
}
