// The Classes screen (spec 8.4) for its tests: the student, their college and the device behind it,
// a stand-in with the mark store's own answers (mark-store.test.ts has the real one). A test file
// mocks what the screen reads and saves through with this one:
//   vi.mock('../../academics', () => import('../../../test/classes'));
//   vi.mock('../mark-store', () => import('../../../test/classes'));
//   vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
//   vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
import type { Mark } from '@attendo/core';
import type { SyncRows } from '@attendo/sync';
import type { MascotProps } from '@attendo/ui/components/mascot';
import { act, cleanup, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import type { useStudent as realUseStudent } from '../features/academics';
import type { MarkRefusal, MarkTarget } from '../features/attendance/mark-store';
import { withMark, type TermMarks } from '../features/attendance/term-marks';

type Academic = ReturnType<typeof realUseStudent>;
type Ready = Extract<Academic, { state: 'ready' }>;

export const academic: { data: Academic } = { data: { state: 'loading' } };
export const useStudent = () => academic.data;
export const useDeviceSync = () => ({ userId: 'user-1', generation: 0 });

/** Its drawing and movement are proved in packages/ui. */
export function MovingMascot({ kind, mood = 'happy' }: MascotProps) {
  return <i data-testid="mascot">{`${kind} ${mood}`}</i>;
}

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

export function watchTermMarks(
  _user: string,
  termId: string,
  listener: (term: TermMarks | null) => void,
  onError: (error: unknown) => void,
) {
  if (termId !== 'sem-1') throw new Error(`Another term: ${termId}`);
  device.tell = listener;
  device.fail = onError;
  listener(device.term);
  return () => undefined;
}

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

export function student(change: Partial<Ready['value']['student']> = {}): Ready {
  return {
    state: 'ready',
    value: {
      student: {
        displayName: 'Asha Rao',
        institutionId: 'nitt',
        programmeId: 'mca',
        term: { id: 'sem-1', startsOn: '2026-08-13', endsOn: '2026-12-17' },
        ...change,
      },
      college: {
        timezone: 'Asia/Kolkata',
        weekendDays: [6, 7],
        minAttendancePercent: 75,
        shortNames: { 'course-dsa': 'DSA', 'course-maths': 'Maths', 'course-os': 'OS' },
      },
    },
  };
}

function subject(short: string, name: string, target = 75): SyncRows['subjects'] {
  return {
    id: short.toLowerCase(),
    user_id: 'user-1',
    term_id: 'sem-1',
    course_id: `course-${short.toLowerCase()}`,
    name,
    code: null,
    type: 'theory',
    target_percent: target,
    lecture_hours: null,
    credits: null,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    client_updated_at: '2026-09-15T03:30:00.000Z',
  };
}

export const DSA = subject('DSA', 'Data Structures and Applications');
export const MATHS = subject('Maths', 'Mathematical Foundations of Computer Applications');
export const OS = subject('OS', 'Operating Systems', 80);

/** `present` of `held` classes, one a day, from the 13th of August. */
export function past(subjectId: string, present: number, held: number): TermMarks['marks'] {
  return Array.from({ length: held }, (_, day) => ({
    subject_id: subjectId,
    date: `2026-08-${String(13 + day)}`,
    status: day < present ? ('present' as const) : ('absent' as const),
    sessions: 1 as const,
  }));
}

/** Fixes today, 9:00 in India, and leaves the timers real. */
export function on(date: string) {
  vi.setSystemTime(new Date(`${date}T09:00:00+05:30`));
}

/** Before each test: today, DSA at 3 of 4 classes and OS at 1 of 4. */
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
  academic.data = student();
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

/** The screen itself, and the shell's place for its toasts. */
export async function classesScreen() {
  const { classesCopy } = await import('../features/attendance/components/copy-server');
  const { Classes } = await import('../features/attendance/components/classes');
  const { Toasts } = await import('../lib/toasts');
  return (
    <>
      <Classes copy={await classesCopy()} />
      <Toasts label="Messages" />
    </>
  );
}

/** Opens the screen, with its data there. */
export async function openClasses(query = '') {
  window.history.replaceState(null, '', `/app/classes${query}`);
  render(await classesScreen());
  await screen.findByRole('radiogroup', { name: 'Day' });
}
