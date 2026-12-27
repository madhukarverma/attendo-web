// HOME-F-001: what Home greets with, by the time of day at the college (0.6).
import { wallClock } from '../dates/local';

export type Greeting = 'morning' | 'afternoon' | 'evening' | 'hi';

/** Morning from 05:00, afternoon from 12:00, evening from 17:00 and a plain "Hi" from 22:00. */
export function greeting(now: Date, timeZone: string): Greeting {
  const { hour } = wallClock(now, timeZone);
  if (hour < 5 || hour >= 22) return 'hi';
  if (hour < 12) return 'morning';
  return hour < 17 ? 'afternoon' : 'evening';
}
