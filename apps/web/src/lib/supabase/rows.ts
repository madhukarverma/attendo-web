// What a supabase-js query answered, for the queries of the server screens and of the shared data
// that the browser reads (4.6).

/**
 * The query has no answer for the student just now, and asking again later can get one: there is no
 * connection, or the session couldn't be refreshed on a weak one.
 */
export class TryLaterError extends Error {
  override name = 'TryLaterError';
}

/** supabase-js gives 0 when no answer came. 401 answers a request that went without a user. */
const LATER = new Set<number | undefined>([0, 401]);

/**
 * What went wrong, as an Error with the server's code and message. supabase-js gives a plain
 * object, which an error report can't tell from another, and its details may quote a row (0.4).
 */
export function queryError(error: { code?: string; message: string }, status?: number): Error {
  const text = error.code ? `${error.code}: ${error.message}` : error.message;
  return LATER.has(status) ? new TryLaterError(text) : new Error(text);
}

interface Answer<T> {
  data: T | null;
  error: { code?: string; message: string } | null;
  /** The HTTP status. */
  status?: number;
}

/** The query's rows, or what went wrong thrown, so the caller reports it once. */
export function rows<T>({ data, error, status }: Answer<T>): T {
  if (error) throw queryError(error, status);
  if (data === null) throw new Error('No data');
  return data;
}
