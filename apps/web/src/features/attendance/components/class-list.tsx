'use client';
import type { Mark } from '@attendo/core';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../../../lib/toasts';
import type { ClassRow } from '../class-rows';
import type { ClassesDay } from '../hooks/use-classes';
import { ClassNote } from './class-note';
import type { ClassesCopy } from './copy';
import { LIST } from './layout';
import { markedText, numbersText } from './mark-text';
import { SubjectCard } from './subject-card';

// List mode (spec 8.4): a card for each subject. Once a mark is saved a toast offers to undo that
// very one (ATT-F-030); one that couldn't be saved is taken back, and says why on its own card.

export function ClassList({ copy, day }: { copy: ClassesCopy; day: ClassesDay }) {
  const toast = useToast('marked');
  const [told, setTold] = useState<{ id: string; undone: boolean } | null>(null);
  const changed = day.rows.find((row) => row.id === told?.id);
  // For "Undo", which may be pressed when tomorrow is today.
  const latest = useRef(day);
  useEffect(() => {
    latest.current = day;
  });

  function press(row: ClassRow, next: Mark | null) {
    setTold({ id: row.id, undone: false });
    void day.mark(row, next).then((change) => {
      if (change === null) return;
      toast(markedText(row.shortName, next, copy.marked), {
        label: copy.marked.undo,
        onClick() {
          latest.current.undo(change);
          setTold({ id: row.id, undone: true });
        },
      });
    });
  }

  return (
    <>
      <ul className={LIST}>
        {day.rows.map((row) => {
          const failure = day.failures.get(row.id);
          return (
            <SubjectCard
              key={row.id}
              copy={copy}
              row={row}
              date={day.date}
              dayReadOnly={day.block !== null}
              onMark={press}
              note={failure && <ClassNote copy={copy} code={failure} />}
            />
          );
        })}
      </ul>
      {/* What the mark or its undo did, for a student who can't see the card change. */}
      <p role="status" className="sr-only">
        {changed && numbersText(changed, told?.undone === true, copy)}
      </p>
    </>
  );
}
