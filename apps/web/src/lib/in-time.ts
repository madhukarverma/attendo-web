// Time limits for what may never end. On weak Wi-Fi a device counts as connected while nothing gets
// through, and browsers let such a request hang for minutes.

/** How long the server may take to answer. A slow connection needs a good part of it. */
export const ANSWER_MS = 30_000;

const LATE = 'TimeoutError';

/** Rejects once `work` has taken this long. What it still does then isn't taken back. */
export async function inTime<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new DOMException(`No answer within ${String(ms)} ms.`, LATE));
    }, ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Whether something ended because it took too long: inTime(), or AbortSignal.timeout(). */
export function isLate(error: unknown): boolean {
  return error instanceof DOMException && error.name === LATE;
}
