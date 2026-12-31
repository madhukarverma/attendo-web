import { describe, expect, test } from 'vitest';
import { fixedClock, TEST_NOW } from './clock';
import {
  attendanceMarkId,
  habitCheckinId,
  ID_NAMESPACE,
  newId,
  syllabusProgressId,
  userPreferencesId,
} from './ids';
import * as core from './index';

const USER = '0199a1b2-3c4d-7e5f-8a9b-0c1d2e3f4a5b';
const SUBJECT = '5b2e1c0a-9d8f-4e7d-a6c5-b4a392817f6e';
const HABIT = '3f0c9a7e-1b2d-4c5e-8f6a-7b8c9d0e1f2a';
const COURSE_UNIT = 'a1b2c3d4-e5f6-4a7b-9c8d-0e1f2a3b4c5d';

// Expected IDs computed independently with Python's standard library, not with the uuid package:
//   python3 -I -c 'import uuid; ns = uuid.UUID("6f9619ff-8b86-4d11-b42d-00c04fc964ff");
//     print(uuid.uuid5(ns, "<user>|<subject>|2026-09-15"))'
// and the same for each natural key below (spec 4.4.3 formats, "|" between the parts).
const VECTORS = {
  attendance: '19055e7f-60f2-54d3-98b9-8068805fc029', // USER|SUBJECT|2026-09-15
  attendanceNextDay: 'ca65bb1f-d167-5344-85aa-1d97e5021f38', // USER|SUBJECT|2026-09-16
  habit: 'c682eece-dcbb-521e-9459-92c4e84992f6', // HABIT|2026-09-15
  syllabus: '3cb20918-f9ea-572e-b060-867898dfe253', // USER|COURSE_UNIT
};

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The version nibble (bits 48 to 51) of a UUID string. */
function version(id: string): string {
  return id.charAt(14);
}

/** The variant bits (64 and 65) are 10: the 17th hex digit is 8, 9, a or b. */
function hasRfcVariant(id: string): boolean {
  return ['8', '9', 'a', 'b'].includes(id.charAt(19));
}

/** The Unix-epoch milliseconds a v7 UUID carries in its first 48 bits. */
function v7Millis(id: string): number {
  return Number.parseInt(id.replaceAll('-', '').slice(0, 12), 16);
}

describe('4.4.3 natural-key IDs (UUID v5)', () => {
  test('4.4.3 the namespace is the spec constant', () => {
    expect(ID_NAMESPACE).toBe('6f9619ff-8b86-4d11-b42d-00c04fc964ff');
  });

  test('4.4.3 attendance mark id is v5(ns, user_id|subject_id|date)', () => {
    expect(attendanceMarkId(USER, SUBJECT, '2026-09-15')).toBe(VECTORS.attendance);
    expect(attendanceMarkId(USER, SUBJECT, '2026-09-16')).toBe(VECTORS.attendanceNextDay);
  });

  test('4.4.3 habit checkin id is v5(ns, habit_id|date)', () => {
    expect(habitCheckinId(HABIT, '2026-09-15')).toBe(VECTORS.habit);
  });

  test('4.4.3 syllabus progress id is v5(ns, user_id|course_unit_id)', () => {
    expect(syllabusProgressId(USER, COURSE_UNIT)).toBe(VECTORS.syllabus);
  });

  test('4.4.3 user preferences id equals the user id', () => {
    expect(userPreferencesId(USER)).toBe(USER);
  });

  test('4.4.3 attendance mark id is stable: two devices build the same id', () => {
    const deviceA = attendanceMarkId(USER, SUBJECT, '2026-09-15');
    const deviceB = attendanceMarkId(USER.toUpperCase(), SUBJECT.toUpperCase(), '2026-09-15');
    expect(deviceB).toBe(deviceA);
    expect(syllabusProgressId(USER.toUpperCase(), COURSE_UNIT)).toBe(VECTORS.syllabus);
    expect(habitCheckinId(HABIT.toUpperCase(), '2026-09-15')).toBe(VECTORS.habit);
    expect(userPreferencesId(USER.toUpperCase())).toBe(USER);
  });

  test('4.4.3 natural-key ids are version 5 with the RFC variant', () => {
    for (const id of Object.values(VECTORS)) {
      expect(id).toMatch(UUID_SHAPE);
      expect(version(id)).toBe('5');
      expect(hasRfcVariant(id)).toBe(true);
    }
  });

  test('4.4.3 any UUID text form is accepted as a key part, not only RFC versions', () => {
    const seeded = '00000000-0000-0000-0000-000000000001';
    expect(syllabusProgressId(USER, seeded)).toMatch(UUID_SHAPE);
  });

  test('4.4.3 a key part that is not a UUID is rejected', () => {
    expect(() => attendanceMarkId('user-1', SUBJECT, '2026-09-15')).toThrow(TypeError);
    expect(() => attendanceMarkId(USER, `{${SUBJECT}}`, '2026-09-15')).toThrow(TypeError);
    expect(() => habitCheckinId('', '2026-09-15')).toThrow(TypeError);
    expect(() => syllabusProgressId(USER, SUBJECT.replaceAll('-', ''))).toThrow(TypeError);
    expect(() => userPreferencesId(` ${USER}`)).toThrow(TypeError);
  });

  test('4.4.3 a date that is not a real YYYY-MM-DD day is rejected', () => {
    for (const date of [
      '2026-9-15',
      '15-09-2026',
      '2026-09-15T00:00:00Z',
      '2026-02-29',
      '2026-13-01',
      '2026-04-31',
      '',
    ]) {
      expect(() => attendanceMarkId(USER, SUBJECT, date), date).toThrow(RangeError);
    }
    expect(() => habitCheckinId(HABIT, '2028-02-29')).not.toThrow();
  });
});

describe('4.4.3 new-row IDs (UUID v7)', () => {
  test('4.4.3 newId is a version 7 UUID with the RFC variant', () => {
    for (const id of [newId(), newId(fixedClock())]) {
      expect(id).toMatch(UUID_SHAPE);
      expect(version(id)).toBe('7');
      expect(hasRfcVariant(id)).toBe(true);
    }
  });

  test('14.3 newId encodes the fixed clock time in its first 48 bits', () => {
    const id = newId(fixedClock());
    expect(v7Millis(id)).toBe(Date.parse(TEST_NOW));
    expect(id.startsWith('01a0a31d-46c0-7')).toBe(true);
  });

  test('4.4.3 newId sorts in time order as the clock moves forward', () => {
    const start = Date.parse(TEST_NOW);
    const ids = [0, 1, 2, 1_000, 60_000, 86_400_000].map((offset) =>
      newId(fixedClock(start + offset)),
    );
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('4.4.3 newId never repeats, even with a stopped clock', () => {
    const clock = fixedClock();
    const ids = new Set(Array.from({ length: 1_000 }, () => newId(clock)));
    expect(ids.size).toBe(1_000);
  });

  test('4.4.3 newId uses the system clock by default', () => {
    const before = Date.now();
    const millis = v7Millis(newId());
    expect(millis).toBeGreaterThanOrEqual(before);
    expect(millis).toBeLessThanOrEqual(Date.now());
  });
});

test('4.2 the public entry exports the Clock, the ID helpers and the rules of Stages 1 to 3', () => {
  expect(Object.keys(core).sort()).toEqual([
    'DISPLAY_NAME_MAX_LENGTH',
    'DISPLAY_NAME_MIN_LENGTH',
    'EVENT_NOTE_MAX_LENGTH',
    'EVENT_TITLE_MAX_LENGTH',
    'FIRST_DATE',
    'ID_NAMESPACE',
    'LAST_DATE',
    'ONBOARDING_STEP_COUNT',
    'PASSWORD_MAX_BYTES',
    'PASSWORD_MIN_LENGTH',
    'PERSONAL_EVENT_KINDS',
    'SLOT_ROOM_MAX_LENGTH',
    'SUBJECT_CODE_MAX_LENGTH',
    'SUBJECT_COLOR_COUNT',
    'SUBJECT_NAME_MAX_LENGTH',
    'SWIPE_MARKS',
    'TEST_NOW',
    'addDays',
    'attendanceMarkId',
    'attendanceTone',
    'availableSemesters',
    'buildSubjectDrafts',
    'canToggleDouble',
    'cardsInOrder',
    'checkDisplayName',
    'checkEvent',
    'checkPassword',
    'checkSlot',
    'checkSubject',
    'cleanText',
    'codePointLength',
    'collegeEvents',
    'countMarked',
    'courseDrafts',
    'courseOutlook',
    'coursesToAdd',
    'createSummaryMemo',
    'dayBlock',
    'dayOff',
    'dayPlan',
    'dayStripRange',
    'daySubjects',
    'dayTint',
    'daysOf',
    'displayPercent',
    'dropUndo',
    'eventsOn',
    'fixedClock',
    'greeting',
    'habitCheckinId',
    'initial',
    'isIsoDate',
    'isLab',
    'isLocalTime',
    'isWeekend',
    'isoWeekday',
    'kindsOn',
    'localDate',
    'localTime',
    'markBlock',
    'mascotLine',
    'monthWeeks',
    'moveCard',
    'newId',
    'nextClass',
    'nextColorIndex',
    'nickname',
    'normaliseDisplayName',
    'onboardingStep',
    'overallPercent',
    'overlapping',
    'passwordStrength',
    'pentoseMood',
    'phosphateMood',
    'recordUndo',
    'returnUndo',
    'selectableInstitutions',
    'semesterMoveOffer',
    'semesterMovePutOff',
    'sessionDates',
    'shortName',
    'showCard',
    'slotsOfSubjects',
    'slotsOn',
    'soleOptionId',
    'statusLine',
    'subjectChoices',
    'swipeCommit',
    'swipeKeyAction',
    'swipeLean',
    'swipedBy',
    'syllabusProgressId',
    'systemClock',
    'tapStatus',
    'termForSemester',
    'toggleDouble',
    'upcomingExams',
    'userPreferencesId',
    'weekdaysShown',
  ]);
});
