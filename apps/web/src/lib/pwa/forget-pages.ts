import { reportLazily } from '../sentry/report-lazily';
import { goesWithStudent, isMark } from './kept-pages';

/**
 * 4.4.9: deletes the copies of the app's pages that this browser keeps for offline use, which
 * carry the student's ID: when they sign out, and when the session has become another student's.
 * Their mark goes first, so that the service worker keeps none of what it is just fetching. It
 * never rejects: nobody may be kept signed in for a copy that can't be deleted.
 */
export async function forgetPages(): Promise<void> {
  // Only a secure page has caches.
  if (!('caches' in window)) return;
  try {
    const names = (await caches.keys()).filter(goesWithStudent);
    await Promise.all(names.filter(isMark).map((name) => caches.delete(name)));
    await Promise.all(names.map((name) => caches.delete(name)));
  } catch (error) {
    reportLazily(error);
  }
}
