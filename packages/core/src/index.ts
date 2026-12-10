// The public entry of @attendo/core (spec 4.2): pure domain logic, no React, no I/O.
export { fixedClock, systemClock, TEST_NOW, type Clock } from './clock';
export {
  attendanceMarkId,
  habitCheckinId,
  ID_NAMESPACE,
  newId,
  syllabusProgressId,
  userPreferencesId,
} from './ids';
