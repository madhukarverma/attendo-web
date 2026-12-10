// Spec 4.4.3: row IDs. New rows get UUID v7 on the device. Rows with a natural key get UUID v5
// from that key, so two offline devices create the same ID for the same row.
import { v5, v7 } from 'uuid';
import { systemClock, type Clock } from './clock';

/** The v5 namespace for every natural-key ID (spec 4.4.3). Never change it: IDs would change. */
export const ID_NAMESPACE = '6f9619ff-8b86-4d11-b42d-00c04fc964ff';

/**
 * A new UUID v7 for a row created on this device, timestamped with the clock's time.
 * IDs from later milliseconds sort after earlier ones. Within one millisecond the order is
 * random (RFC 9562 allows this). Sync orders changes by `sync_seq` (4.4.2), not by ID.
 */
export function newId(clock: Clock = systemClock): string {
  return v7({ msecs: clock.now().getTime() });
}

// Any UUID in its 8-4-4-4-12 hex form. Postgres accepts every version, so seeded IDs need not be
// RFC 9562 versions; only the text form matters for the key.
const UUID_TEXT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A row ID in its Postgres text form (lowercase), so every device builds the same key. */
function uuidKey(value: string, name: string): string {
  if (!UUID_TEXT.test(value)) {
    throw new TypeError(`${name} must be a UUID, got: ${value}`);
  }
  return value.toLowerCase();
}

/** A calendar date in its Postgres `date` text form, `YYYY-MM-DD`, checked to be a real day. */
function dateKey(value: string): string {
  const parts = ISO_DATE.exec(value);
  if (parts) {
    const year = Number(parts[1]);
    const month = Number(parts[2]);
    const day = Number(parts[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    ) {
      return value;
    }
  }
  throw new RangeError(`date must be a real calendar day as YYYY-MM-DD, got: ${value}`);
}

/** `attendance_marks.id = v5(ns, user_id + "|" + subject_id + "|" + date)` (spec 4.4.3). */
export function attendanceMarkId(userId: string, subjectId: string, date: string): string {
  const key = `${uuidKey(userId, 'userId')}|${uuidKey(subjectId, 'subjectId')}|${dateKey(date)}`;
  return v5(key, ID_NAMESPACE);
}

/** `habit_checkins.id = v5(ns, habit_id + "|" + date)` (spec 4.4.3). */
export function habitCheckinId(habitId: string, date: string): string {
  return v5(`${uuidKey(habitId, 'habitId')}|${dateKey(date)}`, ID_NAMESPACE);
}

/** `syllabus_progress.id = v5(ns, user_id + "|" + course_unit_id)` (spec 4.4.3). */
export function syllabusProgressId(userId: string, courseUnitId: string): string {
  const key = `${uuidKey(userId, 'userId')}|${uuidKey(courseUnitId, 'courseUnitId')}`;
  return v5(key, ID_NAMESPACE);
}

/** `user_preferences.id = user_id` (spec 4.4.3): one row per user, so the user's ID is the key. */
export function userPreferencesId(userId: string): string {
  return uuidKey(userId, 'userId');
}
