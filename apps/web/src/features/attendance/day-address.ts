import type { Route } from 'next';

/** The address of Classes, or of a subject's page, with the day that Classes shows: the way back
 * from the subject leads to that day. Null for today. */
export function withDay(path: string, date: string | null): Route {
  return (date === null ? path : `${path}?${new URLSearchParams({ date }).toString()}`) as Route;
}
