// Reads and validates one college pack from the CSVs in seed/ (spec 6.2, 6.9, 19.1). Every
// problem is collected with its file and line, then thrown together as one SeedError, so a bad
// edit is reported in full rather than one error at a time.
import { readTable, SeedError, type CsvRow, type Problem } from './csv.ts';
import { splitOutcomes, splitTopics } from './curriculum.ts';
import { seedId } from './sql.ts';

/** The CSV files of the NIT Trichy MCA pack. Calendar files are named by the terms file. */
export const PACK_FILES = {
  institution: 'institution_nitt.csv',
  gradingScheme: 'nitt_grading_scheme.csv',
  terms: 'nitt_mca_terms.csv',
  courses: 'nitt_mca_courses.csv',
  electiveSlots: 'nitt_mca_elective_slots.csv',
  curriculum: 'nitt_mca_curriculum.csv',
} as const;

export type PackFiles = { readonly [K in keyof typeof PACK_FILES]: string };

/** Returns a seed file's text; throws when it doesn't exist. */
export type ReadSeedFile = (file: string) => string;

const COURSE_TYPES = ['theory', 'lab', 'elective', 'other'] as const;
const CALENDAR_KINDS = [
  'classes_start',
  'classes_end',
  'holiday',
  'exam',
  'deadline',
  'event',
] as const;
const GRADING_MODES = ['absolute', 'relative'] as const;
const ELECTIVE_GROUPS = ['A', 'B', 'C', 'D'] as const;

type CourseType = (typeof COURSE_TYPES)[number];
type CalendarKind = (typeof CALENDAR_KINDS)[number];
type GradingMode = (typeof GRADING_MODES)[number];

interface Institution {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  country: string;
  timezone: string;
  weekendDays: number[];
  minAttendancePercent: number;
  status: 'active';
}

interface Programme {
  id: string;
  institutionId: string;
  code: string;
  name: string;
  durationSemesters: number;
  batchLabel: string;
}

interface GradeEntry {
  letter: string;
  grade_points: number;
  passing: boolean;
}

interface GradingScheme {
  id: string;
  institutionId: string;
  name: string;
  mode: GradingMode;
  entries: GradeEntry[];
}

interface Term {
  id: string;
  programmeId: string;
  name: string;
  semesterNumber: number;
  session: string;
  startsOn: string;
  endsOn: string;
  status: 'published';
  calendarFile: string;
}

interface Course {
  id: string;
  programmeId: string;
  code: string;
  name: string;
  shortName: string | null;
  type: CourseType;
  semesterNumber: number | null;
  lectureHours: number | null;
  credits: number | null;
  electiveGroup: string | null;
}

interface ElectiveSlot {
  id: string;
  programmeId: string;
  semesterNumber: number;
  name: string;
  electiveGroup: string;
  credits: number;
}

interface CourseUnit {
  id: string;
  courseId: string;
  unitNumber: string;
  title: string;
  topics: string[];
  position: number;
}

interface CourseOutcome {
  id: string;
  courseId: string;
  position: number;
  text: string;
}

interface CalendarEvent {
  id: string;
  institutionId: string;
  programmeId: string;
  session: string;
  semesters: number[] | null;
  startsOn: string;
  endsOn: string;
  kind: CalendarKind;
  title: string;
  note: null;
  status: 'published';
}

interface Calendar {
  file: string;
  session: string;
  events: CalendarEvent[];
}

export interface Pack {
  files: PackFiles;
  institution: Institution;
  programme: Programme;
  gradingScheme: GradingScheme;
  terms: Term[];
  courses: Course[];
  electiveSlots: ElectiveSlot[];
  units: CourseUnit[];
  outcomes: CourseOutcome[];
  calendars: Calendar[];
}

/** Reads typed values from one CSV row, recording problems against its file and line. */
class RowReader {
  readonly file: string;
  readonly row: CsvRow;
  readonly problems: Problem[];

  constructor(file: string, row: CsvRow, problems: Problem[]) {
    this.file = file;
    this.row = row;
    this.problems = problems;
  }

  problem(message: string): void {
    this.problems.push({ file: this.file, line: this.row.line, message });
  }

  raw(column: string): string {
    return (this.row.values[column] ?? '').trim();
  }

  text(column: string, maxLength = Infinity): string {
    const value = this.raw(column);
    if (value === '') this.problem(`${column} is required`);
    else if (codePointLength(value) > maxLength) {
      this.problem(`${column} is longer than ${String(maxLength)} characters`);
    }
    return value;
  }

  optionalText(column: string): string | null {
    const value = this.raw(column);
    return value === '' ? null : value;
  }

  matches(column: string, pattern: RegExp, what: string): string {
    const value = this.raw(column);
    if (!pattern.test(value)) this.problem(`${column} must be ${what}, found "${value}"`);
    return value;
  }

  /** The value when it's one of `allowed`; otherwise records a problem and returns null. */
  oneOf<T extends string>(
    column: string,
    allowed: readonly T[],
    value = this.raw(column),
  ): T | null {
    const found = allowed.find((candidate) => candidate === value);
    if (found === undefined) {
      this.problem(`${column} must be one of ${allowed.join(', ')}, found "${value}"`);
      return null;
    }
    return found;
  }

  integer(column: string, min: number, max: number): number {
    const value = this.raw(column);
    const parsed = /^\d+$/.test(value) ? Number(value) : NaN;
    if (Number.isNaN(parsed) || parsed < min || parsed > max) {
      this.problem(
        `${column} must be a whole number from ${String(min)} to ${String(max)}, found "${value}"`,
      );
      return min;
    }
    return parsed;
  }

  optionalInteger(column: string, min: number, max: number): number | null {
    return this.raw(column) === '' ? null : this.integer(column, min, max);
  }

  /** A numeric(3,1) value: up to two digits and one decimal place. */
  decimal(column: string): number {
    const value = this.raw(column);
    if (!/^\d{1,2}(\.\d)?$/.test(value)) {
      this.problem(`${column} must be a number like 3 or 3.5, found "${value}"`);
      return 0;
    }
    return Number(value);
  }

  optionalDecimal(column: string): number | null {
    return this.raw(column) === '' ? null : this.decimal(column);
  }

  date(column: string, value = this.raw(column)): string {
    if (!isIsoDate(value)) {
      this.problem(`${column} must be a real date as YYYY-MM-DD, found "${value}"`);
    }
    return value;
  }

  integerList(column: string, min: number, max: number): number[] | null {
    const value = this.raw(column);
    if (value === '') return null;
    const parts = value.split(',').map((part) => part.trim());
    const numbers = parts.map(Number);
    const valid = parts.every((part) => /^\d+$/.test(part));
    if (!valid || numbers.some((n) => n < min || n > max)) {
      this.problem(
        `${column} must list whole numbers from ${String(min)} to ${String(max)}, found "${value}"`,
      );
      return null;
    }
    if (new Set(numbers).size !== numbers.length) {
      this.problem(`${column} lists a number twice: "${value}"`);
    }
    return numbers;
  }
}

/** Length in code points, as Postgres char_length counts it. */
function codePointLength(value: string): number {
  let length = 0;
  for (const _codePoint of value) length += 1;
  return length;
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) return false;
  const [, year, month, day] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return value !== '';
  } catch {
    return false;
  }
}

function readCsv(
  read: ReadSeedFile,
  file: string,
  columns: readonly string[],
  problems: Problem[],
  missing: Problem = { file, line: 1, message: 'the file is missing' },
): CsvRow[] {
  let text: string;
  try {
    text = read(file);
  } catch {
    problems.push(missing);
    return [];
  }
  try {
    return readTable(file, text, columns, problems);
  } catch (error) {
    if (error instanceof SeedError) {
      problems.push(...error.problems);
      return [];
    }
    throw error;
  }
}

function loadInstitution(
  read: ReadSeedFile,
  file: string,
  problems: Problem[],
): { institution: Institution; programme: Programme; gradingMode: GradingMode | null } | null {
  const rows = readCsv(
    read,
    file,
    [
      'slug',
      'name',
      'short_name',
      'city',
      'state',
      'country',
      'timezone',
      'weekend_days',
      'min_attendance_percent',
      'grading_mode',
      'programme_code',
      'programme_name',
      'programme_semesters',
      'batch_label',
    ],
    problems,
  );
  const [row, ...extra] = rows;
  for (const other of extra) {
    problems.push({ file, line: other.line, message: 'a pack has exactly one institution row' });
  }
  if (row === undefined) {
    if (rows.length === 0 && !problems.some((p) => p.file === file)) {
      problems.push({ file, line: 2, message: 'the institution row is missing' });
    }
    return null;
  }
  const r = new RowReader(file, row, problems);
  const slug = r.matches('slug', /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase letters, digits and -');
  const timezone = r.raw('timezone');
  if (!isTimeZone(timezone)) r.problem(`timezone must be an IANA time zone, found "${timezone}"`);
  const weekendDays = r.integerList('weekend_days', 1, 7) ?? [];
  const programmeCode = r.matches('programme_code', /^[A-Z0-9]+$/, 'capital letters and digits');
  const institution: Institution = {
    id: seedId('institutions', slug),
    slug,
    name: r.text('name'),
    shortName: r.text('short_name'),
    city: r.text('city'),
    state: r.text('state'),
    country: r.matches('country', /^[A-Z]{2}$/, 'a two-letter country code'),
    timezone,
    weekendDays,
    minAttendancePercent: r.integer('min_attendance_percent', 1, 100),
    status: 'active',
  };
  const programme: Programme = {
    id: seedId('programmes', slug, programmeCode),
    institutionId: institution.id,
    code: programmeCode,
    name: r.text('programme_name'),
    durationSemesters: r.integer('programme_semesters', 1, 20),
    batchLabel: r.text('batch_label', 40),
  };
  return { institution, programme, gradingMode: r.oneOf('grading_mode', GRADING_MODES) };
}

function loadGradingScheme(
  read: ReadSeedFile,
  file: string,
  institution: Institution,
  mode: GradingMode | null,
  problems: Problem[],
): GradingScheme {
  const rows = readCsv(read, file, ['letter', 'grade_points', 'passing'], problems);
  if (mode === 'absolute') {
    problems.push({
      file,
      line: 1,
      message: 'grading_mode is absolute, so the grading scheme needs a min_percent column',
    });
  }
  const entries: GradeEntry[] = [];
  const letters = new Set<string>();
  for (const row of rows) {
    const r = new RowReader(file, row, problems);
    const letter = r.text('letter', 2);
    if (letters.has(letter)) r.problem(`letter ${letter} appears twice`);
    letters.add(letter);
    const passing = r.oneOf('passing', ['true', 'false'] as const);
    entries.push({ letter, grade_points: r.decimal('grade_points'), passing: passing === 'true' });
  }
  if (rows.length === 0 && !problems.some((p) => p.file === file)) {
    problems.push({ file, line: 2, message: 'the grading scheme has no letters' });
  }
  return {
    id: seedId('grading_schemes', institution.slug),
    institutionId: institution.id,
    name: `${institution.shortName} grading`,
    mode: mode ?? 'relative',
    entries,
  };
}

function loadTerms(
  read: ReadSeedFile,
  file: string,
  institution: Institution,
  programme: Programme,
  problems: Problem[],
): { terms: Term[]; lines: number[] } {
  const rows = readCsv(
    read,
    file,
    ['name', 'semester', 'starts_on', 'ends_on', 'session', 'calendar_file'],
    problems,
  );
  const terms: Term[] = [];
  const lines: number[] = [];
  const keys = new Set<string>();
  for (const row of rows) {
    const r = new RowReader(file, row, problems);
    lines.push(row.line);
    const semesterNumber = r.integer('semester', 1, programme.durationSemesters);
    const session = r.matches('session', /^\d{4}-(?:0[1-9]|1[0-2])$/, 'a session like 2027-01');
    const startsOn = r.date('starts_on');
    const endsOn = r.date('ends_on');
    if (endsOn < startsOn) r.problem('ends_on is before starts_on');
    const key = `${session}|${String(semesterNumber)}`;
    if (keys.has(key)) {
      r.problem(`semester ${String(semesterNumber)} already has a term in ${session}`);
    }
    keys.add(key);
    terms.push({
      id: seedId('terms', institution.slug, programme.code, session, String(semesterNumber)),
      programmeId: programme.id,
      name: r.text('name'),
      semesterNumber,
      session,
      startsOn,
      endsOn,
      status: 'published',
      calendarFile: r.matches('calendar_file', /^[a-z0-9_]+\.csv$/, 'a CSV file name in seed/'),
    });
  }
  return { terms, lines };
}

function loadCourses(
  read: ReadSeedFile,
  file: string,
  institution: Institution,
  programme: Programme,
  problems: Problem[],
): Course[] {
  const rows = readCsv(
    read,
    file,
    [
      'code',
      'name',
      'short_name',
      'type',
      'semester',
      'lecture_hours',
      'credits',
      'elective_group',
    ],
    problems,
  );
  const courses: Course[] = [];
  const codes = new Set<string>();
  for (const row of rows) {
    const r = new RowReader(file, row, problems);
    const code = r.matches('code', /^[A-Z0-9]+$/, 'capital letters and digits');
    if (codes.has(code)) r.problem(`course ${code} appears twice`);
    codes.add(code);
    const type = r.oneOf('type', COURSE_TYPES);
    let semesterNumber: number | null = null;
    let electiveGroup: string | null = null;
    if (type === 'elective') {
      if (r.raw('semester') !== '') {
        r.problem('an elective has no semester; its elective slots place it');
      }
      electiveGroup = r.oneOf('elective_group', ELECTIVE_GROUPS);
    } else if (type !== null) {
      semesterNumber = r.integer('semester', 1, programme.durationSemesters);
      if (r.raw('elective_group') !== '') r.problem('only electives have an elective_group');
    }
    courses.push({
      id: seedId('courses', institution.slug, programme.code, code),
      programmeId: programme.id,
      code,
      name: r.text('name'),
      shortName: r.optionalText('short_name'),
      type: type ?? 'other',
      semesterNumber,
      lectureHours: r.optionalInteger('lecture_hours', 1, 999),
      credits: r.optionalDecimal('credits'),
      electiveGroup,
    });
  }
  return courses;
}

function loadElectiveSlots(
  read: ReadSeedFile,
  file: string,
  institution: Institution,
  programme: Programme,
  courses: readonly Course[],
  problems: Problem[],
): ElectiveSlot[] {
  const rows = readCsv(read, file, ['semester', 'slot', 'elective_group', 'credits'], problems);
  const slots: ElectiveSlot[] = [];
  const names = new Set<string>();
  for (const row of rows) {
    const r = new RowReader(file, row, problems);
    const name = r.text('slot', 40);
    if (names.has(name)) r.problem(`slot ${name} appears twice`);
    names.add(name);
    const electiveGroup = r.oneOf('elective_group', ELECTIVE_GROUPS);
    if (
      electiveGroup !== null &&
      !courses.some((c) => c.type === 'elective' && c.electiveGroup === electiveGroup)
    ) {
      r.problem(`no elective course is in group ${electiveGroup}`);
    }
    slots.push({
      id: seedId('elective_slots', institution.slug, programme.code, name),
      programmeId: programme.id,
      semesterNumber: r.integer('semester', 1, programme.durationSemesters),
      name,
      electiveGroup: electiveGroup ?? '',
      credits: r.decimal('credits'),
    });
  }
  return slots;
}

function loadCurriculum(
  read: ReadSeedFile,
  file: string,
  institution: Institution,
  programme: Programme,
  courses: readonly Course[],
  problems: Problem[],
): { units: CourseUnit[]; outcomes: CourseOutcome[] } {
  const rows = readCsv(
    read,
    file,
    ['code', 'name', 'hours', 'type', 'assessment', 'outcomes', 'unit', 'unit_title', 'topics'],
    problems,
  );
  const units: CourseUnit[] = [];
  const outcomes: CourseOutcome[] = [];
  const outcomeText = new Map<string, string>();
  const unitNumbers = new Map<string, Set<string>>();
  for (const row of rows) {
    const r = new RowReader(file, row, problems);
    const code = r.raw('code');
    const course = courses.find((c) => c.code === code);
    if (course === undefined) {
      r.problem(`course ${code} isn't in the courses file`);
      continue;
    }
    if (r.raw('name') !== course.name) {
      r.problem(`name "${r.raw('name')}" differs from the courses file: "${course.name}"`);
    }
    const key = [institution.slug, programme.code, code];
    const seen = unitNumbers.get(code) ?? new Set<string>();
    unitNumbers.set(code, seen);
    const unitNumber = r.text('unit', 10);
    if (seen.has(unitNumber)) r.problem(`unit ${unitNumber} of ${code} appears twice`);
    seen.add(unitNumber);
    const topics = splitTopics(r.raw('topics'));
    if (topics.length === 0) r.problem('topics is empty');
    units.push({
      id: seedId('course_units', ...key, unitNumber),
      courseId: course.id,
      unitNumber,
      title: r.text('unit_title'),
      topics,
      position: seen.size,
    });

    const text = r.raw('outcomes');
    const earlier = outcomeText.get(code);
    if (earlier === undefined) {
      outcomeText.set(code, text);
      const lines = splitOutcomes(text);
      if (lines.length === 0) r.problem('outcomes is empty');
      lines.forEach((line, index) => {
        const position = index + 1;
        outcomes.push({
          id: seedId('course_outcomes', ...key, String(position)),
          courseId: course.id,
          position,
          text: line,
        });
      });
    } else if (earlier !== text) {
      r.problem(`outcomes differ from the first row of ${code}`);
    }
  }
  return { units, outcomes };
}

function loadCalendar(
  read: ReadSeedFile,
  file: string,
  session: string,
  institution: Institution,
  programme: Programme,
  missing: Problem,
  problems: Problem[],
): Calendar {
  const rows = readCsv(
    read,
    file,
    ['date', 'end_date', 'kind', 'title', 'semesters'],
    problems,
    missing,
  );
  const events: CalendarEvent[] = [];
  const keys = new Set<string>();
  for (const row of rows) {
    const r = new RowReader(file, row, problems);
    const startsOn = r.date('date');
    const endsOn = r.raw('end_date') === '' ? startsOn : r.date('end_date');
    if (endsOn < startsOn) r.problem('end_date is before date');
    // An unknown kind is already reported; 'event' only keeps the key well-formed.
    const kind = r.oneOf('kind', CALENDAR_KINDS, r.raw('kind').toLowerCase()) ?? 'event';
    const title = r.text('title', 120);
    const key = [startsOn, kind, title];
    const joined = key.join('|');
    if (keys.has(joined)) r.problem(`the event "${title}" on ${startsOn} appears twice`);
    keys.add(joined);
    events.push({
      id: seedId('calendar_events', institution.slug, programme.code, session, ...key),
      institutionId: institution.id,
      programmeId: programme.id,
      session,
      semesters: r.integerList('semesters', 1, programme.durationSemesters),
      startsOn,
      endsOn,
      kind,
      title,
      note: null,
      status: 'published',
    });
  }
  return { file, session, events };
}

/** Reads every file of a pack. Throws a SeedError listing every problem found. */
export function loadPack(read: ReadSeedFile, files: PackFiles = PACK_FILES): Pack {
  const problems: Problem[] = [];
  const loaded = loadInstitution(read, files.institution, problems);
  if (loaded === null) throw new SeedError(problems);
  const { institution, programme, gradingMode } = loaded;

  const gradingScheme = loadGradingScheme(
    read,
    files.gradingScheme,
    institution,
    gradingMode,
    problems,
  );
  const { terms, lines } = loadTerms(read, files.terms, institution, programme, problems);
  const courses = loadCourses(read, files.courses, institution, programme, problems);
  const electiveSlots = loadElectiveSlots(
    read,
    files.electiveSlots,
    institution,
    programme,
    courses,
    problems,
  );
  const { units, outcomes } = loadCurriculum(
    read,
    files.curriculum,
    institution,
    programme,
    courses,
    problems,
  );

  // Each calendar file belongs to one session, named by the terms that use it.
  const calendars: Calendar[] = [];
  const sessions = new Map<string, string>();
  terms.forEach((term, index) => {
    const earlier = sessions.get(term.calendarFile);
    const line = lines[index] ?? 1;
    if (earlier === undefined) {
      sessions.set(term.calendarFile, term.session);
      const missing = {
        file: files.terms,
        line,
        message: `calendar_file ${term.calendarFile} doesn't exist in seed/`,
      };
      calendars.push(
        loadCalendar(
          read,
          term.calendarFile,
          term.session,
          institution,
          programme,
          missing,
          problems,
        ),
      );
    } else if (earlier !== term.session) {
      problems.push({
        file: files.terms,
        line,
        message: `${term.calendarFile} is already the calendar of session ${earlier}`,
      });
    }
  });

  if (problems.length > 0) throw new SeedError(problems);
  return {
    files,
    institution,
    programme,
    gradingScheme,
    terms,
    courses,
    electiveSlots,
    units,
    outcomes,
    calendars,
  };
}
