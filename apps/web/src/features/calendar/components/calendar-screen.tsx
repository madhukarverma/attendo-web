import 'server-only';
import { Calendar } from './calendar';
import { calendarCopy } from './copy-server';

/** /app/calendar (CAL-F-001). Like Classes, the page itself holds nothing of the student's. */
export async function CalendarScreen() {
  return <Calendar copy={await calendarCopy()} />;
}
