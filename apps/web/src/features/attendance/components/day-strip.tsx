'use client';
import { dayOff, eventsOn, kindsOn, type CollegeDays, type IsoDate } from '@attendo/core';
import { DayMark, dayTint } from '@attendo/ui/components/day-kind';
import { useMotionRootMode } from '@attendo/ui/components/motion-root';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay, formatDayOfMonth, formatWeekdayInitial } from '../../../lib/dates';
import type { ClassesCopy } from './copy';

// The strip of days (spec 8.4, 5.5): each with its weekday's initial and its date, tinted when it
// is off, and below them a dot when it has a mark and one of its own shape for each kind of event
// on it; the chosen one is a filled capsule in the middle, and today has a ring. Native radios, so
// it is one stop for the Tab key and the arrow keys move by a day (Stage 2 clarification g).

export interface DayStripProps {
  copy: ClassesCopy;
  days: readonly IsoDate[];
  chosen: IsoDate;
  today: IsoDate;
  /** The days with a mark. */
  marked: ReadonlySet<IsoDate>;
  /** What is on the days, and which of them are off. */
  calendar: CollegeDays;
  onChoose: (day: IsoDate) => void;
}

export function DayStrip({ copy, days, chosen, today, marked, calendar, onChoose }: DayStripProps) {
  const group = useId();
  const strip = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const motion = useMotionRootMode();
  const place = days.indexOf(chosen);

  const center = useEffectEvent((moving: boolean) => {
    const box = strip.current;
    const day = box?.children[place];
    if (!box || !(day instanceof HTMLElement)) return;
    box.scrollTo({
      left: day.offsetLeft - (box.clientWidth - day.offsetWidth) / 2,
      behavior: moving && motion === 'apple' ? 'smooth' : 'instant',
    });
  });
  useLayoutEffect(() => {
    // The screen opens on its day; only a choice made on it moves the strip.
    center(opened.current);
    opened.current = true;
  }, [place]);
  useEffect(() => {
    // A phone turned on its side has its middle elsewhere.
    const watcher = new ResizeObserver(() => {
      center(false);
    });
    if (strip.current) watcher.observe(strip.current);
    return () => {
      watcher.disconnect();
    };
  }, []);

  return (
    <div
      ref={strip}
      role="radiogroup"
      aria-label={copy.days}
      className="relative -mx-4 -my-2 flex gap-1 overflow-x-auto overscroll-x-contain px-4 py-2 [scrollbar-width:none]"
    >
      {days.map((day) => (
        <Day
          key={day}
          copy={copy}
          group={group}
          day={day}
          chosen={day === chosen}
          today={day === today}
          marked={marked.has(day)}
          calendar={calendar}
          onChoose={onChoose}
        />
      ))}
    </div>
  );
}

/** As many kinds as there is room for beside the mark's dot. The day's name has every event. */
const KINDS_SHOWN = 3;

interface DayProps extends Pick<DayStripProps, 'copy' | 'calendar' | 'onChoose'> {
  group: string;
  day: IsoDate;
  chosen: boolean;
  today: boolean;
  marked: boolean;
}

/** "Mon, 14 Sep, Ganesh Chaturthi, marked", for screen readers. */
function dayName({ copy, day, today, marked, calendar }: DayProps): string {
  const date = formatDay(day);
  const events = eventsOn(calendar.events, day).map(({ title }) => title);
  let name = today ? fill(copy.dayToday, { day: date }) : date;
  if (events.length > 0) name = fill(copy.dayEvents, { day: name, events: events.join(', ') });
  return marked ? fill(copy.dayMarked, { day: name }) : name;
}

function Day(props: DayProps) {
  const { group, day, chosen, today, marked, calendar, onChoose } = props;
  const off = dayOff(day, calendar);
  const look = chosen
    ? 'border-ink bg-ink text-paper'
    : `${today ? 'border-ink' : 'border-transparent'} ${off === null ? '' : dayTint(off)}`;
  return (
    <label
      className={`focus-around relative flex h-[64px] w-[44px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border-2 select-none ${look}`}
    >
      {/* As large as the day it stands for, so a finger finds it for a screen reader too. */}
      <input
        type="radio"
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        name={group}
        aria-label={dayName(props)}
        checked={chosen}
        onChange={() => {
          onChoose(day);
        }}
      />
      <span aria-hidden="true" className="text-caption">
        {formatWeekdayInitial(day)}
      </span>
      <span aria-hidden="true" className="font-display font-bold tabular-nums">
        {formatDayOfMonth(day)}
      </span>
      <span aria-hidden="true" className="flex h-[8px] items-center gap-[2px]">
        {marked && <span className="size-[6px] rounded-full bg-current" />}
        {kindsOn(calendar.events, day)
          .slice(0, KINDS_SHOWN)
          .map((kind) => (
            <DayMark key={kind} kind={kind} className={chosen ? 'text-inherit' : undefined} />
          ))}
      </span>
    </label>
  );
}
