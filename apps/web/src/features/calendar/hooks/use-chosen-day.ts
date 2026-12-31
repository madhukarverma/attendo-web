'use client';
import { addDays, FIRST_DATE, isIsoDate, LAST_DATE, type IsoDate } from '@attendo/core';
import { useState } from 'react';
import { useAddressParam } from '../../../lib/use-address-param';

export interface ChosenDay {
  /** The day whose agenda shows: the one in the address (`?date=`), or else today. */
  date: IsoDate;
  /** A day of the month that shows. */
  month: IsoDate;
  /** Shows a day, and its month. */
  choose: (date: IsoDate) => void;
  /** Shows the month before (-1) or after (1); the agenda stays at its day. */
  turn: (by: -1 | 1) => void;
}

const inRange = (date: IsoDate) => date >= FIRST_DATE && date <= LAST_DATE;

/** Which day and which month the calendar shows (CAL-F-001). */
export function useChosenDay(today: IsoDate): ChosenDay {
  const [inAddress, setInAddress] = useAddressParam('date');
  const date = inAddress !== null && isIsoDate(inAddress) && inRange(inAddress) ? inAddress : today;
  // Another day, by the Back button too, brings its own month again.
  const [turned, setTurned] = useState({ from: date, month: date });
  const month = turned.from === date ? turned.month : date;
  return {
    date,
    month,
    choose(day) {
      setInAddress(day === today ? null : day);
      setTurned({ from: day, month: day });
    },
    turn(by) {
      const first = `${month.slice(0, 7)}-01`;
      // 31 days from a month's first are always in the next one.
      const to = addDays(first, by < 0 ? -1 : 31);
      if (inRange(to)) setTurned({ from: date, month: to });
    },
  };
}
