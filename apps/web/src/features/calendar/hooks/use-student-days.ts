'use client';
import type { IsoDate, StudentDays } from '@attendo/core';
import { useQuery } from '@tanstack/react-query';
import type { Loaded } from '../../../lib/loading';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useToday } from '../../../lib/use-today';
import { useStudent } from '../../academics';
import { useTimetable, useTimetableSoFar, type TimetableClass } from '../../timetable';
import { collegeEventsQuery, type StudentEvent } from '../college-events';
import type { EventRow } from '../event-store';

/** What decides the student's days: core's rules take it as it is (`dayPlan`, `mascotLine`, …). */
interface Days extends StudentDays<TimetableClass> {
  /** The college's for the student's term, and their own (5.5). */
  events: readonly StudentEvent[];
}

export interface StudentCalendar {
  /** The college's date now. */
  today: IsoDate;
  days: Days;
}

async function loadReader() {
  const { watchEvents } = await import('../event-store');
  return watchEvents;
}

function ownEvent(row: EventRow): StudentEvent {
  const { id, title, note, kind, starts_on: startsOn, ends_on: endsOn } = row;
  return { id, title, note, kind, startsOn, endsOn, source: 'personal' };
}

/**
 * The timetable, the student's own events and the college's calendar, put together. They are known
 * together or not at all: without the holidays the timetable alone would name classes that don't
 * take place.
 */
function useCalendar(timetable: ReturnType<typeof useTimetableSoFar>): {
  known: Loaded<StudentCalendar | null>;
  soFar: StudentCalendar | null;
} {
  const { userId } = useDeviceSync();
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const { institutionId = null, programmeId = null, term = null } = student ?? {};
  const today = useToday(college?.timezone ?? null);
  const own = useDeviceData(loadReader, userId);
  const place =
    institutionId === null || programmeId === null || term === null
      ? null
      : { institutionId, programmeId, term };
  const official = useQuery(collegeEventsQuery(userId, place));

  if (academic.state !== 'ready') return { known: academic, soFar: null };
  // Settings › Academics lets go of the college until the semester is chosen again.
  if (college === null || today === null) {
    return { known: { state: 'ready', value: null }, soFar: null };
  }
  const { weekendDays } = college;
  const without = { today, days: { weekendDays, events: [], slots: [] } };
  if (timetable.state === 'failed') return { known: timetable, soFar: without };
  if (own.state === 'failed') return { known: own, soFar: without };
  // The device answers in a moment.
  if (timetable.state === 'loading' || own.state === 'loading') {
    return { known: { state: 'loading' }, soFar: null };
  }
  const events = place === null ? [] : official.data;
  if (events === undefined && official.isError) {
    const retry = () => void official.refetch();
    return { known: { state: 'failed', retry }, soFar: without };
  }
  if (timetable.value === null || own.value === null || events === undefined) {
    return { known: { state: 'loading' }, soFar: without };
  }
  const value = {
    today,
    days: {
      weekendDays,
      events: [...events, ...own.value.map(ownEvent)],
      slots: timetable.value.classes,
    },
  };
  return { known: { state: 'ready', value }, soFar: value };
}

/**
 * The student's days, for a screen that shows the calendar itself: loading until all of it is
 * known. Null without a college.
 */
export function useStudentDays(): Loaded<StudentCalendar | null> {
  return useCalendar(useTimetable()).known;
}

/**
 * The same for the screens that never wait for it, Classes and Home: until it is known, on a new
 * device or right after an update, the days are those without a timetable and without events. Null
 * for the moment in which this device is asked, so that nothing shows that isn't so.
 */
export function useDaysSoFar(): StudentCalendar | null {
  return useCalendar(useTimetableSoFar()).soFar;
}
