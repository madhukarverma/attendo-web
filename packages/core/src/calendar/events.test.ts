import { describe, expect, test } from 'vitest';
import { own, seedRecords, semesterOne, semesterTwo } from '../test-fixtures/calendar';
import { checkEvent, collegeEvents, eventsOn, type EventInput } from './events';

const titles = (events: readonly { title: string }[]) => events.map(({ title }) => title);

describe("CAL-F-001 which of the college's events a student sees", () => {
  const audience = {
    institutionId: 'nitt',
    programmeId: 'prog-mca',
    session: '2027-01',
    semester: 2,
  };
  const record = {
    institutionId: 'nitt',
    programmeId: null,
    session: null,
    semesters: null,
    status: 'published' as const,
    kind: 'event' as const,
    title: 'Convocation',
    startsOn: '2027-02-10',
    endsOn: '2027-02-10',
  };

  test.each([
    ['for everyone', {}],
    ['for their programme', { programmeId: 'prog-mca' }],
    ['for their session', { session: '2027-01' }],
    ['for their semester among others', { semesters: [2, 4] }],
  ])('CAL-F-001 one %s', (_whom, fields) => {
    const row = { ...record, ...fields };
    expect(collegeEvents([row], audience)).toEqual([{ ...row, source: 'official' }]);
  });

  test.each([
    ['of another college', { institutionId: 'other' }],
    ['of another programme', { programmeId: 'prog-msc' }],
    ['of another session', { session: '2026-07' }],
    ['of other semesters', { semesters: [4, 6] }],
    ['that is still a draft', { status: 'draft' as const }],
  ])('CAL-F-001 not one %s', (_whose, fields) => {
    expect(collegeEvents([{ ...record, ...fields }], audience)).toEqual([]);
  });

  test("CAL-F-001 in Semester II, none of Semester IV's and VI's in the college's calendar", () => {
    expect(semesterTwo).toHaveLength(35);
    expect(titles(semesterTwo).filter((title) => /Phase II|Semesters IV/.test(title))).toEqual([]);
    expect(collegeEvents(seedRecords, { ...audience, semester: 6 })).toHaveLength(42);
    expect(collegeEvents(seedRecords, { ...audience, semester: 4 })).toHaveLength(36);
  });
});

describe("CAL-F-001 a day's agenda", () => {
  test('CAL-F-001 its events by importance, whoever added them', () => {
    const events = [
      own('deadline', 'Form', '2026-09-16'),
      own('event', 'Talk', '2026-09-16'),
      own('classes_start', 'Start', '2026-09-16'),
      own('holiday', 'Home', '2026-09-16'),
      own('holiday', 'Next day', '2026-09-17'),
      ...semesterOne,
    ];
    expect(titles(eventsOn(events, '2026-09-16'))).toEqual([
      'Home',
      '1st Assessment',
      'Start',
      'Talk',
      'Form',
    ]);
  });

  test('CAL-F-001 of one kind, the earlier start, the shorter event, then the title', () => {
    const events = [
      own('exam', 'B', '2026-09-16', '2026-09-18'),
      own('exam', 'A', '2026-09-16', '2026-09-18'),
      own('exam', 'Short', '2026-09-16', '2026-09-17'),
      own('exam', 'Early', '2026-09-15', '2026-09-20'),
    ];
    expect(titles(eventsOn(events, '2026-09-16'))).toEqual(['Early', 'Short', 'A', 'B']);
  });

  test('CAL-F-001 an event is there from its first day to its last', () => {
    const at = (date: string) => titles(eventsOn(semesterOne, date));
    expect(at('2026-09-15')).toEqual([]);
    expect(at('2026-09-16')).toEqual(['1st Assessment']);
    expect(at('2026-09-18')).toEqual(['1st Assessment']);
    expect(at('2026-09-19')).toEqual([]);
  });
});

describe('CAL-F-002 what the form of an event takes', () => {
  const entry: EventInput = {
    title: 'DSA quiz',
    kind: 'exam',
    startsOn: '2026-10-31',
    endsOn: '2026-11-02',
    note: '',
  };

  test('CAL-F-002 a title, a kind and two dates are enough, one day too', () => {
    expect(checkEvent(entry)).toEqual({ ok: true, fields: { ...entry, note: null } });
    expect(checkEvent({ ...entry, endsOn: '2026-10-31' })).toMatchObject({ ok: true });
  });

  test('CAL-F-002 title and note are saved as they can be kept, up to 120 and 500', () => {
    expect(
      checkEvent({ ...entry, title: ' DSA\u0000 quiz ', note: ' Units 1, 2\n' }),
    ).toMatchObject({
      fields: { title: 'DSA quiz', note: 'Units 1, 2' },
    });
    const longest = { ...entry, title: '🎓'.repeat(120), note: '🎓'.repeat(500) };
    expect(checkEvent(longest)).toMatchObject({ ok: true });
    expect(checkEvent({ ...entry, title: 'x'.repeat(121), note: 'x'.repeat(501) })).toEqual({
      ok: false,
      errors: [
        { path: 'title', problem: 'too_long' },
        { path: 'note', problem: 'too_long' },
      ],
    });
  });

  test('CAL-F-002 each empty field says so, in the form order', () => {
    expect(checkEvent({ ...entry, title: ' ', startsOn: '', endsOn: '' })).toEqual({
      ok: false,
      errors: [
        { path: 'title', problem: 'required' },
        { path: 'startsOn', problem: 'required' },
        { path: 'endsOn', problem: 'required' },
      ],
    });
    expect(checkEvent({ ...entry, startsOn: '2026-02-30' })).toEqual({
      ok: false,
      errors: [{ path: 'startsOn', problem: 'required' }],
    });
  });

  test('CAL-F-002 a mistyped year says so on its own field, not that the end comes first', () => {
    const days = (startsOn: string, endsOn: string) => {
      const checked = checkEvent({ ...entry, startsOn, endsOn });
      return checked.ok ? [] : checked.errors;
    };
    expect(days('2000-01-01', '2099-12-31')).toEqual([]);
    expect(days('0202-10-31', '2026-11-02')).toEqual([
      { path: 'startsOn', problem: 'out_of_range' },
    ]);
    expect(days('2206-10-31', '2026-11-02')).toEqual([
      { path: 'startsOn', problem: 'out_of_range' },
    ]);
    expect(days('2026-10-31', '0202-11-02')).toEqual([{ path: 'endsOn', problem: 'out_of_range' }]);
    expect(days('1999-12-31', '2100-01-01')).toEqual([
      { path: 'startsOn', problem: 'out_of_range' },
      { path: 'endsOn', problem: 'out_of_range' },
    ]);
  });

  test('CAL-F-002 CAL-411 an end before the start', () => {
    expect(checkEvent({ ...entry, endsOn: '2026-10-30' })).toEqual({
      ok: false,
      errors: [{ path: 'endsOn', problem: 'CAL-411' }],
    });
  });
});
