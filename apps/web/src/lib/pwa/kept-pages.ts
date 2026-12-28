// Which pages of the app open without a connection (spec 4.8, Stage 2 D3, ADR-0036), in the words
// that the service worker (src/sw) and the pages share. A page on this list holds nothing of the
// student's but their ID: their marks come from the device database, and their name, their term and
// the college's rules from the shared data kept beside it.

/** One copy serves every subject: the page reads its subject from the address. */
const ANY_SUBJECT = '/app/classes/any';

/** Kept as soon as the worker runs, once per release. */
export const FIRST_PAGES: readonly string[] = ['/app', '/app/classes', ANY_SUBJECT];

/**
 * Every page that may be kept: the others from their first visit on. Settings › Account and
 * Academics hold the email address and the term, so they aren't here and need a connection.
 */
export const KEPT_PAGES: ReadonlySet<string> = new Set([
  ...FIRST_PAGES,
  '/app/tasks',
  '/app/focus',
  '/app/stats',
  '/app/groups',
  '/app/calendar',
  '/app/timetable',
  '/app/friends',
  '/app/notifications',
  '/app/settings',
  '/app/settings/appearance',
]);

/** The address that the copy of a page is fetched from and kept under, or null if none is kept. */
export function keptAddress(pathname: string): string | null {
  if (/^\/app\/classes\/[^/]+$/u.test(pathname)) return ANY_SUBJECT;
  return KEPT_PAGES.has(pathname) ? pathname : null;
}

// What the browser keeps with the student begins alike, so that it can go with them (4.4.9).
const OF_STUDENT = 'attendo-app-';
const MARK = `${OF_STUDENT}student-`;

/** The cache with the copies of one release. */
export function pagesCache(release: string): string {
  return `${OF_STUDENT}pages-${release}`;
}

/** An empty cache whose name says whose the copies are. The worker keeps none without one. */
export function markOf(userId: string): string {
  return `${MARK}${userId}`;
}

export function isMark(cacheName: string): boolean {
  return cacheName.startsWith(MARK);
}

export function goesWithStudent(cacheName: string): boolean {
  return cacheName.startsWith(OF_STUDENT);
}

/** What a page asks of the worker: to keep the pages of these addresses, those on the list. */
export interface KeepMessage {
  type: 'keep';
  addresses: readonly string[];
}
