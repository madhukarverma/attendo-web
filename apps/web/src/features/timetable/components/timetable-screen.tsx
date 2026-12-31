import 'server-only';
import { timetableCopy } from './copy-server';
import { Timetable } from './timetable';

/**
 * /app/timetable (spec 8.5). The page itself holds nothing of the student's but their ID (Stage 3
 * clarification l): all of it is read in the browser.
 */
export async function TimetableScreen() {
  return <Timetable copy={await timetableCopy()} />;
}
