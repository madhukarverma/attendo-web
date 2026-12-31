// @vitest-environment jsdom
import { buildSubjectDrafts, semesterMoveOffer, subjectChoices, systemClock } from '@attendo/core';
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { loadAcademics } from '../src/features/academics/queries';
import { changeSemesterAction } from '../src/features/onboarding/server/actions';
import { createSupabaseServerClient } from '../src/lib/supabase/server';
import { mark, offline, subject, syncAll, type Device } from './device';
import { PageBrowser } from './page';
import { MCA, NITT, onboardedStudent, SEMESTER_1, SEMESTER_2, signIn } from './student';

// The move to the next semester (ACAD-F-002) from a page of the app to the server, and to the
// student's other device. The button, the card and the screens are the journey's (e2e/).

const DAYS = ['2026-11-02', '2026-11-03', '2026-11-04'];
const SEVEN = ['CA702', 'CA704', 'CA710', 'CA712', 'CA714', 'CA716', 'CA718'];
const TO_SEMESTER_2 = { institutionId: NITT, programmeId: MCA, termId: SEMESTER_2 };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/**
 * A student in Semester I with DSA and Maths, both marked on one device, and signed in on this
 * document's browser too, which has none of it yet.
 */
async function studentBeforeTheMove() {
  const { browser: _, device, subjects, ...account } = await onboardedStudent('DSA', 'Maths');
  for (const { id } of subjects) {
    for (const day of DAYS) await device.engine.save('attendance_marks', mark(device, id, day));
  }
  await syncAll(device);
  const browser = new PageBrowser();
  await signIn(browser, account);
  return { browser, device, userId: device.userId, page: await browser.load(device.userId) };
}

type Before = Awaited<ReturnType<typeof studentBeforeTheMove>>;

/** Settings › Academics, as the server reads it. */
function academics({ browser, userId }: Before) {
  return browser.ask(async () =>
    loadAcademics(await createSupabaseServerClient(), userId, systemClock),
  );
}

/** The courses that the flow offers checked, as the subjects they become. */
async function offered(student: Before) {
  const { subjects: data } = await academics(student);
  if (data === null) throw new Error('The student has a term.');
  const { courses, electiveSlots, minAttendancePercent } = data;
  const inSemester2 = { courses, electiveSlots, semester: 2 };
  const checked = subjectChoices(inSemester2).courses.filter((course) => course.checked);
  const built = buildSubjectDrafts({
    ...inSemester2,
    termId: SEMESTER_2,
    minAttendancePercent,
    selection: {
      courseIds: checked.map(({ courseId }) => courseId),
      electiveChoices: {},
      custom: [],
    },
  });
  if (!built.ok) throw new Error('What is offered can be saved.');
  return built.drafts;
}

const change = {
  institutionId: NITT,
  from: SEMESTER_1,
  next: { id: SEMESTER_2, programmeId: MCA },
};

/** What the server has of the student: any other device of theirs would get the same. */
async function onServer({ device: { supabase, userId } }: Before) {
  const [profile, subjects, marks] = await Promise.all([
    supabase.from('profiles').select('current_term_id').eq('id', userId).single(),
    supabase.from('subjects').select('name, code, term_id, archived_at').is('deleted_at', null),
    supabase.from('attendance_marks').select('id').is('deleted_at', null),
  ]);
  const own = (term: string) => (subjects.data ?? []).filter((row) => row.term_id === term);
  return {
    term: profile.data?.current_term_id,
    archived: own(SEMESTER_1)
      .filter((row) => row.archived_at !== null)
      .map((row) => row.name)
      .sort(),
    subjects: own(SEMESTER_2)
      .map((row) => row.code)
      .sort(),
    marks: marks.data?.length,
  };
}

/** A connection that is lost as soon as the server has answered a request to `path`. */
function offlineAfter(path: string): typeof fetch {
  const online = fetch;
  let lost = false;
  return async (input, init) => {
    if (lost) return offline(input, init);
    const answer = await online(input, init);
    lost = (input instanceof Request ? input.url : String(input)).includes(path);
    return answer;
  };
}

const BEFORE = { term: SEMESTER_1, archived: [], subjects: [], marks: 6 };
const MOVED = { term: SEMESTER_2, archived: ['DSA', 'Maths'], subjects: SEVEN, marks: 6 };

describe('ACAD-F-002 moving to the next semester', () => {
  test('ACAD-F-002 ONB-F-003 from 18 Dec: the seven courses are there, the old subjects archived with every mark', async () => {
    const student = await studentBeforeTheMove();
    const { browser, page, userId } = student;
    const terms = await page.fetchTerms(userId, MCA);
    const offer = (today: string) => semesterMoveOffer({ terms, currentTermId: SEMESTER_1, today });
    expect(offer('2026-12-17')).toBeNull();
    const next = offer('2026-12-18');
    expect(next).toMatchObject({ id: SEMESTER_2, name: 'January 2027 session' });
    if (next === null) return;

    // On a device that has none of the student's data yet.
    const drafts = await offered(student);
    expect(
      await browser.send(() => page.moveSemester(userId, { ...change, next }, drafts)),
    ).toEqual({ ok: true });
    // No other device finds the new semester without them.
    expect(await onServer(student)).toEqual(MOVED);
    expect(await academics(student)).toMatchObject({
      term: { semester: 2 },
      serverSubjectCount: 7,
    });
  });

  test('ACAD-F-002 cut off after any of its steps, it ends well when done again', async () => {
    const student = await studentBeforeTheMove();
    const { browser, userId } = student;
    let { page } = student;
    const drafts = await offered(student);
    const move = () => browser.send(() => page.moveSemester(userId, change, drafts));

    vi.stubGlobal('fetch', offline);
    expect(await move()).toEqual({ ok: false, code: 'SYNC-201' });
    vi.unstubAllGlobals();
    expect(await onServer(student)).toEqual(BEFORE);

    // The server took the new term, but its answer was lost.
    await browser.send(() => changeSemesterAction(TO_SEMESTER_2));
    expect(await onServer(student)).toEqual({ ...BEFORE, term: SEMESTER_2 });

    // Again, and the connection goes right after the server has answered: the next page sends the
    // subjects.
    vi.stubGlobal('fetch', offlineAfter('set_academic_context'));
    expect(await move()).toEqual({ ok: true });
    vi.unstubAllGlobals();
    expect(await onServer(student)).toEqual({ ...BEFORE, term: SEMESTER_2 });
    page = await browser.load(userId);
    const session = page.startSync();
    await expect.poll(() => onServer(student)).toEqual(MOVED);
    await session.stop();
  });

  test('ACAD-F-002 ONB-F-006 closed once the server has the new term, Settings offers its subjects', async () => {
    const student = await studentBeforeTheMove();
    const { browser, userId } = student;
    const drafts = await offered(student);
    await browser.send(() => changeSemesterAction(TO_SEMESTER_2));

    const page = await browser.load(userId);
    expect(await academics(student)).toMatchObject({
      term: { semester: 2 },
      serverSubjectCount: 0,
      subjects: { termId: SEMESTER_2 },
    });
    await page.addSubjects(userId, drafts);
    const session = page.startSync();
    // Semester I's stay unarchived, and no screen shows them (Stage 3 clarification m).
    await expect.poll(() => onServer(student)).toEqual({ ...MOVED, archived: [] });
    await session.stop();
  });

  test('ACAD-F-002 in two tabs at the same moment, it adds nothing twice', async () => {
    const student = await studentBeforeTheMove();
    const { browser, page, userId } = student;
    const other = await browser.load(userId);
    const drafts = await offered(student);
    const results = await Promise.all(
      [page, other].map((tab) => browser.send(() => tab.moveSemester(userId, change, drafts))),
    );
    expect(results).toEqual([{ ok: true }, { ok: true }]);
    const session = other.startSync();
    await expect.poll(() => onServer(student)).toEqual(MOVED);
    await session.stop();
  });
});

/** Every subject on this device put away, not sent yet. */
async function archiveAll({ db, engine }: Device) {
  const now = systemClock.now().toISOString();
  for (const row of await db.subjects.toArray()) {
    await engine.save('subjects', { ...row, archived_at: now });
  }
}

/** The student moves on, on their other device. */
async function moveOn(device: Device, browser: PageBrowser) {
  await browser.send(() => changeSemesterAction(TO_SEMESTER_2));
  await archiveAll(device);
  await device.engine.save('subjects', subject(device, 'Java', { term_id: SEMESTER_2 }));
  await syncAll(device);
}

describe('ACAD-F-002 the student’s other device', () => {
  /** What Classes and Home say on this page, each time they say something else. */
  async function screens({ page, userId }: Before) {
    const said: string[] = [];
    let refresh: () => Promise<void> = () => Promise.resolve();
    function Screen() {
      const term = page.useTermMarks();
      refresh = page.useRefreshStudent();
      const names =
        term.state === 'ready' ? term.value?.marks.subjects.map(({ name }) => name) : [];
      const says =
        term.state === 'ready'
          ? (names?.sort().join(', ') ?? 'no term') || 'No subjects yet'
          : term.state;
      if (said.at(-1) !== says) said.push(says);
      return null;
    }
    render(createElement(page.SyncProvider, { userId, children: createElement(Screen) }));
    await expect.poll(() => said.at(-1)).toBe('DSA, Maths');
    return { said, refresh: () => refresh() };
  }

  test('ACAD-F-002 follows, and never says "No subjects yet", whichever half it hears of first', async () => {
    const student = await studentBeforeTheMove();
    const { said } = await screens(student);
    await moveOn(student.device, student.browser);
    // The pull brings the archived subjects; the term it read a moment ago is still the old one.
    window.dispatchEvent(new Event('focus'));
    await expect.poll(() => said.at(-1)).toBe('Java');
    expect(said).not.toContain('No subjects yet');
  });

  test('ACAD-F-002 the same when it hears of the new term before its subjects', async () => {
    const student = await studentBeforeTheMove();
    const { said, refresh } = await screens(student);
    await moveOn(student.device, student.browser);
    await refresh();
    await expect.poll(() => said.at(-1)).toBe('Java');
    expect(said).not.toContain('No subjects yet');
  });

  test('ACAD-F-002 a term with only archived subjects does end at "No subjects yet"', async () => {
    const student = await studentBeforeTheMove();
    const { said } = await screens(student);
    await archiveAll(student.device);
    await syncAll(student.device);
    window.dispatchEvent(new Event('focus'));
    await expect.poll(() => said.at(-1)).toBe('No subjects yet');
  });
});
