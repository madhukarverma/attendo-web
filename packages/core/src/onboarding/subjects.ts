// ONB-F-003 "Your subjects": what the screen offers, and the subjects a selection becomes.
// Subjects are synced rows (spec 6.4); the app adds ids and sync columns to these drafts.
import { shortName } from '../academics/short-name';
import type { CourseRecord, CourseType, ElectiveSlotRecord, SubjectType } from '../academics/types';
import { codePointLength } from '../text';

export const SUBJECT_NAME_MAX_LENGTH = 80;
export const SUBJECT_CODE_MAX_LENGTH = 12;
/** `subjects.color_index` runs 0..7. */
export const SUBJECT_COLOR_COUNT = 8;

const SUBJECT_TYPES: readonly SubjectType[] = ['theory', 'lab', 'other'];
const TYPE_RANK: Record<SubjectType, number> = { theory: 0, lab: 1, other: 2 };

export interface CourseChoice {
  courseId: string;
  code: string;
  name: string;
  shortName: string;
  type: SubjectType;
  /** Shown checked; project work (type `other`) starts unchecked. */
  checked: boolean;
}

export interface ElectiveOption {
  courseId: string;
  code: string;
  name: string;
  shortName: string;
}

export interface ElectiveSlotChoice {
  slotId: string;
  name: string;
  credits: number | null;
  /** Nothing is preselected; "Not decided yet" is allowed. */
  options: ElectiveOption[];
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
      options: courses
        .filter(
          (course) => course.type === 'elective' && course.electiveGroup === slot.electiveGroup,
        )
        .sort((a, b) => compareText(a.code, b.code)),
    }));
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
      return {
        courseId: course.id,
        code: course.code,
        name: course.name,
        shortName: shortName({
          name: course.name,
          courseShortName: course.shortName,
          courseType: course.type,
        }),
        type,
        checked: type !== 'other',
      };
    }),
    electiveSlots: semesterSlots(courses, electiveSlots, semester).map(({ slot, options }) => ({
      slotId: slot.id,
      name: slot.name,
      credits: slot.credits,
      options: options.map((course) => ({
        courseId: course.id,
        code: course.code,
        name: course.name,
        shortName: shortName({
          name: course.name,
          courseShortName: course.shortName,
          courseType: course.type,
        }),
      })),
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

export interface SubjectDraft {
  courseId: string | null;
  termId: string;
  name: string;
  code: string | null;
  type: SubjectType;
  targetPercent: number;
  lectureHours: number | null;
  credits: number | null;
  colorIndex: number;
}

export type SubjectProblem =
  | 'required'
  | 'too_long'
  | 'invalid_type'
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

/** A subject's own fields, checked: what "Add another subject" and Settings › Academics save. */
export interface SubjectFields {
  name: string;
  /** Null when left empty. */
  code: string | null;
  type: SubjectType;
}

export type CheckSubjectResult =
  { ok: true; fields: SubjectFields } | { ok: false; errors: SubjectError[] };

/**
 * The checks on a name, code and type typed by the student: a name of 1 to 80 characters and a
 * code of up to 12 (both trimmed, counted as Postgres does), a code no other subject has
 * (`claimCode` answers false for a taken one), and one of the three types.
 */
function checkFields(
  entry: CustomSubjectInput,
  prefix: string,
  claimCode: (code: string) => boolean,
): CheckSubjectResult {
  const errors: SubjectError[] = [];
  const name = entry.name.trim();
  const code = entry.code.trim();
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

/**
 * ONB-F-006: a subject added or edited in Settings › Academics gets the checks of "Add another
 * subject" (ONB-F-003). `otherCodes` are the codes of the term's other subjects (archived ones
 * too); the code may not repeat one, in any case. Errors name the field: `name`, `code`, `type`.
 */
export function checkSubject(
  entry: CustomSubjectInput,
  otherCodes: readonly (string | null)[],
): CheckSubjectResult {
  const taken = new Set(
    otherCodes.flatMap((code) => (code === null ? [] : [code.trim().toLowerCase()])),
  );
  return checkFields(entry, '', (code) => !taken.has(code.toLowerCase()));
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
