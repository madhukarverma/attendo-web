// The Classes screen and a subject's page (spec 8.4) for their tests: the student, their college and
// the device behind them, a stand-in with the mark store's own answers (mark-store.test.ts has the
// real one). A test file mocks what the screen reads and saves through with this one:
//   vi.mock('../../academics', () => import('../../../test/classes'));
//   vi.mock('../../calendar', () => import('../../../test/classes'));
//   vi.mock('../mark-store', () => import('../../../test/classes'));
//   vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
//   vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
import type { CalendarKind, Mark } from '@attendo/core';
import type { MascotProps } from '@attendo/ui/components/mascot';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { vi } from 'vitest';
import messages from '../../messages/en.json';
import type {
  AddSubjectProps,
  SubjectActions as RealSubjectActions,
  SubjectRow,
  SubjectsCopy,
  useStudent as realUseStudent,
} from '../features/academics';
import type { MarkRefusal, MarkTarget } from '../features/attendance/mark-store';
import { withMark, type TermMarks } from '../features/attendance/term-marks';
import type { StudentCalendar } from '../features/calendar';
import { useToday } from '../lib/use-today';
import { courseRecord } from './course-record';
import { past, subjectRow } from './subject-row';

type Academic = ReturnType<typeof realUseStudent>;
type Ready = Extract<Academic, { state: 'ready' }>;

/** The student, and whether the server is asked again before a term counts as empty. */
export const academic: { data: Academic; asking: boolean } = {
  data: { state: 'loading' },
  asking: false,
};
export const useStudent = () => academic.data;
export const useAskAgain = (_termId: string | null, empty: boolean) => empty && academic.asking;

/** The student's days; `asked`: this device hasn't answered with them yet. */
export const calendar: { days: StudentCalendar['days']; asked: boolean } = {
  days: { weekendDays: [], events: [], slots: [] },
  asked: false,
};
export function useDaysSoFar(): StudentCalendar | null {
  const college = academic.data.state === 'ready' ? academic.data.value.college : null;
  const today = useToday(college?.timezone ?? null);
  return today === null || calendar.asked ? null : { today, days: calendar.days };
}
export { noClassesText } from '../features/calendar/components/no-classes';
export const noClassesCopy = () => Promise.resolve(messages.calendar.noClasses);

export const useDeviceSync = () => ({ userId: 'user-1', generation: 0 });

/** Its drawing and movement are proved in packages/ui. */
export function MovingMascot({ kind, mood = 'happy' }: MascotProps) {
  return <i data-testid="mascot">{`${kind} ${mood}`}</i>;
}

/** The real one, with its words: what a screen shows a student without subjects. */
export { NoSubjects } from '../features/academics/components/no-subjects';
export const noSubjectsCopy = () => Promise.resolve(messages.academics.noSubjects);

/** What it does is proved in academics (subject-actions.test.tsx). */
export function SubjectActions({
  subject,
  minAttendancePercent,
}: ComponentProps<typeof RealSubjectActions>) {
  const state = subject.archived_at === null ? 'active' : 'archived';
  return <i data-testid="actions">{`${subject.id} ${state} ${String(minAttendancePercent)}`}</i>;
}

/** The same for add-subject.test.tsx. */
export function AddSubject({ term, courses, minAttendancePercent }: AddSubjectProps) {
  const adds = [term.id, term.semester, courses.length, minAttendancePercent];
  return <i data-testid="add-subject">{adds.join(' ')}</i>;
}

/** They say nothing, so they need no words. */
const NO_WORDS = null as unknown as SubjectsCopy;

interface Device {
  term: TermMarks | null;
  /** What the store answers instead of saving. */
  refusal: MarkRefusal | null;
  /** It can't save: for good, or only the next time. */
  broken: boolean | 'once';
  tell: ((term: TermMarks | null) => void) | null;
  fail: ((error: unknown) => void) | null;
}

export const device: Device = {
  term: null,
  refusal: null,
  broken: false,
  tell: null,
  fail: null,
};

type Reader = (
  user: string,
  key: string,
  listener: (term: TermMarks | null) => void,
  onError: (error: unknown) => void,
) => () => void;

export const watchTermMarks: Reader = (_user, termId, listener, onError) => {
  if (termId !== 'sem-1') throw new Error(`Another term: ${termId}`);
  device.tell = listener;
  device.fail = onError;
  listener(device.term);
  return () => undefined;
};

export const watchSubjectMarks: Reader = (user, subjectId, listener, onError) =>
  watchTermMarks(
    user,
    'sem-1',
    (term) => {
      listener(
        term && {
          subjects: term.subjects.filter(({ id }) => id === subjectId),
          marks: term.marks.filter((mark) => mark.subject_id === subjectId),
        },
      );
    },
    onError,
  );

export function saveMark(_user: string, target: MarkTarget, mark: Mark | null) {
  if (device.broken !== false) {
    if (device.broken === 'once') device.broken = false;
    return Promise.reject(new Error('QuotaExceededError'));
  }
  if (device.refusal !== null) return Promise.resolve(device.refusal);
  device.term = withMark(device.term ?? { subjects: [], marks: [] }, target, mark);
  device.tell?.(device.term);
  return Promise.resolve(null);
}

/** Another device's changes, as sync brings them. */
export function pulled(term: TermMarks) {
  act(() => {
    device.term = term;
    device.tell?.(term);
  });
}

export const TODAY = '2026-09-15';

const COURSES = [
  courseRecord('CA717', 'Data Structures and Applications', { id: 'course-dsa', shortName: 'DSA' }),
  courseRecord('CA713', 'Mathematical Foundations of Computer Applications', {
    id: 'course-maths',
    shortName: 'Maths',
  }),
  courseRecord('CA719', 'Operating Systems', { id: 'course-os', shortName: 'OS' }),
];

export function student(change: Partial<Ready['value']['student']> = {}): Ready {
  return {
    state: 'ready',
    value: {
      student: {
        displayName: 'Asha Rao',
        institutionId: 'nitt',
        programmeId: 'mca',
        term: { id: 'sem-1', semester: 1, startsOn: '2026-08-13', endsOn: '2026-12-17' },
        ...change,
      },
      college: {
        timezone: 'Asia/Kolkata',
        weekendDays: [6, 7],
        minAttendancePercent: 75,
        courses: COURSES,
      },
    },
  };
}

export const DSA = subjectRow('dsa', 'Data Structures and Applications', {
  course_id: 'course-dsa',
});
export const MATHS = subjectRow('maths', 'Mathematical Foundations of Computer Applications', {
  course_id: 'course-maths',
});
export const OS = subjectRow('os', 'Operating Systems', {
  course_id: 'course-os',
  target_percent: 80,
});

/** Fixes today, 9:00 in India, and leaves the timers real. */
export function on(date: string) {
  vi.setSystemTime(new Date(`${date}T09:00:00+05:30`));
}

/** What a screen has scrolled into sight, by its `this`. */
export const broughtIntoView = vi.fn();

/** A class each week: 1 for Monday. */
export function weekly(
  { id, name }: SubjectRow,
  weekday: number,
  startsAt: string,
  endsAt: string,
): StudentCalendar['days']['slots'][number] {
  const subject = { id, name, shortName: name, colorIndex: 0 };
  const slot = { id: `${id}-${String(weekday)}-${startsAt}`, subject, subjectId: id, room: null };
  return { ...slot, weekday, startsAt, endsAt };
}

/** An event of the college's, on one day or to the end of another. */
export function collegeEvent(
  kind: CalendarKind,
  title: string,
  startsOn: string,
  endsOn = startsOn,
): StudentCalendar['days']['events'][number] {
  return { id: title, kind, title, note: null, startsOn, endsOn, source: 'official' };
}

/** Before each test: today, DSA at 3 of 4 classes and OS at 1 of 4. Nobody has a timetable. */
export function givenClasses() {
  vi.useFakeTimers({ toFake: ['Date'] });
  on(TODAY);
  window.history.replaceState(null, '', '/app/classes');
  // Not in jsdom, which lays nothing out.
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    ),
  );
  Element.prototype.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = broughtIntoView.mockReset();
  Object.assign(academic, { data: student(), asking: false });
  Object.assign(calendar, {
    days: { weekendDays: [6, 7], events: [], slots: [] },
    asked: false,
  } satisfies typeof calendar);
  Object.assign(device, {
    term: { subjects: [OS, DSA], marks: [...past('dsa', 3, 4), ...past('os', 1, 4)] },
    refusal: null,
    broken: false,
    tell: null,
    fail: null,
  } satisfies Device);
}

/** After each one. */
export function leaveClasses() {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
}

/** The calendar's line, whose words are that module's own (todays-line.test.tsx). */
export const TODAYS_LINE = 'Christmas. No classes today.';

/** The screen itself, and the shell's place for its toasts. */
export async function classesScreen() {
  const { classesCopy } = await import('../features/attendance/components/copy-server');
  const { Classes } = await import('../features/attendance/components/classes');
  const { Toasts } = await import('../lib/toasts');
  return (
    <>
      <Classes copy={await classesCopy()} subjects={NO_WORDS} todaysLine={<p>{TODAYS_LINE}</p>} />
      <Toasts label="Messages" />
    </>
  );
}

/** A subject's page, with the same place for its toasts. */
export async function subjectPage(id: string, query = '') {
  window.history.replaceState(null, '', `/app/classes/${id}${query}`);
  const { subjectCopy } = await import('../features/attendance/components/copy-server');
  const { Subject } = await import('../features/attendance/components/subject');
  const { Toasts } = await import('../lib/toasts');
  return (
    <>
      <Subject copy={await subjectCopy()} actions={NO_WORDS} />
      <Toasts label="Messages" />
    </>
  );
}

/** Opens the Classes screen, with its data there. */
export async function openClasses(query = '') {
  window.history.replaceState(null, '', `/app/classes${query}`);
  render(await classesScreen());
  await screen.findByRole('radiogroup', { name: 'Day' });
}
