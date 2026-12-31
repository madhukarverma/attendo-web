'use client';
import {
  SWIPE_MARKS,
  swipeCommit,
  swipedBy,
  swipeLean,
  type IsoDate,
  type SwipeDirection,
} from '@attendo/core';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { IconButton, type IconButtonProps } from '@attendo/ui/components/icon-button';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { SwipeStack } from '@attendo/ui/components/swipe-stack';
import {
  ArrowUUpLeftIcon,
  CheckIcon,
  ChecksIcon,
  MinusIcon,
  XIcon,
} from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import type { ClassRow } from '../class-rows';
import type { ClassesDay } from '../hooks/use-classes';
import { useSwipeKeys } from '../hooks/use-swipe-keys';
import { useTold } from '../hooks/use-told';
import { ClassNote } from './class-note';
import type { ClassesCopy } from './copy';
import { STACK, SWIPE } from './layout';
import { classTimesText, lineText, numbersText, percentText, toneText } from './mark-text';
import { ToneChip } from './tone-chip';

// Swipe mode (ATT-F-020): the day's unmarked subjects as a stack of cards, those on its timetable
// in class order, or else all of them, A to Z (Stage 3 D3). A swipe, the buttons under it and the
// arrow keys mark the one in front; "Undo" and Ctrl+Z take back the visit's last change, in
// whichever view it was made (ATT-F-030). It is a chunk of its own, with Motion (PERF-N-007), so
// only a student who opens it loads it.

export function Swipe({ copy, day }: { copy: ClassesCopy; day: ClassesDay }) {
  const { date, block, lastChange } = day;
  const [told, tell] = useTold(day);
  const [kept, setKept] = useState<{ id: string; date: IsoDate } | null>(null);
  const subjects = day.stack.filter((row) => !row.archived);
  const waiting = subjects.filter((row) => row.mark === null);
  const front =
    waiting.find((row) => row.id === kept?.id && kept.date === date) ?? waiting.at(0) ?? null;
  // It stays in front until it is marked, also when one before it comes back.
  if (front !== null && (front.id !== kept?.id || kept.date !== date)) {
    setKept({ id: front.id, date });
  }
  const canMark = front !== null && block === null;

  // Both say whether there was something to do.
  function swipe(direction: SwipeDirection): boolean {
    if (!canMark) return false;
    tell({ subjectId: front.id, date, undone: false });
    void day.mark(front, SWIPE_MARKS[direction]);
    return true;
  }
  function undo(): boolean {
    if (lastChange === null) return false;
    tell({ subjectId: lastChange.subjectId, date: lastChange.date, undone: true });
    // What was undone lies on top, if it is unmarked again.
    if (lastChange.previous === null) setKept({ id: lastChange.subjectId, date: lastChange.date });
    day.undo(lastChange);
    return true;
  }
  useSwipeKeys((action) => (action === 'undo' ? undo() : swipe(action)));

  const { stamps, allMarked } = copy.swipe;
  const onTimetable = subjects.some((row) => row.classes.length > 0);
  const dayText = formatDay(date);
  return (
    <div className={SWIPE}>
      {day.rows.map((row) => {
        const failure = day.failures.get(row.id);
        return (
          failure && <ClassNote key={row.id} copy={copy} code={failure} subject={row.shortName} />
        );
      })}
      <SwipeStack
        // Another day has its own cards: none flies in or off.
        key={date}
        className={STACK}
        cards={subjects.map((row) => ({
          id: row.id,
          gone: row.mark && swipedBy(row.mark),
          content: <Subject copy={copy} row={row} />,
        }))}
        front={front?.id ?? null}
        stamps={stamps}
        lean={swipeLean}
        decide={swipeCommit}
        onSwipe={(_id, direction) => {
          swipe(direction);
        }}
        readOnly={block !== null}
      >
        {front === null && (
          <EmptyState
            headingLevel={2}
            className="self-center p-4 [&>.ui-empty\_\_art]:hidden tall:[&>.ui-empty\_\_art]:block"
            illustration={<MovingMascot kind="phosphate" />}
            title={allMarked.title}
            text={fill(onTimetable ? allMarked.classes : allMarked.text, { day: dayText })}
          />
        )}
      </SwipeStack>
      {/* What the mark or its undo did, since its card has gone, and which one comes next. */}
      <div
        role="status"
        className="min-h-[1.25rem] text-center text-small text-ink-2 [@media(height<41rem)]:sr-only"
      >
        {told && (
          <>
            <p>{numbersText(told.row, told.undone, copy)}</p>
            {/* An undo may have come back to another day. */}
            {told.undone && <p className="sr-only">{dayText}</p>}
            <p className="sr-only">
              {front ? fill(copy.swipe.next, { name: front.shortName }) : allMarked.title}
            </p>
          </>
        )}
      </div>
      {/* In sight above the navigation on a screen that is too low for the card and them. */}
      <div className="sticky bottom-[calc(var(--ui-nav-clearance)-var(--space-4)+var(--ui-toast-room))] z-[2] flex bg-paper pt-2 pb-4">
        <RoundButton
          className="w-1/5"
          label={copy.marked.undo}
          icon={<ArrowUUpLeftIcon size={24} weight="bold" />}
          aria-keyshortcuts="Control+Z Meta+Z"
          aria-disabled={lastChange === null}
          onClick={undo}
        />
        <div
          role="group"
          aria-label={front ? fill(copy.marksOf, { name: front.shortName, day: dayText }) : dayText}
          className="grid grow grid-cols-4"
        >
          <RoundButton
            label={copy.statuses.absent}
            icon={<XIcon size={24} weight="bold" />}
            aria-keyshortcuts="ArrowLeft"
            aria-disabled={!canMark}
            onClick={() => {
              swipe('left');
            }}
          />
          <RoundButton
            label={copy.statuses.cancelled}
            icon={<MinusIcon size={24} weight="bold" />}
            aria-keyshortcuts="ArrowDown"
            aria-disabled={!canMark}
            onClick={() => {
              swipe('down');
            }}
          />
          <RoundButton
            label={copy.statuses.present}
            variant="primary"
            icon={<CheckIcon size={24} weight="bold" />}
            aria-keyshortcuts="ArrowRight"
            aria-disabled={!canMark}
            onClick={() => {
              swipe('right');
            }}
          />
          <RoundButton
            label={copy.swipe.presentTwice}
            text={copy.double}
            icon={<ChecksIcon size={24} weight="bold" />}
            aria-keyshortcuts="ArrowUp"
            aria-disabled={!canMark}
            onClick={() => {
              swipe('up');
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** What a card says of its subject: the same as its row in the list, without the buttons. */
function Subject({ copy, row }: { copy: ClassesCopy; row: ClassRow }) {
  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 tall:grid-rows-[auto_minmax(0,1fr)_auto]">
      <div className="tall:col-span-2">
        <h2 className="truncate font-display text-h2">{row.shortName}</h2>
        <p className="line-clamp-2 text-small text-ink-2">{row.name}</p>
        {row.classes.length > 0 && (
          <p className="text-small">{classTimesText(row.classes, copy)}</p>
        )}
      </div>
      <p className="font-display text-h2 tabular-nums tall:col-span-2 tall:self-center tall:text-number-xl">
        {percentText(row)}
      </p>
      <div className="col-span-2 flex flex-wrap items-center gap-2 self-end">
        <ToneChip tone={row.tone}>{toneText(row, copy.tones)}</ToneChip>
        <p className="text-small">{lineText(row, copy.lines)}</p>
      </div>
    </div>
  );
}

/** One of the round buttons, with its name below: a press on that counts too. */
function RoundButton({
  text,
  className,
  ...button
}: IconButtonProps & {
  /** The name to show, where the whole one is too long. */
  text?: string;
}) {
  return (
    <div className={`flex flex-col items-center gap-1 ${className ?? ''}`}>
      <IconButton
        variant="secondary"
        {...button}
        className="before:absolute before:inset-x-[-6px] before:top-0 before:bottom-[-24px]"
      />
      <span
        aria-hidden="true"
        className={`text-caption ${button['aria-disabled'] ? 'text-ink-3' : ''}`}
      >
        {text ?? button.label}
      </span>
    </div>
  );
}
