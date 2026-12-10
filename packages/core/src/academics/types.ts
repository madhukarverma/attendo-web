// College pack shapes used by Stage 3 (spec 6.2).
import type { IsoDate } from '../dates/iso-date';

export interface TermRecord {
  id: string;
  programmeId: string;
  semesterNumber: number;
  /** Like '2027-01'. */
  session: string;
  startsOn: IsoDate;
  endsOn: IsoDate;
  status: 'draft' | 'published';
}

export type CourseType = 'theory' | 'lab' | 'elective' | 'other';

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
  /** 'A' to 'D', electives only. */
  electiveGroup: string | null;
}

export interface ElectiveSlotRecord {
  id: string;
  semesterNumber: number;
  /** Like 'Elective-I'. */
  name: string;
  electiveGroup: string;
  credits: number | null;
}

/** The subject types a student's subject can have (spec 6.4). */
export type SubjectType = 'theory' | 'lab' | 'other';
