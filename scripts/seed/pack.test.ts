import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { formatProblem, SeedError } from './csv.ts';
import { SEED_DIR } from './files.ts';
import { isIsoDate, loadPack, PACK_FILES, type Pack } from './pack.ts';
import { seedId } from './sql.ts';

const realPack = loadPack((file) => readFileSync(path.join(SEED_DIR, file), 'utf8'));

const INSTITUTION_HEADER =
  'slug,name,short_name,city,state,country,timezone,weekend_days,min_attendance_percent,grading_mode,programme_code,programme_name,programme_semesters,batch_label';
const INSTITUTION_ROW =
  'nitt,National Institute of Technology Tiruchirappalli,NIT Trichy,Tiruchirappalli,Tamil Nadu,IN,Asia/Kolkata,"6,7",75,relative,MCA,Master of Computer Applications,6,MCA 2026-29';
const COURSES_HEADER = 'code,name,short_name,type,semester,lecture_hours,credits,elective_group';
const CURRICULUM_HEADER = 'code,name,hours,type,assessment,outcomes,unit,unit_title,topics';
const CALENDAR_HEADER = 'date,end_date,kind,title,semesters';
const TERMS_HEADER = 'name,semester,starts_on,ends_on,session,calendar_file';

const lines = (...rows: string[]): string => `${rows.join('\n')}\n`;

/** A small valid pack; each test replaces one file to break one rule. */
const BASE: Record<string, string> = {
  [PACK_FILES.institution]: lines(INSTITUTION_HEADER, INSTITUTION_ROW),
  [PACK_FILES.gradingScheme]: lines('letter,grade_points,passing', 'S,10,true', 'F,0,false'),
  [PACK_FILES.terms]: lines(
    TERMS_HEADER,
    'July 2026 session,1,2026-08-13,2026-12-17,2026-07,cal_july.csv',
  ),
  [PACK_FILES.courses]: lines(
    COURSES_HEADER,
    'CA711,Problem Solving and Programming,Python,theory,1,40,3,',
    'CA701,Problem Solving Lab using Python,,lab,1,,2,',
    'CA7A1,Data Science,Data Sci,elective,,45,3,A',
  ),
  [PACK_FILES.electiveSlots]: lines('semester,slot,elective_group,credits', '3,Elective-I,A,3'),
  [PACK_FILES.curriculum]: lines(
    CURRICULUM_HEADER,
    'CA711,Problem Solving and Programming,40 hours,Core (PC),"CA, EA","to write code; To build modules.",I,Basics,"Lists, tuples (immutable, ordered), and dictionaries."',
    'CA711,Problem Solving and Programming,40 hours,Core (PC),"CA, EA","to write code; To build modules.",II,Files,"Files, along with exceptions"',
  ),
  'cal_july.csv': lines(
    CALENDAR_HEADER,
    '2026-08-13,,CLASSES_START,Commencement of class work,',
    '2026-09-04,2026-09-06,HOLIDAY,Sportsfete,"1,3"',
  ),
};

function load(overrides: Record<string, string | undefined> = {}): Pack {
  const files: Record<string, string | undefined> = { ...BASE, ...overrides };
  return loadPack((file) => {
    const text = files[file];
    if (text === undefined) throw new Error(`missing ${file}`);
    return text;
  });
}

function problems(overrides: Record<string, string | undefined>): string[] {
  try {
    load(overrides);
  } catch (error) {
    if (error instanceof SeedError) return error.problems.map(formatProblem);
    throw error;
  }
  return [];
}

test('6.9 the NIT Trichy pack has every row the spec lists', () => {
  const pack = realPack;
  assert.equal(pack.institution.slug, 'nitt');
  assert.equal(pack.institution.shortName, 'NIT Trichy');
  assert.deepEqual(pack.institution.weekendDays, [6, 7]);
  assert.equal(pack.institution.minAttendancePercent, 75);
  assert.equal(pack.institution.timezone, 'Asia/Kolkata');
  assert.equal(pack.programme.code, 'MCA');
  assert.equal(pack.programme.durationSemesters, 6);
  assert.equal(pack.programme.batchLabel, 'MCA 2026-29');
  assert.equal(pack.courses.length, 59);
  assert.equal(pack.courses.filter((course) => course.type === 'elective').length, 26);
  assert.equal(pack.courses.filter((course) => course.semesterNumber !== null).length, 33);
  assert.equal(pack.electiveSlots.length, 5);
  assert.equal(pack.terms.length, 2);
  assert.equal(pack.gradingScheme.entries.length, 7);
  assert.deepEqual(
    pack.calendars.map((calendar) => [calendar.file, calendar.session, calendar.events.length]),
    [
      ['nitt_academic_calendar_2026_july.csv', '2026-07', 31],
      ['nitt_academic_calendar_2027_jan.csv', '2027-01', 42],
    ],
  );
});

test('6.9 terms: July 2026 Semester I and January 2027 Semester II, published', () => {
  assert.deepEqual(
    realPack.terms.map((term) => [
      term.name,
      term.semesterNumber,
      term.session,
      term.startsOn,
      term.endsOn,
      term.status,
    ]),
    [
      ['July 2026 session', 1, '2026-07', '2026-08-13', '2026-12-17', 'published'],
      ['January 2027 session', 2, '2027-01', '2027-01-04', '2027-05-14', 'published'],
    ],
  );
});

test('6.9 courses: blank lecture hours become null, electives have no semester', () => {
  const byCode = new Map(realPack.courses.map((course) => [course.code, course]));
  assert.equal(byCode.get('CA725')?.lectureHours, null);
  assert.equal(byCode.get('CA727')?.lectureHours, null);
  assert.equal(byCode.get('CA701')?.lectureHours, null);
  assert.equal(byCode.get('CA711')?.lectureHours, 40);
  assert.equal(byCode.get('CA750')?.credits, 12);
  assert.equal(byCode.get('CA750')?.type, 'other');
  assert.deepEqual(
    [byCode.get('CA7D8')?.semesterNumber, byCode.get('CA7D8')?.electiveGroup],
    [null, 'D'],
  );
  assert.deepEqual(
    realPack.electiveSlots.map((slot) => [slot.semesterNumber, slot.name, slot.electiveGroup]),
    [
      [3, 'Elective-I', 'A'],
      [4, 'Elective-II', 'A'],
      [4, 'Elective-III', 'B'],
      [5, 'Elective-IV', 'C'],
      [5, 'Elective-V', 'D'],
    ],
  );
});

test('6.9 curriculum: units and outcomes for the 57 courses with a syllabus page', () => {
  const codes = new Map(realPack.courses.map((course) => [course.id, course.code]));
  const withUnits = new Set(realPack.units.map((unit) => codes.get(unit.courseId)));
  assert.equal(withUnits.size, 57);
  assert.equal(withUnits.has('CA749'), false);
  assert.equal(withUnits.has('CA750'), false);
  assert.equal(new Set(realPack.outcomes.map((outcome) => outcome.courseId)).size, 57);
  assert.equal(realPack.units.length, 249);
  const lab = realPack.units.filter((unit) => codes.get(unit.courseId) === 'CA70B');
  assert.deepEqual(
    lab.map((unit) => [unit.unitNumber, unit.title, unit.position]),
    [
      ['I', 'Android', 1],
      ['II', 'iOS', 2],
    ],
  );
  assert.ok(realPack.units.every((unit) => unit.topics.length > 0));
});

test('6.9 calendars: kinds lowercased, blank end date is the same day, semester tags kept', () => {
  const july = realPack.calendars[0]?.events ?? [];
  const january = realPack.calendars[1]?.events ?? [];
  const start = july.find((event) => event.title === 'Commencement of class work');
  assert.deepEqual([start?.kind, start?.startsOn, start?.endsOn, start?.semesters], [
    'classes_start',
    '2026-08-13',
    '2026-08-13',
    null,
  ]);
  const controlSheet = january.find((event) => event.title.includes('(Semesters IV and VI)'));
  assert.deepEqual(controlSheet?.semesters, [4, 6]);
  const thesis = january.find((event) => event.title.startsWith('Project Phase II thesis'));
  assert.deepEqual(thesis?.semesters, [6]);
  const events = [...july, ...january];
  assert.deepEqual(
    [...new Set(events.map((event) => [event.programmeId, event.status, event.note].join('|')))],
    [`${realPack.programme.id}|published|`],
  );
});

test('6.9 IDs are deterministic UUID v5 values of the natural keys', () => {
  const again = loadPack((file) => readFileSync(path.join(SEED_DIR, file), 'utf8'));
  assert.deepEqual(again, realPack);
  assert.equal(realPack.institution.id, seedId('institutions', 'nitt'));
  assert.equal(realPack.courses[0]?.id, seedId('courses', 'nitt', 'MCA', 'CA711'));
  assert.equal(realPack.terms[1]?.id, seedId('terms', 'nitt', 'MCA', '2027-01', '2'));
  const all = [
    realPack.institution.id,
    realPack.programme.id,
    realPack.gradingScheme.id,
    ...realPack.terms.map((row) => row.id),
    ...realPack.courses.map((row) => row.id),
    ...realPack.electiveSlots.map((row) => row.id),
    ...realPack.units.map((row) => row.id),
    ...realPack.outcomes.map((row) => row.id),
    ...realPack.calendars.flatMap((calendar) => calendar.events.map((row) => row.id)),
  ];
  assert.equal(new Set(all).size, all.length);
});

test('20.3 the small pack applies the topic and outcome rules', () => {
  const pack = load();
  assert.deepEqual(
    pack.units.map((unit) => unit.topics),
    [['Lists', 'Tuples (immutable, ordered)', 'Dictionaries'], ['Files', 'Exceptions']],
  );
  assert.deepEqual(
    pack.outcomes.map((outcome) => [outcome.position, outcome.text]),
    [
      [1, 'To write code'],
      [2, 'To build modules'],
    ],
  );
  assert.equal(pack.courses[1]?.shortName, null);
  assert.equal(pack.gradingScheme.name, 'NIT Trichy grading');
  assert.deepEqual(pack.gradingScheme.entries[1], { letter: 'F', grade_points: 0, passing: false });
});

test('6.9 institution problems are reported with file and line', () => {
  const file = PACK_FILES.institution;
  assert.deepEqual(problems({ [file]: lines(INSTITUTION_HEADER) }), [
    'seed/institution_nitt.csv:2: the institution row is missing',
  ]);
  assert.deepEqual(problems({ [file]: lines(INSTITUTION_HEADER, INSTITUTION_ROW, INSTITUTION_ROW) }), [
    'seed/institution_nitt.csv:3: a pack has exactly one institution row',
  ]);
  const broken = INSTITUTION_ROW.replace('Asia/Kolkata', 'Mars/Base')
    .replace(',IN,', ',India,')
    .replace(',75,', ',0,')
    .replace('relative', 'curved');
  assert.deepEqual(problems({ [file]: lines(INSTITUTION_HEADER, broken) }), [
    'seed/institution_nitt.csv:2: timezone must be an IANA time zone, found "Mars/Base"',
    'seed/institution_nitt.csv:2: country must be a two-letter country code, found "India"',
    'seed/institution_nitt.csv:2: min_attendance_percent must be a whole number from 1 to 100, found "0"',
    'seed/institution_nitt.csv:2: grading_mode must be one of absolute, relative, found "curved"',
  ]);
  assert.deepEqual(problems({ [file]: 'slug\nnitt\n' }), [
    `seed/institution_nitt.csv:1: the header must be "${INSTITUTION_HEADER}", found "slug"`,
  ]);
  assert.deepEqual(problems({ [file]: lines(INSTITUTION_HEADER, '"nitt') }), [
    'seed/institution_nitt.csv:2: a quoted field is never closed',
  ]);
});

test('6.9 grading problems: absolute mode needs min_percent; letters and passing checked', () => {
  const absolute = INSTITUTION_ROW.replace('relative', 'absolute');
  assert.deepEqual(problems({ [PACK_FILES.institution]: lines(INSTITUTION_HEADER, absolute) }), [
    'seed/nitt_grading_scheme.csv:1: grading_mode is absolute, so the grading scheme needs a min_percent column',
  ]);
  assert.deepEqual(
    problems({ [PACK_FILES.gradingScheme]: lines('letter,grade_points,passing', 'S,10,yes', 'S,x,true') }),
    [
      'seed/nitt_grading_scheme.csv:2: passing must be one of true, false, found "yes"',
      'seed/nitt_grading_scheme.csv:3: letter S appears twice',
      'seed/nitt_grading_scheme.csv:3: grade_points must be a number like 3 or 3.5, found "x"',
    ],
  );
  assert.deepEqual(problems({ [PACK_FILES.gradingScheme]: lines('letter,grade_points,passing') }), [
    'seed/nitt_grading_scheme.csv:2: the grading scheme has no letters',
  ]);
});

test('6.9 term problems: dates, order, duplicates, range and calendar files', () => {
  assert.deepEqual(
    problems({
      [PACK_FILES.terms]: lines(
        TERMS_HEADER,
        'A,1,2026-02-30,2026-12-17,2026-07,cal_july.csv',
        'B,1,2026-12-17,2026-08-13,2026-07,cal_july.csv',
        'C,7,2027-01-04,2027-05-14,2027-13,Cal.csv',
      ),
    }),
    [
      'seed/nitt_mca_terms.csv:2: starts_on must be a real date as YYYY-MM-DD, found "2026-02-30"',
      'seed/nitt_mca_terms.csv:3: ends_on is before starts_on',
      'seed/nitt_mca_terms.csv:3: semester 1 already has a term in 2026-07',
      'seed/nitt_mca_terms.csv:4: semester must be a whole number from 1 to 6, found "7"',
      'seed/nitt_mca_terms.csv:4: session must be a session like 2027-01, found "2027-13"',
      'seed/nitt_mca_terms.csv:4: calendar_file must be a CSV file name in seed/, found "Cal.csv"',
      "seed/nitt_mca_terms.csv:4: calendar_file Cal.csv doesn't exist in seed/",
    ],
  );
  assert.deepEqual(
    problems({
      [PACK_FILES.terms]: lines(
        TERMS_HEADER,
        'A,1,2026-08-13,2026-12-17,2026-07,cal_july.csv',
        'B,2,2027-01-04,2027-05-14,2027-01,cal_july.csv',
      ),
    }),
    ['seed/nitt_mca_terms.csv:3: cal_july.csv is already the calendar of session 2026-07'],
  );
});

test('6.9 course problems: types, semesters, groups, duplicates and numbers', () => {
  assert.deepEqual(
    problems({
      [PACK_FILES.courses]: lines(
        COURSES_HEADER,
        'CA711,Problem Solving and Programming,Python,seminar,1,40,3,',
        'CA711,Duplicate,,theory,9,0,3.25,A',
        'CA7A1,Data Science,,elective,3,45,3,E',
        'ca1,,,lab,1,,,',
      ),
    }),
    [
      'seed/nitt_mca_courses.csv:2: type must be one of theory, lab, elective, other, found "seminar"',
      'seed/nitt_mca_courses.csv:3: course CA711 appears twice',
      'seed/nitt_mca_courses.csv:3: semester must be a whole number from 1 to 6, found "9"',
      'seed/nitt_mca_courses.csv:3: only electives have an elective_group',
      'seed/nitt_mca_courses.csv:3: lecture_hours must be a whole number from 1 to 999, found "0"',
      'seed/nitt_mca_courses.csv:3: credits must be a number like 3 or 3.5, found "3.25"',
      'seed/nitt_mca_courses.csv:4: an elective has no semester; its elective slots place it',
      'seed/nitt_mca_courses.csv:4: elective_group must be one of A, B, C, D, found "E"',
      'seed/nitt_mca_courses.csv:5: code must be capital letters and digits, found "ca1"',
      'seed/nitt_mca_courses.csv:5: name is required',
      'seed/nitt_mca_elective_slots.csv:2: no elective course is in group A',
    ],
  );
});

test('6.9 elective slot problems: duplicate names and missing groups', () => {
  assert.deepEqual(
    problems({
      [PACK_FILES.electiveSlots]: lines(
        'semester,slot,elective_group,credits',
        '3,Elective-I,A,3',
        '4,Elective-I,B,3',
      ),
    }),
    [
      'seed/nitt_mca_elective_slots.csv:3: slot Elective-I appears twice',
      'seed/nitt_mca_elective_slots.csv:3: no elective course is in group B',
    ],
  );
});

test('6.9 curriculum problems: unknown courses, differing outcomes, empty topics, repeats', () => {
  const row = (code: string, outcomes: string, unit: string, topics: string): string =>
    `${code},Problem Solving and Programming,40 hours,Core (PC),CA,"${outcomes}",${unit},Basics,"${topics}"`;
  assert.deepEqual(
    problems({
      [PACK_FILES.curriculum]: lines(
        CURRICULUM_HEADER,
        row('CA711', 'One; Two', 'I', 'Lists'),
        row('CA711', 'One; Three', 'II', ' , .'),
        row('CA711', 'One; Two', 'I', 'Sets'),
        row('CA999', 'One', 'I', 'Lists'),
        row('CA701', ';', 'I', 'Lists'),
      ),
    }),
    [
      'seed/nitt_mca_curriculum.csv:3: topics is empty',
      'seed/nitt_mca_curriculum.csv:3: outcomes differ from the first row of CA711',
      'seed/nitt_mca_curriculum.csv:4: unit I of CA711 appears twice',
      "seed/nitt_mca_curriculum.csv:5: course CA999 isn't in the courses file",
      'seed/nitt_mca_curriculum.csv:6: name "Problem Solving and Programming" differs from the courses file: "Problem Solving Lab using Python"',
      'seed/nitt_mca_curriculum.csv:6: outcomes is empty',
    ],
  );
});

test('6.9 calendar problems: kinds, dates, titles, semesters and duplicates', () => {
  const long = 'x'.repeat(121);
  assert.deepEqual(
    problems({
      'cal_july.csv': lines(
        CALENDAR_HEADER,
        '2026-08-13,,PARTY,Fun,',
        '2026-09-06,2026-09-04,HOLIDAY,Backwards,',
        `2026-09-10,,EVENT,${long},`,
        '2026-09-11,,EVENT,Tagged,"1,7"',
        '2026-09-12,,EVENT,Twice,"2,2"',
        '2026-09-13,,EVENT,Same,',
        '2026-09-13,,EVENT,Same,',
        '13/09/2026,,EVENT,Format,',
      ),
    }),
    [
      'seed/cal_july.csv:2: kind must be one of classes_start, classes_end, holiday, exam, deadline, event, found "party"',
      'seed/cal_july.csv:3: end_date is before date',
      'seed/cal_july.csv:4: title is longer than 120 characters',
      'seed/cal_july.csv:5: semesters must list whole numbers from 1 to 6, found "1,7"',
      'seed/cal_july.csv:6: semesters lists a number twice: "2,2"',
      'seed/cal_july.csv:8: the event "Same" on 2026-09-13 appears twice',
      'seed/cal_july.csv:9: date must be a real date as YYYY-MM-DD, found "13/09/2026"',
    ],
  );
});

test('6.9 every file must exist, and missing files are reported', () => {
  assert.deepEqual(problems({ [PACK_FILES.courses]: undefined }).slice(0, 1), [
    'seed/nitt_mca_courses.csv:1: the file is missing',
  ]);
});

test('6.9 isIsoDate accepts only real calendar dates', () => {
  assert.equal(isIsoDate('2028-02-29'), true);
  assert.equal(isIsoDate('2027-02-29'), false);
  assert.equal(isIsoDate('2027-1-04'), false);
  assert.equal(isIsoDate(''), false);
});
