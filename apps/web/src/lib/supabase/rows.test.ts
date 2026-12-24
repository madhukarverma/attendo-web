import { describe, expect, it } from 'vitest';
import { queryError, rows, TryLaterError } from './rows';

// Spec 4.6, 9.12: a query gives its rows or throws an Error, and one that can get its answer later
// is told apart from one that the server refused.

/** An error as supabase-js gives it: the server's JSON, a plain object. */
const refused = {
  code: '23505',
  message: 'duplicate key value violates unique constraint "profiles_pkey"',
  details: 'Key (email)=(asha@example.com) already exists.',
  hint: null,
};

describe('4.6 what a query answered', () => {
  it('gives the rows, an empty list too', () => {
    expect(rows({ data: [1, 2], error: null, status: 200 })).toEqual([1, 2]);
    expect(rows({ data: [], error: null })).toEqual([]);
  });

  it("OPS-N-001 throws an Error with the server's code and message, never its details", () => {
    const error = queryError(refused, 409);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(
      '23505: duplicate key value violates unique constraint "profiles_pkey"',
    );
    expect(error).not.toHaveProperty('details');
    expect(() => rows({ data: null, error: refused, status: 409 })).toThrow(error);
    expect(() => rows({ data: null, error: null, status: 200 })).toThrow('No data');
  });

  it('9.12 tells apart what can work later: no connection, or a session not refreshed yet', () => {
    const offline = { code: '', message: 'TypeError: Failed to fetch' };
    expect(() => rows({ data: null, error: offline, status: 0 })).toThrow(TryLaterError);
    expect(() => rows({ data: null, error: offline, status: 0 })).toThrow(
      /^TypeError: Failed to fetch$/u,
    );
    const noUser = { code: '42501', message: 'permission denied for table profiles' };
    expect(() => rows({ data: null, error: noUser, status: 401 })).toThrow(TryLaterError);
    expect(() => rows({ data: null, error: noUser, status: 403 })).not.toThrow(TryLaterError);
    expect(() => rows({ data: null, error: refused })).not.toThrow(TryLaterError);
  });
});
