'use client';
import type { IsoDate, Mark } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { useMotionRootMode } from '@attendo/ui/components/motion-root';
import { CaretRightIcon, CheckIcon, MinusIcon, XIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { formatDay, formatMonth } from '../../../lib/dates';
import type { MarkError } from '../hooks/use-marking';
import type { HistoryDay, SubjectAttendance } from '../hooks/use-subject';
import { ClassNote } from './class-note';
import type { SubjectCopy } from './copy';
import { MarkControls } from './mark-controls';
import { markText } from './mark-text';

// A subject's marks (spec 8.4), newest first and month by month, 50 to begin with (PERF-N-009). A
// day opens in its place, one at a time, with what marks it. It stays there while it is open, also
// when it is cleared, so that its buttons don't go from under a finger.

const PAGE = 50;

/** The days with this one among them, also when it has no mark. */
function withDayOf(days: readonly HistoryDay[], date: IsoDate): readonly HistoryDay[] {
  if (days.some((day) => day.date === date)) return days;
  return [
    ...days.filter((day) => day.date > date),
    { date, mark: null },
    ...days.filter((day) => day.date < date),
  ];
}

/** A day's place in the list, while it is there. */
function itemOf(list: HTMLElement | null, date: IsoDate): HTMLElement | null {
  return list?.querySelector(`time[datetime="${date}"]`)?.closest('li') ?? null;
}

export interface MarkHistoryProps {
  copy: SubjectCopy;
  /** The subject's short name. */
  name: string;
  days: readonly HistoryDay[];
  /** For an archived subject. */
  readOnly: boolean;
  /** Why a day's last press saved nothing. */
  failures: SubjectAttendance['failures'];
  /** What a press makes of a day's mark; null for none. */
  onMark: (day: HistoryDay, mark: Mark | null) => void;
}

export function MarkHistory({ copy, name, days, readOnly, failures, onMark }: MarkHistoryProps) {
  const [opened, setOpened] = useState<IsoDate | null>(null);
  /** The last day shown, null once all are: a newer one that arrives pushes none out. */
  const [oldest, setOldest] = useState(() => days.at(PAGE - 1)?.date ?? null);
  /** The first day that "Show more" brought. */
  const [brought, setBrought] = useState<IsoDate | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** The day that has the focus. */
  const focused = useRef<IsoDate | null>(null);
  const titleId = useId();

  // The focus goes on there, since "Show more" may have gone.
  useEffect(() => {
    if (brought !== null) itemOf(list.current, brought)?.focus();
  }, [brought]);
  // An archive, on another device, takes every day's button away, maybe from under the focus.
  useEffect(() => {
    if (!readOnly || focused.current === null) return;
    (itemOf(list.current, focused.current) ?? title.current)?.focus();
  }, [readOnly]);

  const open = readOnly ? null : opened;
  let listed = days;
  for (const date of [...failures.keys(), ...(open === null ? [] : [open])]) {
    listed = withDayOf(listed, date);
  }
  const shown = oldest === null ? listed : listed.filter((day) => day.date >= oldest);
  const rest = listed.slice(shown.length);
  const months = new Map<string, HistoryDay[]>();
  for (const day of shown) {
    const month = formatMonth(day.date);
    months.set(month, [...(months.get(month) ?? []), day]);
  }

  return (
    <section aria-labelledby={titleId} className="@container flex flex-col gap-4">
      <h2
        ref={title}
        id={titleId}
        tabIndex={-1}
        className="font-display text-h2 focus:outline-none"
      >
        {copy.history.title}
      </h2>
      {listed.length === 0 && <p className="text-ink-2">{copy.history.none}</p>}
      <div
        ref={list}
        role="presentation"
        className="flex flex-col gap-4 empty:hidden"
        onFocus={({ target }) => {
          focused.current = target.closest('li')?.querySelector('time')?.dateTime ?? null;
        }}
        onBlur={() => {
          focused.current = null;
        }}
      >
        {[...months].map(([month, ofMonth]) => (
          <div key={month}>
            <h3 className="text-small font-semibold text-ink-2">{month}</h3>
            <ul className="divide-y divide-line">
              {ofMonth.map((day) => (
                <Day
                  key={day.date}
                  copy={copy}
                  name={name}
                  day={day}
                  open={day.date === open}
                  onToggle={
                    readOnly
                      ? undefined
                      : () => {
                          setOpened(day.date === open ? null : day.date);
                          // Closed without a mark, it leaves the list.
                          if (day.date === open && day.mark === null) title.current?.focus();
                        }
                  }
                  onMark={(mark) => {
                    onMark(day, mark);
                  }}
                  failure={failures.get(day.date)}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
      {rest.length > 0 && (
        <Button
          variant="secondary"
          className="self-center"
          onClick={() => {
            setBrought(rest.at(0)?.date ?? null);
            setOldest(rest.at(PAGE - 1)?.date ?? null);
          }}
        >
          {copy.history.more}
        </Button>
      )}
    </section>
  );
}

const LOOKS = {
  present: { icon: CheckIcon, colour: 'text-ok' },
  absent: { icon: XIcon, colour: 'text-bad' },
  cancelled: { icon: MinusIcon, colour: 'text-ink-2' },
} as const;

function DayMark({ copy, mark }: { copy: SubjectCopy; mark: Mark | null }) {
  if (mark === null) return <span className="text-ink-2">{copy.history.notMarked}</span>;
  const { icon: Icon, colour } = LOOKS[mark.status];
  return (
    <span className="flex items-center gap-2">
      <Icon size={20} weight="bold" className={colour} aria-hidden />
      {markText(mark, copy)}
    </span>
  );
}

interface DayProps {
  copy: SubjectCopy;
  name: string;
  day: HistoryDay;
  open: boolean;
  /** Without it the day can't be opened. */
  onToggle: (() => void) | undefined;
  onMark: (mark: Mark | null) => void;
  failure: MarkError | undefined;
}

function Day({ copy, name, day, open, onToggle, onMark, failure }: DayProps) {
  const { date, mark } = day;
  const item = useRef<HTMLLIElement>(null);
  const motion = useMotionRootMode();
  const showAll = useEffectEvent(() => {
    const behavior = motion === 'apple' ? 'smooth' : 'instant';
    item.current?.scrollIntoView({ block: 'nearest', behavior });
  });
  useEffect(() => {
    if (open) showAll();
  }, [open]);
  const time = <time dateTime={date}>{formatDay(date)}</time>;
  return (
    <li
      ref={item}
      tabIndex={-1}
      // Its buttons come above the navigation, and above the toast that a press on them shows.
      className={`grid scroll-mb-[calc(var(--ui-nav-clearance)+4rem)] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 @2xl:grid-cols-[minmax(0,1fr)_auto_20rem] ${open ? 'pb-3 @2xl:pb-0' : ''}`}
    >
      {onToggle ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-6 text-left ${open ? '' : 'col-span-full'}`}
        >
          <CaretRightIcon
            size={20}
            weight="bold"
            className={`text-ink-2 ${open ? 'rotate-90' : ''}`}
            aria-hidden
          />
          <span className="grow">{time}</span>
          {!open && <DayMark copy={copy} mark={mark} />}
        </button>
      ) : (
        <p className="col-span-full flex min-h-12 items-center justify-between gap-2">
          {time}
          <DayMark copy={copy} mark={mark} />
        </p>
      )}
      {open && (
        <MarkControls
          copy={copy}
          name={name}
          date={date}
          mark={mark}
          readOnly={false}
          onMark={onMark}
        />
      )}
      {failure && (
        <div className="col-span-full py-3">
          <ClassNote copy={copy} code={failure} />
        </div>
      )}
    </li>
  );
}
