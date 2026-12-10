// HOME-F-001: the greeting by time of day, in the institution's time zone.
import { wallClock } from '../dates/local';

/** Message keys under `home.greeting.*` in messages/en.json. */
export type Greeting = 'morning' | 'afternoon' | 'evening' | 'hi';

/** 05:00 to 11:59 morning, 12:00 to 16:59 afternoon, 17:00 to 21:59 evening, else "Hi". */
export function greetingForHour(hour: number): Greeting {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'hi';
}

export function greeting(now: Date, timeZone: string): Greeting {
  return greetingForHour(wallClock(now, timeZone).hour);
}
