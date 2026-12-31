import { createSupabaseBrowserClient } from './browser';
import { TryLaterError } from './rows';
import { sessionUserId } from './session-user';

/**
 * Only this page's student may ask, and take the answer in (4.4.9). Their session may be back
 * later, once they have signed in again; with another student's the page opens again as theirs.
 */
function assertSameStudent(userId: string): void {
  if (sessionUserId() !== userId) {
    throw new TryLaterError("The session isn't this page's student's.");
  }
}

/** Asks the server for shared data (4.6) as this page's student. */
export async function asStudent<T>(
  userId: string,
  ask: (supabase: ReturnType<typeof createSupabaseBrowserClient>) => Promise<T>,
): Promise<T> {
  assertSameStudent(userId);
  const answer = await ask(createSupabaseBrowserClient());
  assertSameStudent(userId);
  return answer;
}
