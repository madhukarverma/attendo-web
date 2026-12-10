// Public entry of @attendo/core: pure domain rules (spec section 5). No React, no I/O.

// Dates and times
export * from './dates/iso-date';
export * from './dates/local-time';
export * from './dates/zoned';

// 5.4 Timetable (Stage 3)
export type * from './timetable/types';
export * from './timetable/slots';
export * from './timetable/next-class';

// 5.5 Academic calendar (Stage 3)
export type * from './calendar/types';
export * from './calendar/events';
export * from './calendar/class-days';
export * from './calendar/day-strip';
export * from './calendar/mascot-line';
export * from './calendar/upcoming';
export * from './calendar/month-grid';
export * from './calendar/ical/feed';
export * from './calendar/ical/occurrences';
export * from './calendar/ical/links';

// ACAD-F-002 and ONB-F-003 (Stage 3)
export type * from './academics/types';
export * from './academics/course-choices';
export * from './academics/semester-move';
