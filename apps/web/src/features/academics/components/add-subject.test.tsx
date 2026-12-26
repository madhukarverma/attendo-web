// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { courseRecord } from '../../../test/course-record';
import { later } from '../../../test/later';
import { subjectRow } from '../../../test/subject-row';
import type { SubjectRow } from '../subject-store';
import type { AddSubjectProps } from './add-subject';

// 8.4 "Add subject", on Classes and in Settings › Academics: a sheet with the form, or with the
// programme's courses in its place. The form itself is proved in subject-form.test.tsx, which
// courses are listed and what they become in packages/core, and what else the sheet does in
// subject-actions.test.tsx.

vi.hoisted(() => {
  // The onboarding module's entry also brings its pages, which read the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: 'user-1', generation: 0 }),
}));
const store = vi.hoisted(() => ({ watchSubjects: vi.fn(), addSubjects: vi.fn() }));
vi.mock('../subject-store', () => store);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
/** The sheet's chunk. */
const chunk = vi.hoisted(() => ({ arrival: Promise.resolve<unknown>(undefined) }));
vi.mock('./subject-sheet', async (original) => {
  await chunk.arrival;
  return original();
});

const { subjectsCopy } = await import('./copy-server');
const { AddSubject } = await import('./add-subject');

const copy = await subjectsCopy();

// The term has Data Structures as a course and its lab typed by hand; Mini Project is archived.
const DS = subjectRow('ds', 'Data Structures', { course_id: 'course-ca701', code: 'CA701' });
const LAB = subjectRow('lab', 'DS Lab', { code: 'ca705', color_index: 1 });
const PROJECT = subjectRow('project', 'Mini Project', {
  course_id: 'course-ca799',
  code: 'CA799',
  color_index: 2,
  archived_at: '2026-09-15T04:00:00Z',
});
const COURSES = [
  courseRecord('CA701', 'Data Structures'),
  courseRecord('CA703', 'Operating Systems', { shortName: 'OS' }),
  courseRecord('CA705', 'Data Structures Lab', { type: 'lab' }),
  courseRecord('CA799', 'Mini Project', { type: 'other' }),
  courseRecord('CA751', 'Data Mining', {
    type: 'elective',
    semesterNumber: null,
    electiveGroup: 'A',
    lectureHours: 45,
    credits: 4,
  }),
  courseRecord('CA802', 'Compiler Design', { semesterNumber: 2 }),
];

const user = userEvent.setup();
const button = (name: string) => screen.getByRole('button', { name });
const sheet = () => within(screen.getByRole('dialog', { name: 'New subject' }));
const inSheet = (name: string) => sheet().getByRole('button', { name });
const field = (name: string) => sheet().getByRole<HTMLInputElement>('textbox', { name });
const tick = (code: string) =>
  user.click(sheet().getByRole('checkbox', { name: new RegExp(`^${code} `, 'u') }));
const alert = () => sheet().queryByRole('alert')?.textContent ?? null;
const status = () =>
  screen
    .getAllByRole('status', { hidden: true })
    .map((element) => element.textContent)
    .join('');

const LIST = "Add from my programme's courses";
const FAILED = 'Something unexpected happened. (SYS-900)';

/** What the device tells the sheet of the term's subjects, now and after each change. */
let tell: (rows: SubjectRow[]) => void;
let fail: (error: unknown) => void;

const add = (change: Partial<AddSubjectProps> = {}) => (
  <AddSubject
    copy={copy}
    term={{ id: 'sem-1', semester: 1 }}
    courses={COURSES}
    minAttendancePercent={75}
    {...change}
  />
);

async function openSheet() {
  await user.click(button('Add a subject'));
  await screen.findByRole('dialog');
}

/** Opens the sheet, and in it the list of courses. */
async function openList() {
  await openSheet();
  await user.click(inSheet(LIST));
}

async function sheetGone() {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });
}

/** Each group's name and its rows. */
const listed = () =>
  sheet()
    .queryAllByRole('group')
    .map((group) => [
      group.querySelector('legend')?.textContent,
      ...within(group)
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent),
    ]);

// What the chunk brings, so that the first test doesn't wait for it.
beforeAll(async () => {
  await Promise.all([import('@attendo/ui/components/sheet'), import('./new-subject')]);
}, 30_000);
beforeEach(() => {
  // Not in jsdom, where nothing moves or has a size.
  Element.prototype.getAnimations = () => [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  for (const mock of [...Object.values(store), sentry.reportError]) mock.mockReset();
  store.watchSubjects.mockImplementation(
    (_user: string, _term: string, listener: typeof tell, onError: typeof fail) => {
      [tell, fail] = [listener, onError];
      listener([DS, LAB, PROJECT]);
      return () => undefined;
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('8.4 Add a subject', () => {
  it('PERF-N-007 9.12 asks again for a sheet that didn’t arrive', async () => {
    let arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    render(add());
    await user.click(button('Add a subject'));
    expect(button('Add a subject').getAttribute('aria-busy')).toBe('true');
    arrival.fail(new Error('Failed to load a chunk'));
    const note = await screen.findByRole('alert');
    expect(note.textContent).toContain(FAILED);
    const report = within(note).getByRole('link', { name: 'Report this problem' });
    expect(report.getAttribute('href')).toBe('/help/errors/SYS-900');

    arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await user.click(within(note).getByRole('button', { name: 'Try again' }));
    expect(document.activeElement).toBe(button('Add a subject'));
    arrival.settle(undefined);
    await screen.findByRole('dialog', { name: 'New subject' });
  });

  it('SYS-900 9.12 opens once the device has told the term’s subjects, and asks it again', async () => {
    store.watchSubjects.mockImplementation(
      (_user: string, _term: string, listener: typeof tell, onError: typeof fail) => {
        [tell, fail] = [listener, onError];
        return () => undefined;
      },
    );
    render(add());
    await user.click(button('Add a subject'));
    await waitFor(() => {
      expect(store.watchSubjects).toHaveBeenCalledOnce();
    });
    fail(new Error('UnknownError'));
    const note = await screen.findByRole('alert');
    expect(note.textContent).toContain(FAILED);
    await user.click(within(note).getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(store.watchSubjects).toHaveBeenCalledTimes(2);
    });
    expect(button('Add a subject').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    tell([DS]);
    await screen.findByRole('dialog', { name: 'New subject' });
  });

  it('saves one that was typed in on the device, in the colour its term uses least', async () => {
    const write = later<SubjectRow[]>();
    store.addSubjects.mockReturnValue(write.promise);
    render(add({ minAttendancePercent: 80 }));
    await openSheet();
    // Where every sheet starts, though it has a button of its own for the focus to go back to.
    expect(document.activeElement).toBe(inSheet('Close'));
    expect(store.watchSubjects.mock.lastCall?.slice(0, 2)).toEqual(['user-1', 'sem-1']);
    await user.type(field('Subject name'), 'Research Methods');
    await user.type(field('Lecture hours (optional)'), '30');
    await user.click(inSheet('Save'));
    expect(inSheet('Save').getAttribute('aria-busy')).toBe('true');
    write.settle([]);
    await sheetGone();
    expect(store.addSubjects).toHaveBeenCalledExactlyOnceWith('user-1', [
      {
        courseId: null,
        termId: 'sem-1',
        name: 'Research Methods',
        code: null,
        type: 'theory',
        targetPercent: 80,
        lectureHours: 30,
        credits: null,
        // The archived subject's 2 is free.
        colorIndex: 2,
      },
    ]);
    expect(status()).toBe('Research Methods added.');
    expect(document.activeElement).toBe(button('Add a subject'));
    // The next one starts anew.
    await openSheet();
    expect(field('Subject name').value).toBe('');
    expect(status()).toBe('Research Methods added.');
  });

  it('a code that a subject of the term has isn’t saved, and Cancel saves nothing', async () => {
    render(add());
    await openSheet();
    await user.type(field('Subject name'), 'Projects');
    await user.type(field('Code (optional)'), 'ca799');
    await user.click(inSheet('Save'));
    expect(alert()).toBe('Two subjects have the same code. Change one.');
    await user.click(inSheet('Cancel'));
    await sheetGone();
    expect(store.addSubjects).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button('Add a subject'));
  });

  it('SYS-900 a save that fails says so in the sheet, until the student turns to the courses', async () => {
    const failure = new Error('QuotaExceededError');
    store.addSubjects.mockRejectedValue(failure);
    render(add());
    await openSheet();
    await user.type(field('Subject name'), 'Research Methods');
    await user.click(inSheet('Save'));
    expect((await sheet().findByRole('alert')).textContent).toContain(FAILED);
    expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(failure, 'SYS-900');
    expect(status()).toBe('');
    await user.click(inSheet(LIST));
    expect(alert()).toBeNull();
    // The same goes for the courses.
    await tick('CA802');
    await user.click(inSheet('Add'));
    expect((await sheet().findByRole('alert')).textContent).toContain(FAILED);
    await user.click(inSheet('Back'));
    expect(alert()).toBeNull();
  });
});

describe('8.4 Add from my programme’s courses', () => {
  it('lists the courses that the term has no subject of, by semester', async () => {
    render(add());
    await openList();
    expect(document.activeElement).toBe(sheet().getByRole('heading', { name: LIST }));
    expect(listed()).toEqual([
      ['Courses this semester', 'CA703 Operating SystemsOS'],
      ['Electives', 'CA751 Data MiningDM'],
      ['Semester II', 'CA802 Compiler DesignCD'],
    ]);
    expect(sheet().getByText(/^Subjects you archived aren't listed\./u)).toBeTruthy();
  });

  it('adds those that are ticked, in the list’s order, with what the college says of them', async () => {
    store.addSubjects.mockResolvedValue([]);
    render(add());
    await openList();
    await tick('CA802');
    await tick('CA703');
    await tick('CA751');
    await tick('CA703');
    await user.click(inSheet('Add'));
    await sheetGone();
    const drafts = store.addSubjects.mock.lastCall?.[1] as unknown[];
    expect(drafts).toEqual([
      {
        courseId: 'course-ca751',
        termId: 'sem-1',
        name: 'Data Mining',
        code: 'CA751',
        type: 'theory',
        targetPercent: 75,
        lectureHours: 45,
        credits: 4,
        colorIndex: 2,
      },
      expect.objectContaining({ courseId: 'course-ca802', termId: 'sem-1', colorIndex: 3 }),
    ]);
    expect(status()).toBe('2 subjects added.');
    expect(document.activeElement).toBe(button('Add a subject'));
  });

  it('says the name of one that is added alone', async () => {
    store.addSubjects.mockResolvedValue([]);
    render(add());
    await openList();
    await tick('CA703');
    await user.click(inSheet('Add'));
    await sheetGone();
    expect(status()).toBe('Operating Systems added.');
  });

  it('asks for a tick when there is none', async () => {
    render(add());
    await openList();
    await user.click(inSheet('Add'));
    expect(alert()).toBe('Pick at least one subject.');
    await tick('CA703');
    expect(alert()).toBeNull();
    expect(store.addSubjects).not.toHaveBeenCalled();
  });

  it('doesn’t add a second one of a course that another device adds meanwhile', async () => {
    render(add());
    await openList();
    await tick('CA703');
    const os = subjectRow('os', 'Operating Systems', { course_id: 'course-ca703' });
    tell([DS, LAB, PROJECT, os]);
    await waitFor(() => {
      expect(listed().map(([group]) => group)).toEqual(['Electives', 'Semester II']);
    });
    await user.click(inSheet('Add'));
    expect(alert()).toBe('Pick at least one subject.');
    expect(store.addSubjects).not.toHaveBeenCalled();
  });

  it('A11Y-N-001 Back returns to the button that opened it, and to what was typed', async () => {
    render(add());
    await openSheet();
    await user.type(field('Subject name'), 'Research');
    await user.click(inSheet(LIST));
    expect(sheet().queryByRole('textbox')).toBeNull();
    await tick('CA703');
    await user.click(inSheet('Back'));
    expect(document.activeElement).toBe(inSheet(LIST));
    expect(field('Subject name').value).toBe('Research');
    await user.click(inSheet(LIST));
    expect(sheet().getAllByRole('checkbox', { checked: false })).toHaveLength(3);
  });

  it('9.12 says so when the term has them all', async () => {
    render(add({ courses: [courseRecord('CA701', 'Data Structures')] }));
    await openList();
    expect(sheet().getByText('You already have every course of your programme.')).toBeTruthy();
    expect(sheet().queryByRole('button', { name: 'Add' })).toBeNull();
    expect(inSheet('Back')).toBeTruthy();
  });

  it('isn’t offered by a programme whose courses the college hasn’t listed', async () => {
    render(add({ courses: [] }));
    await openSheet();
    expect(sheet().queryByRole('button', { name: LIST })).toBeNull();
    expect(field('Subject name')).toBeTruthy();
  });
});
