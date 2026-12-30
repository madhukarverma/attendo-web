// The college's two calendars, read from seed/ itself, as the rules see them, and a student's
// events and classes. Test data only: the app gets its events from the database, which
// scripts/seed/ fills from the same files.
import january from '../../../../seed/nitt_academic_calendar_2027_jan.csv?raw';
import july from '../../../../seed/nitt_academic_calendar_2026_july.csv?raw';
import {
  collegeEvents,
  type CalendarEvent,
  type CalendarKind,
  type CollegeEventRecord,
} from '../calendar/events';
import type { SlotDetails } from '../timetable/slots';

export const WEEKEND = [6, 7];

/** The seed's rows: `date,end_date,kind,title,semesters`, some fields in quotes. */
function records(csv: string, session: string): CollegeEventRecord[] {
  const [, ...lines] = csv.trim().split(/\r?\n/);
  return lines.map((line) => {
    const [date = '', end = '', kind = '', title = '', semesters = ''] = Array.from(
      line.matchAll(/(?<=^|,)(?:"([^"]*)"|([^,"]*))(?=,|$)/g),
      ([, quoted, plain]) => quoted ?? plain,
    );
    return {
      institutionId: 'nitt',
      programmeId: null,
      session,
      semesters: semesters === '' ? null : semesters.split(',').map(Number),
      startsOn: date,
      endsOn: end === '' ? date : end,
      kind: kind.toLowerCase() as CalendarKind,
      title,
      status: 'published',
    };
  });
}

export const seedRecords = [...records(july, '2026-07'), ...records(january, '2027-01')];

const audience = { institutionId: 'nitt', programmeId: 'prog-mca' };
/** What a Semester I student sees of them from 13 Aug 2026, and in Semester II from 4 Jan 2027. */
export const semesterOne = collegeEvents(seedRecords, {
  ...audience,
  session: '2026-07',
  semester: 1,
});
export const semesterTwo = collegeEvents(seedRecords, {
  ...audience,
  session: '2027-01',
  semester: 2,
});

/** An event of the student's own; one day long without `endsOn`. */
export function own(
  kind: CalendarKind,
  title: string,
  startsOn: string,
  endsOn = startsOn,
): CalendarEvent {
  return { kind, title, startsOn, endsOn, source: 'personal' };
}

/** A class; its ID says what it is. */
export function slot(
  subjectId: string,
  weekday: number,
  startsAt: string,
  endsAt: string,
): SlotDetails & { id: string } {
  return {
    id: `${subjectId}-${String(weekday)}-${startsAt}`,
    subjectId,
    weekday,
    startsAt,
    endsAt,
    room: null,
  };
}
