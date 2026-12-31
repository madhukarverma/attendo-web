// ONB-F-003 "Your subjects": what the screen offers, and the subjects a selection becomes. And 8.4
// "Add subject": one typed later, or picked from the programme's courses. Subjects are synced rows
// (spec 6.4); the app adds ids and sync columns to these drafts.
import { shortName } from '../academics/short-name';
import type { CourseRecord, CourseType, ElectiveSlotRecord, SubjectType } from '../academics/types';
import { codePointLength } from '../text';
import { cleanText } from '../text/clean';

export const SUBJECT_NAME_MAX_LENGTH = 80;
export const SUBJECT_CODE_MAX_LENGTH = 12;
/** `subjects.color_index` runs 0..7. */
export const SUBJECT_COLOR_COUNT = 8;

const SUBJECT_TYPES: readonly SubjectType[] = ['theory', 'lab', 'other'];
const TYPE_RANK: Record<SubjectType, number> = { theory: 0, lab: 1, other: 2 };

/** A course as a list shows it. */
export interface CourseOption {
  courseId: string;
  code: string;
  name: string;
  shortName: string;
}

export interface CourseChoice extends CourseOption {
  type: SubjectType;
  /** Shown checked; project work (type `other`) starts unchecked. */
  checked: boolean;
}

export interface ElectiveSlotChoice {
  slotId: string;
  name: string;
  credits: number | null;
  /** Nothing is preselected; "Not decided yet" is allowed. */
  options: CourseOption[];
}

export interface SubjectChoices {
  courses: CourseChoice[];
  electiveSlots: ElectiveSlotChoice[];
}

export interface SubjectChoicesInput {
  courses: readonly CourseRecord[];
  electiveSlots: readonly ElectiveSlotRecord[];
  semester: number;
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, 'en');
}

function toSubjectType(type: CourseType): SubjectType {
  return type === 'elective' ? 'theory' : type;
}

/** Courses taught in a semester (not electives): theory, then lab, then other, each by code. */
function semesterCourses(courses: readonly CourseRecord[], semester: number): CourseRecord[] {
  return courses
    .filter((course) => course.type !== 'elective' && course.semesterNumber === semester)
    .sort(
      (a, b) =>
        TYPE_RANK[toSubjectType(a.type)] - TYPE_RANK[toSubjectType(b.type)] ||
        compareText(a.code, b.code),
    );
}

/** The programme's electives, by group and code. */
function electives(courses: readonly CourseRecord[]): CourseRecord[] {
  return courses
    .filter((course) => course.type === 'elective')
    .sort(
      (a, b) =>
        compareText(a.electiveGroup ?? '', b.electiveGroup ?? '') || compareText(a.code, b.code),
    );
}

/** A semester's elective slots by name, each with its group's electives by code. */
function semesterSlots(
  courses: readonly CourseRecord[],
  electiveSlots: readonly ElectiveSlotRecord[],
  semester: number,
): { slot: ElectiveSlotRecord; options: CourseRecord[] }[] {
  return electiveSlots
    .filter((slot) => slot.semesterNumber === semester)
    .sort((a, b) => compareText(a.name, b.name))
    .map((slot) => ({
      slot,
      options: electives(courses).filter((course) => course.electiveGroup === slot.electiveGroup),
    }));
}

function courseOption(course: CourseRecord): CourseOption {
  return {
    courseId: course.id,
    code: course.code,
    name: course.name,
    shortName: shortName({
      name: course.name,
      courseShortName: course.shortName,
      courseType: course.type,
    }),
  };
}

/** The checklist and elective pickers for one semester. */
export function subjectChoices({
  courses,
  electiveSlots,
  semester,
}: SubjectChoicesInput): SubjectChoices {
  return {
    courses: semesterCourses(courses, semester).map((course) => {
      const type = toSubjectType(course.type);
      return { ...courseOption(course), type, checked: type !== 'other' };
    }),
    electiveSlots: semesterSlots(courses, electiveSlots, semester).map(({ slot, options }) => ({
      slotId: slot.id,
      name: slot.name,
      credits: slot.credits,
      options: options.map(courseOption),
    })),
  };
}

export interface CustomSubjectInput {
  name: string;
  code: string;
  /** Checked here, because it comes from a form. */
  type: string;
}

export interface SubjectSelection {
  /** The checked courses. Repeats are ignored. */
  courseIds: readonly string[];
  /** Slot id to the chosen elective, or null for "Not decided yet". */
  electiveChoices: Readonly<Record<string, string | null>>;
  /** "Add another subject". */
  custom: readonly CustomSubjectInput[];
}

/** A subject's own fields, checked: what "Add another subject" gives. */
interface SubjectFields {
  name: string;
  /** Null when left empty. */
  code: string | null;
  type: SubjectType;
}

/** The same with its numbers and its colour: what the subject form gives (8.4). */
export interface SubjectDetails extends SubjectFields {
  targetPercent: number;
  lectureHours: number | null;
  credits: number | null;
  colorIndex: number;
}

export interface SubjectDraft extends SubjectDetails {
  courseId: string | null;
  termId: string;
}

export type SubjectProblem =
  | 'required'
  | 'too_long'
  | 'invalid_type'
  | 'invalid_target'
  | 'invalid_lecture_hours'
  | 'invalid_credits'
  | 'unknown_course'
  | 'unknown_slot'
  | 'invalid_elective'
  | 'duplicate_elective'
  | 'duplicate_code'
  | 'no_subjects';

export interface SubjectError {
  /** Where in the selection, for example `custom.0.name`. */
  path: string;
  problem: SubjectProblem;
}

export type BuildSubjectDraftsResult =
  { ok: true; drafts: SubjectDraft[] } | { ok: false; errors: SubjectError[] };

export interface BuildSubjectDraftsInput extends SubjectChoicesInput {
  termId: string;
  /** The institution's minimum attendance, `institutions.min_attendance_percent`. */
  minAttendancePercent: number;
  selection: SubjectSelection;
}

function isSubjectType(value: string): value is SubjectType {
  return (SUBJECT_TYPES as readonly string[]).includes(value);
}

type Checked<Fields> = { ok: true; fields: Fields } | { ok: false; errors: SubjectError[] };

/**
 * The checks on a name, code and type typed by the student: a name of 1 to 80 characters and a
 * code of up to 12 (both trimmed, counted as Postgres does), a code no other subject has
 * (`claimCode` answers false for a taken one), and one of the three types.
 */
function checkFields(
  entry: CustomSubjectInput,
  prefix: string,
  claimCode: (code: string) => boolean,
): Checked<SubjectFields> {
  const errors: SubjectError[] = [];
  const name = cleanText(entry.name).trim();
  const code = cleanText(entry.code).trim();
  if (name.length === 0) errors.push({ path: `${prefix}name`, problem: 'required' });
  else if (codePointLength(name) > SUBJECT_NAME_MAX_LENGTH) {
    errors.push({ path: `${prefix}name`, problem: 'too_long' });
  }
  if (codePointLength(code) > SUBJECT_CODE_MAX_LENGTH) {
    errors.push({ path: `${prefix}code`, problem: 'too_long' });
  } else if (code !== '' && !claimCode(code)) {
    errors.push({ path: `${prefix}code`, problem: 'duplicate_code' });
  }
  if (!isSubjectType(entry.type)) {
    errors.push({ path: `${prefix}type`, problem: 'invalid_type' });
    return { ok: false, errors };
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, fields: { name, code: code === '' ? null : code, type: entry.type } };
}

/** A subject as its form has it (8.4), with the numbers as they were typed. */
export interface SubjectInput extends CustomSubjectInput {
  target: string;
  /** Empty for none, like the credits. */
  lectureHours: string;
  credits: string;
  colorIndex: number;
}

const WHOLE_NUMBER = /^\d{1,3}$/u;
const ONE_DECIMAL = /^\d{1,2}(\.\d)?$/u;

/** A number as typed: null when left empty, undefined when its column doesn't take it. */
function typedNumber(typed: string, pattern: RegExp, max: number): number | null | undefined {
  const text = typed.trim();
  if (text === '') return null;
  const value = Number(text);
  return pattern.test(text) && value <= max ? value : undefined;
}

/** Codes as they are compared: in any case. */
function takenCodes(codes: readonly (string | null)[]): Set<string> {
  return new Set(codes.flatMap((code) => (code === null ? [] : [code.trim().toLowerCase()])));
}

/**
 * ONB-F-006, 8.4: a subject added or edited later gets the checks of "Add another subject"
 * (ONB-F-003), and its numbers those of their columns. `otherCodes` are the codes of the term's
 * other subjects (archived ones too); the code may not repeat one, in any case. Errors name the
 * field, in the form's order.
 */
export function checkSubject(
  entry: SubjectInput,
  otherCodes: readonly (string | null)[],
): Checked<SubjectDetails> {
  const taken = takenCodes(otherCodes);
  const own = checkFields(entry, '', (code) => !taken.has(code.toLowerCase()));
  const targetPercent = typedNumber(entry.target, WHOLE_NUMBER, 100) ?? 0;
  const lectureHours = typedNumber(entry.lectureHours, WHOLE_NUMBER, 200);
  const credits = typedNumber(entry.credits, ONE_DECIMAL, 99.9);

  const errors = own.ok ? [] : own.errors;
  // A target of 0 would call every subject on track.
  if (targetPercent === 0) errors.push({ path: 'target', problem: 'invalid_target' });
  if (lectureHours === undefined) {
    errors.push({ path: 'lectureHours', problem: 'invalid_lecture_hours' });
  }
  if (credits === undefined) errors.push({ path: 'credits', problem: 'invalid_credits' });
  if (!own.ok || lectureHours === undefined || credits === undefined || errors.length > 0) {
    return { ok: false, errors };
  }
  const { colorIndex } = entry;
  return { ok: true, fields: { ...own.fields, targetPercent, lectureHours, credits, colorIndex } };
}

/**
 * ONB-F-006: the colour of a subject added later: the one the term's subjects use least, the
 * lowest on a tie, so colours stay apart while there are fewer than 8 subjects.
 */
export function nextColorIndex(used: readonly number[]): number {
  const counts = Array.from({ length: SUBJECT_COLOR_COUNT }, () => 0);
  for (const index of used) {
    if (Number.isInteger(index) && index >= 0 && index < SUBJECT_COLOR_COUNT) {
      counts[index] = (counts[index] ?? 0) + 1;
    }
  }
  return counts.indexOf(Math.min(...counts));
}

type DraftBase = Omit<SubjectDraft, 'termId' | 'targetPercent' | 'colorIndex'>;

function fromCourse(course: CourseRecord): DraftBase {
  return {
    courseId: course.id,
    name: course.name,
    code: course.code,
    type: toSubjectType(course.type),
    lectureHours: course.lectureHours,
    credits: course.credits,
  };
}

/**
 * Turns a student's choices into subject drafts (ONB-F-003). Each subject starts with the
 * institution's minimum target and the course's lecture hours and credits. At least one subject
 * is required, so a saved term always has subjects and onboarding can resume (ONB-F-005).
 */
export function buildSubjectDrafts(input: BuildSubjectDraftsInput): BuildSubjectDraftsResult {
  const { courses, electiveSlots, semester, termId, minAttendancePercent, selection } = input;
  if (
    !Number.isInteger(minAttendancePercent) ||
    minAttendancePercent < 1 ||
    minAttendancePercent > 100
  ) {
    throw new RangeError('minAttendancePercent must be a whole number from 1 to 100');
  }

  const errors: SubjectError[] = [];
  const bases: DraftBase[] = [];
  const codes = new Set<string>();
  /** Records a code; false when it was already taken (case-insensitive). */
  const claimCode = (code: string): boolean => {
    const key = code.toLowerCase();
    if (codes.has(key)) return false;
    codes.add(key);
    return true;
  };

  // Checked courses, in the order the screen shows them.
  const offered = semesterCourses(courses, semester);
  const offeredIds = new Set(offered.map((course) => course.id));
  selection.courseIds.forEach((courseId, index) => {
    if (!offeredIds.has(courseId)) {
      errors.push({ path: `courseIds.${String(index)}`, problem: 'unknown_course' });
    }
  });
  const checked = new Set(selection.courseIds);
  for (const course of offered.filter((candidate) => checked.has(candidate.id))) {
    claimCode(course.code);
    bases.push(fromCourse(course));
  }

  // One elective per slot, in slot order.
  const slots = semesterSlots(courses, electiveSlots, semester);
  const slotIds = new Set(slots.map(({ slot }) => slot.id));
  for (const slotId of Object.keys(selection.electiveChoices)) {
    if (!slotIds.has(slotId)) {
      errors.push({ path: `electiveChoices.${slotId}`, problem: 'unknown_slot' });
    }
  }
  const chosen = new Set<string>();
  for (const { slot, options } of slots) {
    const courseId = selection.electiveChoices[slot.id] ?? null;
    if (courseId === null) continue;
    const path = `electiveChoices.${slot.id}`;
    const course = options.find((option) => option.id === courseId);
    if (course === undefined) {
      errors.push({ path, problem: 'invalid_elective' });
    } else if (chosen.has(course.id)) {
      errors.push({ path, problem: 'duplicate_elective' });
    } else {
      chosen.add(course.id);
      claimCode(course.code);
      bases.push(fromCourse(course));
    }
  }

  // "Add another subject".
  selection.custom.forEach((entry, index) => {
    const checked = checkFields(entry, `custom.${String(index)}.`, claimCode);
    if (!checked.ok) errors.push(...checked.errors);
    else bases.push({ courseId: null, ...checked.fields, lectureHours: null, credits: null });
  });

  if (errors.length > 0) return { ok: false, errors };
  if (bases.length === 0) {
    return { ok: false, errors: [{ path: 'selection', problem: 'no_subjects' }] };
  }

  return {
    ok: true,
    drafts: bases.map((base, index) => ({
      ...base,
      termId,
      targetPercent: minAttendancePercent,
      colorIndex: index % SUBJECT_COLOR_COUNT,
    })),
  };
}

/** Courses of one semester, or the programme's electives. */
export interface CourseGroup {
  /** Null for the electives. */
  semester: number | null;
  courses: CourseOption[];
}

export interface CoursesToAddInput {
  courses: readonly CourseRecord[];
  semester: number;
  /** The term's subjects, archived ones too. */
  subjects: readonly { courseId: string | null; code: string | null }[];
}

/**
 * 8.4 "Add from my programme's courses": those the term doesn't have yet. This semester's come
 * first, then the electives, then the other semesters' in turn. A term has a code once
 * (`checkSubject`), so a subject typed with a course's code stands for that course.
 */
export function coursesToAdd({ courses, semester, subjects }: CoursesToAddInput): CourseGroup[] {
  const added = new Set(subjects.map((subject) => subject.courseId));
  const taken = takenCodes(subjects.map((subject) => subject.code));
  const left = courses.filter(
    (course) => !added.has(course.id) && !taken.has(course.code.toLowerCase()),
  );
  const others = new Set(left.flatMap((course) => course.semesterNumber ?? []));
  others.delete(semester);
  const groups = [
    { semester, courses: semesterCourses(left, semester) },
    { semester: null, courses: electives(left) },
    ...[...others]
      .sort((a, b) => a - b)
      .map((other) => ({ semester: other, courses: semesterCourses(left, other) })),
  ];
  return groups
    .filter((group) => group.courses.length > 0)
    .map((group) => ({ ...group, courses: group.courses.map(courseOption) }));
}

export interface CourseDraftsInput {
  courses: readonly CourseRecord[];
  /** The picked ones, in the list's order. */
  courseIds: readonly string[];
  termId: string;
  minAttendancePercent: number;
  /** The colours of the term's active subjects. */
  usedColors: readonly number[];
}

/**
 * The picked courses as subjects of the term, which has some already (8.4): with the college's
 * minimum target and the course's lecture hours and credits, as in onboarding, each in the colour
 * that is used least by then.
 */
export function courseDrafts(input: CourseDraftsInput): SubjectDraft[] {
  const { courses, courseIds, termId, minAttendancePercent } = input;
  const usedColors = [...input.usedColors];
  return courseIds.flatMap((courseId) => {
    const course = courses.find((candidate) => candidate.id === courseId);
    if (course === undefined) return [];
    const colorIndex = nextColorIndex(usedColors);
    usedColors.push(colorIndex);
    return { ...fromCourse(course), termId, targetPercent: minAttendancePercent, colorIndex };
  });
}
