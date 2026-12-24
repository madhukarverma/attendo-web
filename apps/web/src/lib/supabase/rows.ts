// What a supabase-js query answered, for the queries of the server screens and of the shared data
// that the browser reads (4.6).

/** No answer at all: no connection, or one that broke off. Asking again later can work. */
export class UnreachableError extends Error {
  override name = 'UnreachableError';
}

interface Answer<T> {
  data: T | null;
  error: Error | null;
  /** The HTTP status; supabase-js gives 0 when no answer came. */
  status?: number;
}

/** The query's rows, or its error thrown, so the caller reports it once. */
export function rows<T>({ data, error, status }: Answer<T>): T {
  if (error) throw status === 0 ? new UnreachableError(error.message) : error;
  if (data === null) throw new Error('No data');
  return data;
}
