'use client';
import {
  daysOf,
  dayStripRange,
  sessionDates,
  type CalendarEvent,
  type IsoDate,
} from '@attendo/core';
import { useAddressParam } from '../../../lib/use-address-param';

export interface ChosenDay {
  /** Null until the term and today are known. */
  date: IsoDate | null;
  /** The days that can be chosen, in order (5.5). */
  days: readonly IsoDate[];
  /** Shows another day; null for today. */
  choose: (day: IsoDate | null) => void;
}

const NO_DAYS: readonly IsoDate[] = [];

/**
 * The day that Classes shows (spec 8.4): today, or the one in the address (`?date=`). `events` are
 * the calendar's, which say when classes start and the semester ends.
 */
export function useChosenDay(
  term: Parameters<typeof dayStripRange>[0] | null,
  today: IsoDate | null,
  events: readonly CalendarEvent[],
): ChosenDay {
  const [named, name] = useAddressParam('date');
  const days =
    term === null || today === null
      ? NO_DAYS
      : daysOf(dayStripRange(term, today, sessionDates(events)));
  return {
    // An address can name anything; what isn't one of the days is today.
    date: days.find((day) => day === named) ?? today,
    days,
    choose(day) {
      name(day === today ? null : day);
    },
  };
}
