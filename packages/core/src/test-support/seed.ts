// Reads the shipped seed CSV files (spec 6.9) into the shapes packages/core uses, for tests only.
// The real import is scripts/seed-from-csv.ts (Stage 1); this mirrors its 6.9 rules.
import july from '../../../../seed/nitt_academic_calendar_2026_july.csv?raw';
import january from '../../../../seed/nitt_academic_calendar_2027_jan.csv?raw';
import courses from '../../../../seed/nitt_mca_courses.csv?raw';
import electiveSlots from '../../../../seed/nitt_mca_elective_slots.csv?raw';
import terms from '../../../../seed/nitt_mca_terms.csv?raw';
import type { CourseRecord, ElectiveSlotRecord, TermRecord } from '../academics/types';
import type { CalendarKind, InstitutionEvent } from '../calendar/types';
import type { Weekday } from '../dates/iso-date';

/** Splits CSV text into rows of fields; handles quoted fields with commas. */
function parseCsv(textValue: string): Record<string, string>[] {
  const rows: string[][] = [];
  for (const line of textValue.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const fields: string[] = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const char = line.charAt(i);
      if (quoted) {
        if (char === '"' && line.charAt(i + 1) === '"') {
          field += '"';
          i++;
        } else if (char === '"') quoted = false;
        else field += char;
      } else if (char === '"') quoted = true;
      else if (char === ',') {
        fields.push(field);
        field = '';
      } else field += char;
    }
    fields.push(field);
    rows.push(fields);
  }
  const [header = [], ...body] = rows;
  return body.map((fields) => Object.fromEntries(header.map((name, i) => [name, fields[i] ?? ''])));
}

const PROGRAMME_ID = 'programme-mca';

/** NIT Trichy's weekend (institution_nitt.csv: "6,7"). */
export const NITT_WEEKEND: readonly Weekday[] = [6, 7];

function calendar(csv: string, session: string): InstitutionEvent[] {
  return parseCsv(csv).map((row, i) => ({
    id: `${session}-${String(i + 1)}`,
    startsOn: row.date ?? '',
    endsOn: row.end_date || (row.date ?? ''),
    kind: (row.kind ?? '').toLowerCase() as CalendarKind,
    title: row.title ?? '',
    source: 'official',
    programmeId: null,
    session,
    semesters: row.semesters ? row.semesters.split(',').map(Number) : null,
  }));
}

export const julyCalendar = calendar(july, '2026-07');
export const januaryCalendar = calendar(january, '2027-01');

export const seedTerms: TermRecord[] = parseCsv(terms).map((row) => ({
  id: `term-${row.session ?? ''}`,
  programmeId: PROGRAMME_ID,
  semesterNumber: Number(row.semester),
  session: row.session ?? '',
  startsOn: row.starts_on ?? '',
  endsOn: row.ends_on ?? '',
  status: 'published',
}));

const numberOrNull = (value: string | undefined): number | null => (value ? Number(value) : null);

export const seedCourses: CourseRecord[] = parseCsv(courses).map((row) => ({
  id: `course-${row.code ?? ''}`,
  code: row.code ?? '',
  name: row.name ?? '',
  shortName: row.short_name || null,
  type: (row.type ?? 'theory') as CourseRecord['type'],
  semesterNumber: numberOrNull(row.semester),
  lectureHours: numberOrNull(row.lecture_hours),
  credits: numberOrNull(row.credits),
  electiveGroup: row.elective_group || null,
}));

export const seedElectiveSlots: ElectiveSlotRecord[] = parseCsv(electiveSlots).map((row) => ({
  id: `slot-${row.slot ?? ''}`,
  semesterNumber: Number(row.semester),
  name: row.slot ?? '',
  electiveGroup: row.elective_group ?? '',
  credits: numberOrNull(row.credits),
}));

/** The fixed test clock (spec 14.3): 2026-09-15 09:00 IST. */
export const TEST_NOW = new Date('2026-09-15T09:00:00+05:30');

/** The item at `index`, failing the test when it's missing (no non-null assertions, rule 0.4.11). */
export function nth<T>(list: readonly T[], index: number): T {
  const item = list.at(index);
  if (item === undefined) throw new Error(`No item at ${String(index)}`);
  return item;
}
