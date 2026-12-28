/** How long an answer with nothing in it may take, on a slow connection too. */
const EMPTY_ANSWER_MS = 10_000;

/**
 * Whether the site can be reached now. `navigator.onLine` alone also says so on weak Wi-Fi where
 * nothing gets through.
 */
export async function siteAnswers(): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    // Any answer will do. This file needs no work from the server.
    await fetch('/robots.txt', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(EMPTY_ANSWER_MS),
    });
    return true;
  } catch {
    return false;
  }
}
