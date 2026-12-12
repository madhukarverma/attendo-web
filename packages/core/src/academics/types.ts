// Shapes of the college pack rows (spec 6.2) as the pure rules see them, in camelCase. The app
// maps database rows to these; nothing here knows which institution it is (ACAD-F-001).

/** `courses.type`. Type `other` is project work. */
export type CourseType = 'theory' | 'lab' | 'elective' | 'other';

/** `subjects.type` (spec 6.4). An elective course becomes a `theory` subject. */
export type SubjectType = 'theory' | 'lab' | 'other';

/** `terms.status` and `calendar_events.status`. */
export type PackStatus = 'draft' | 'published';

export interface InstitutionRecord {
  id: string;
  name: string;
  status: 'active' | 'hidden';
}

export interface CourseRecord {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  type: CourseType;
  /** Null for programme electives. */
  semesterNumber: number | null;
  lectureHours: number | null;
  credits: number | null;
  /** A to D, electives only. */
  electiveGroup: string | null;
}

export interface ElectiveSlotRecord {
  id: string;
  semesterNumber: number;
  /** For example "Elective-I". */
  name: string;
  electiveGroup: string;
  credits: number | null;
}

export interface TermRecord {
  id: string;
  programmeId: string;
  semesterNumber: number;
  /** For example "2027-01". */
  session: string;
  /** ISO date, `YYYY-MM-DD`. */
  startsOn: string;
  /** ISO date, `YYYY-MM-DD`. */
  endsOn: string;
  status: PackStatus;
}
