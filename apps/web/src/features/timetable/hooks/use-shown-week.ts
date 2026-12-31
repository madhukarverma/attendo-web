'use client';
import { isoWeekday } from '@attendo/core';
import type { WeekDay } from '@attendo/ui/components/week-grid';
import { useState } from 'react';
import { useToday } from '../../../lib/use-today';
import { useStudent } from '../../academics';
import type { TimetableClass } from '../timetable';
import { weekOf } from '../week';

export interface ShownWeek {
  days: WeekDay[];
  /** The `value` of today; undefined until the college is known. */
  today: string | undefined;
  /** The `value` of the day that a phone shows, which is always one of `days`. */
  day: string;
  choose: (day: string) => void;
  /** Shows the day of this class, wherever it goes. */
  follow: (classId: string) => void;
}

/**
 * The week, and the day of it that a phone shows (Stage 3 clarification k): today, then the one
 * that was chosen, or that of the class changed last.
 */
export function useShownWeek(classes: readonly TimetableClass[], timeRange: string): ShownWeek {
  const academic = useStudent();
  const college = academic.state === 'ready' ? academic.value.college : null;
  const date = useToday(college?.timezone ?? null);
  const [chosen, setChosen] = useState<{ day?: string; classId?: string }>({});

  const days = weekOf(classes, college?.weekendDays ?? [], timeRange);
  const today = date === null ? undefined : String(isoWeekday(date));
  const followed = classes.find(({ id }) => id === chosen.classId)?.weekday;
  const asked = followed === undefined ? (chosen.day ?? today) : String(followed);
  // Today can be a weekend day without a class.
  const day = days.find(({ value }) => value === asked)?.value ?? days[0]?.value ?? '1';
  return {
    days,
    today,
    day,
    choose(next) {
      setChosen({ day: next });
    },
    follow(classId) {
      setChosen({ day, classId });
    },
  };
}
