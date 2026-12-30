import { newId, systemClock } from '@attendo/core';
import { describe, expect, test } from 'vitest';
import { loadAcademics } from '../src/features/academics/queries';
import {
  changeSemesterAction,
  chooseCollegeAction,
  chooseSemesterAction,
  finishOnboardingAction,
} from '../src/features/onboarding/server/actions';
import { loadOnboarding } from '../src/features/onboarding/queries';
import { createSupabaseServerClient } from '../src/lib/supabase/server';
import type { Browser } from './browser';
import { asOwner } from './database';
import { mark, openDevice, subject, syncAll } from './device';
import {
  chooseSemesterOne,
  MCA,
  newStudent,
  NITT,
  onboardedStudent,
  SEMESTER_1,
  SEMESTER_2,
  signedIn,
} from './student';

// Onboarding (8.2) and Settings › Academics (8.12): what the pages read with the student's own
// rights, once the actions, the database's functions and the sync engine have saved the choices.

async function read<T>(
  browser: Browser,
  userId: string,
  load: (
    supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
    userId: string,
    clock: typeof systemClock,
  ) => Promise<T>,
): Promise<T> {
  return browser.ask(async () => load(await createSupabaseServerClient(), userId, systemClock));
}

const SEMESTER_1_CHOICE = { institutionId: NITT, programmeId: MCA, termId: SEMESTER_1 };
const SEMESTER_2_CHOICE = { ...SEMESTER_1_CHOICE, termId: SEMESTER_2 };
const RELOAD = { ok: false, code: 'SYS-900' };

describe('onboarding', () => {
  test('ONB-F-005 ONB-F-001 ONB-F-002 ONB-F-003 goes on with the same step on another device', async () => {
    const student = await newStudent();
    const { browser } = student;
    const device = await openDevice(student);
    const other = await signedIn(student);
    const seen = () => read(other, device.userId, loadOnboarding);

    expect(await seen()).toMatchObject({ step: 1, institutionId: NITT, programmes: [] });

    await browser.send(() => chooseCollegeAction({ institutionId: NITT }));
    const second = await seen();
    expect(second).toMatchObject({ step: 2, programmeId: MCA, semester: null, subjects: null });
    expect(second.semesters[MCA]?.map(({ termId }) => termId)).toEqual([SEMESTER_1, SEMESTER_2]);

    await browser.send(() => chooseSemesterAction(SEMESTER_1_CHOICE));
    const third = await seen();
    expect(third).toMatchObject({ step: 3, semester: 1, subjects: { minAttendancePercent: 75 } });
    const course = third.subjects?.courses.find(({ semesterNumber }) => semesterNumber === 1);
    if (course === undefined) throw new Error('The programme has courses in Semester I.');

    const { id, name } = course;
    await device.engine.save(
      'subjects',
      subject(device, name, { term_id: SEMESTER_1, course_id: id }),
    );
    await syncAll(device);
    expect(await seen()).toMatchObject({ step: 4, subjects: null });

    expect(await browser.send(finishOnboardingAction)).toBe('/app?welcome=1');
    // The other device knows at its next page.
    expect(await other.open('/onboarding')).toBe('/app');
  });

  test('ONB-F-003 ends only with a subject of the chosen semester', async () => {
    const student = await newStudent();
    const { browser } = student;
    const device = await openDevice(student);
    const { engine } = device;
    const finish = () => browser.send(finishOnboardingAction);

    expect(await finish()).toEqual(RELOAD);
    await chooseSemesterOne(browser);
    expect(await finish()).toEqual(RELOAD);

    const chosen = await engine.save('subjects', subject(device, 'DSA', { term_id: SEMESTER_2 }));
    await syncAll(device);
    expect(await finish()).toEqual(RELOAD);
    await engine.save('subjects', {
      ...chosen,
      term_id: SEMESTER_1,
      archived_at: '2026-12-30T10:00:00Z',
    });
    await syncAll(device);
    expect(await finish()).toEqual(RELOAD);
    expect(await browser.open('/app')).toBe('/onboarding');

    await engine.save('subjects', { ...chosen, term_id: SEMESTER_1 });
    await syncAll(device);
    expect(await finish()).toBe('/app?welcome=1');
  });

  test('ONB-F-002 SEC-S-004 offers no term that isn’t published, and takes none', async () => {
    const { browser, ...student } = await newStudent();
    const { userId } = await openDevice(student);
    await chooseSemesterOne(browser);
    // Far from every session of the college. A run that was stopped may have left it behind.
    const draft = newId();
    const inSession = { programme: MCA, session: '2099-01' };
    const clear = () =>
      asOwner(
        "delete from public.terms where programme_id = :'programme' and session = :'session'",
        inSession,
      );
    clear();
    try {
      asOwner(
        `insert into public.terms (id, programme_id, name, semester_number, session, starts_on, ends_on)
         values (:'draft', :'programme', 'Draft', 3, :'session', '2099-01-01', '2099-06-01')`,
        { draft, ...inSession },
      );
      const choice = { ...SEMESTER_1_CHOICE, termId: draft };
      expect(await browser.send(() => chooseSemesterAction(choice))).toEqual(RELOAD);
      const { semester, semesters } = await read(browser, userId, loadOnboarding);
      expect(semester).toBe(1);
      expect(semesters[MCA]?.map(({ termId }) => termId)).not.toContain(draft);
    } finally {
      clear();
    }
  });
});

describe('ONB-F-006 a change of semester', () => {
  test('keeps the subjects and marks of the one before, for when the student comes back', async () => {
    const { browser, device, subjects } = await onboardedStudent('DSA', 'DBMS');
    const [dsa] = subjects;
    if (dsa === undefined) throw new Error('The student has two subjects.');
    await device.engine.save('attendance_marks', mark(device, dsa.id, '2026-11-02'));
    await syncAll(device);
    const academics = () => read(browser, device.userId, loadAcademics);
    expect(await academics()).toMatchObject({ term: { semester: 1 }, serverSubjectCount: 2 });

    expect(await browser.send(() => changeSemesterAction(SEMESTER_2_CHOICE))).toEqual({ ok: true });
    expect(await academics()).toMatchObject({
      term: { id: SEMESTER_2, semester: 2 },
      serverSubjectCount: 0,
      subjects: { termId: SEMESTER_2 },
    });
    // Home stays open: a change of semester is no new onboarding.
    expect(await browser.open('/app')).toBe('/app');

    await browser.send(() => changeSemesterAction(SEMESTER_1_CHOICE));
    expect(await academics()).toMatchObject({ term: { semester: 1 }, serverSubjectCount: 2 });
    const { count } = await device.supabase
      .from('attendance_marks')
      .select('id', { count: 'exact', head: true });
    expect(count).toBe(1);
  });

  test('AUTH-F-005 after the session ended leads to sign-in, and back to the settings', async () => {
    const { browser } = await onboardedStudent('DSA');
    browser.forgetCookies();
    expect(await browser.send(() => changeSemesterAction(SEMESTER_2_CHOICE))).toBe(
      '/sign-in?next=%2Fapp%2Fsettings%2Facademics',
    );
  });
});
