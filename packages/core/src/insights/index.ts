export { displayPercent } from './format';
export { overallTally, type OverallTally } from './overall';
export {
  PROJECTION_MIN_HELD,
  RECENT_WEEKS,
  projection,
  recentSample,
  remainingFromTimetable,
  type Projection,
  type RateSample,
  type TimetableSlotDay,
} from './projection';
export {
  buildAttendanceReport,
  type AttendanceReport,
  type ReportInput,
  type ReportRow,
} from './report';
export { isAtRisk, riskList, sortSubjectStats, type StatsSort, type SubjectInsight } from './risk';
export { attendanceStatus, type AttendanceSnapshot, type AttendanceStatus } from './snapshot';
export { weeklyTrend, type TrendMark, type TrendPoint } from './trend';
