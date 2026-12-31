'use client';
import {
  dayTint,
  eventsOn,
  kindsOn,
  monthWeeks,
  type CollegeDays,
  type IsoDate,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { IconButton } from '@attendo/ui/components/icon-button';
import { MonthGrid } from '@attendo/ui/components/month-grid';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr';
import { fill } from '../../../lib/copy';
import { formatDay, formatDayOfMonth, formatMonth, WEEKDAYS } from '../../../lib/dates';
import type { ChosenDay } from '../hooks/use-chosen-day';
import type { CalendarCopy } from './copy';

export interface MonthProps {
  copy: Pick<CalendarCopy, 'month' | 'kinds'>;
  today: IsoDate;
  days: CollegeDays;
  chosen: ChosenDay;
}

/** The month (CAL-F-001): its days tinted and marked by their events (5.5), to press for an agenda. */
export function Month({ copy, today, days, chosen }: MonthProps) {
  const title = formatMonth(chosen.month);

  /** "Mon, 14 Sep: Ganesh Chaturthi (Holiday)", for a screen reader. */
  function dayLabel(date: IsoDate): string {
    const events = eventsOn(days.events, date).map((event) =>
      fill(copy.month.event, { title: event.title, kind: copy.kinds[event.kind] }),
    );
    const day = formatDay(date);
    return events.length === 0 ? day : fill(copy.month.day, { day, events: events.join(', ') });
  }

  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <h2 aria-live="polite" className="mr-auto text-h3">
          {title}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            chosen.choose(today);
          }}
        >
          {copy.month.today}
        </Button>
        <IconButton
          label={copy.month.previous}
          icon={<CaretLeftIcon size={24} aria-hidden />}
          onClick={() => {
            chosen.turn(-1);
          }}
        />
        <IconButton
          label={copy.month.next}
          icon={<CaretRightIcon size={24} aria-hidden />}
          onClick={() => {
            chosen.turn(1);
          }}
        />
      </div>
      <MonthGrid
        label={title}
        weekdays={WEEKDAYS}
        weeks={monthWeeks(chosen.month).map((week) =>
          week.map(({ date, inMonth }) =>
            inMonth
              ? {
                  date,
                  day: formatDayOfMonth(date),
                  label: dayLabel(date),
                  tint: dayTint(date, days),
                  marks: kindsOn(days.events, date),
                }
              : null,
          ),
        )}
        chosen={chosen.date}
        today={today}
        onChoose={chosen.choose}
        onTurn={chosen.turn}
      />
    </section>
  );
}
