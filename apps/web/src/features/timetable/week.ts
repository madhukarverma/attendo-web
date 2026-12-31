import { slotsOn, weekdaysShown, type LocalTime, type SlotTimes } from '@attendo/core';
import type { WeekDay } from '@attendo/ui/components/week-grid';
import { fill } from '../../lib/copy';
import { formatTime, WEEKDAYS } from '../../lib/dates';
import { subjectColor } from '../../lib/subject-color';
import type { TimetableClass } from './timetable';

// The week as its grid shows it (TT-F-001), in the student's words.

/** "10:00 AM to 11:00 AM"; `timeRange` keeps {start} and {end}. */
export function timeText({ startsAt, endsAt }: SlotTimes, timeRange: string): string {
  return fill(timeRange, { start: formatTime(startsAt), end: formatTime(endsAt) });
}

/** "Monday" for 1. */
export function weekdayName(weekday: number): string {
  return WEEKDAYS[weekday - 1]?.name ?? '';
}

/** "8 AM" for 8. */
export function hourText(hour: number): string {
  return formatTime(`${String(hour).padStart(2, '0')}:00`).replace(':00', '');
}

function minutes(time: LocalTime): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

/** The days with their classes; the weekend's only with a class of its own. */
export function weekOf(
  classes: readonly TimetableClass[],
  weekendDays: readonly number[],
  timeRange: string,
): WeekDay[] {
  return weekdaysShown(classes, weekendDays).map((weekday) => ({
    value: String(weekday),
    short: WEEKDAYS[weekday - 1]?.short ?? '',
    name: weekdayName(weekday),
    classes: slotsOn(classes, weekday).map((one) => ({
      id: one.id,
      name: one.subject.shortName,
      time: timeText(one, timeRange),
      room: one.room,
      color: subjectColor(one.subject.colorIndex),
      start: minutes(one.startsAt),
      end: minutes(one.endsAt),
    })),
  }));
}

/** When a weekday's last class ends, for the next one that is typed in; '' without a class. */
export function lastEnd(classes: readonly SlotTimes[], weekday: number): LocalTime {
  const ends = classes.filter((one) => one.weekday === weekday).map(({ endsAt }) => endsAt);
  return ends.sort().at(-1) ?? '';
}
