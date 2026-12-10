// Spec 5.10 report: the one model that both the Insights screen and the PDF render, so the
// Stage 7 exit gate can compare the PDF's text with it (plan TG8). Copy (headings, the status
// line words, the footer "Self-recorded with Attendo. Not an official record.") stays in
// messages/en.json; this model holds the data and the displayed numbers.
import { displayPercent, meetsTarget } from './format';
import { overallTally } from './overall';
import { attendanceStatus, type AttendanceSnapshot, type AttendanceStatus } from './snapshot';

export interface ReportInput {
  readonly studentName: string;
  readonly institutionName: string;
  readonly termName: string;
  /** yyyy-mm-dd, from the Clock in the institution's time zone. */
  readonly generatedOn: string;
  /** The institution's minimum, used to display the overall percent. */
  readonly institutionTargetPercent: number;
  /** Active subjects, in the order the screen lists them. */
  readonly subjects: readonly AttendanceSnapshot[];
}

export interface ReportRow {
  readonly subjectId: string;
  readonly name: string;
  readonly present: number;
  readonly absent: number;
  readonly held: number;
  /** One decimal with the 5.1 subject page rule, without "%". */
  readonly percent: string;
  readonly targetPercent: number;
  readonly status: AttendanceStatus;
}

export interface AttendanceReport {
  readonly studentName: string;
  readonly institutionName: string;
  readonly termName: string;
  readonly generatedOn: string;
  readonly rows: readonly ReportRow[];
  readonly overall: {
    readonly present: number;
    readonly absent: number;
    readonly held: number;
    /** One decimal, rounded down below the institution's minimum, without "%". */
    readonly percent: string;
  };
}

export function buildAttendanceReport(input: ReportInput): AttendanceReport {
  const rows = input.subjects.map((snapshot): ReportRow => ({
    subjectId: snapshot.subjectId,
    name: snapshot.name,
    present: snapshot.present,
    absent: snapshot.absent,
    held: snapshot.held,
    percent: displayPercent(snapshot.percent, 1, snapshot.isOnTrack),
    targetPercent: snapshot.targetPercent,
    status: attendanceStatus(snapshot),
  }));
  const tally = overallTally(input.subjects);
  const overallOnTrack =
    tally.held === 0 || meetsTarget(tally.percent, input.institutionTargetPercent);
  return {
    studentName: input.studentName,
    institutionName: input.institutionName,
    termName: input.termName,
    generatedOn: input.generatedOn,
    rows,
    overall: {
      present: tally.present,
      absent: tally.absent,
      held: tally.held,
      percent: displayPercent(tally.percent, 1, overallOnTrack),
    },
  };
}
