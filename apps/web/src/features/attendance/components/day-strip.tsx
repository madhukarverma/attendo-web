'use client';
import type { IsoDate } from '@attendo/core';
import { useMotionRootMode } from '@attendo/ui/components/motion-root';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay, formatDayOfMonth, formatWeekdayInitial } from '../../../lib/dates';
import type { ClassesCopy } from './copy';

// The strip of days (spec 8.4, 5.5): each with its weekday's initial, its date and a dot when it
// has a mark; the chosen one is a filled capsule in the middle, and today has a ring. Native
// radios, so it is one stop for the Tab key and the arrow keys move by a day (Stage 2
// clarification g).

export interface DayStripProps {
  copy: ClassesCopy;
  days: readonly IsoDate[];
  chosen: IsoDate;
  today: IsoDate;
  /** The days with a mark. */
  marked: ReadonlySet<IsoDate>;
  onChoose: (day: IsoDate) => void;
}

export function DayStrip({ copy, days, chosen, today, marked, onChoose }: DayStripProps) {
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
          onChoose={onChoose}
        />
      ))}
    </div>
  );
}

interface DayProps {
  copy: ClassesCopy;
  group: string;
  day: IsoDate;
  chosen: boolean;
  today: boolean;
  marked: boolean;
  onChoose: (day: IsoDate) => void;
}

function Day({ copy, group, day, chosen, today, marked, onChoose }: DayProps) {
  const name = today ? fill(copy.dayToday, { day: formatDay(day) }) : formatDay(day);
  const look = chosen
    ? 'border-ink bg-ink text-paper'
    : today
      ? 'border-ink'
      : 'border-transparent';
  return (
    <label
      className={`relative flex h-[64px] w-[44px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border-2 select-none has-focus-visible:outline-(length:--focus-width) has-focus-visible:outline-offset-(--focus-offset) has-focus-visible:outline-(--focus) ${look}`}
    >
      {/* As large as the day it stands for, so a finger finds it for a screen reader too. */}
      <input
        type="radio"
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        name={group}
        aria-label={marked ? fill(copy.dayMarked, { day: name }) : name}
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
      <span
        aria-hidden="true"
        className={`size-[6px] rounded-full ${marked ? 'bg-current' : ''}`}
      />
    </label>
  );
}
