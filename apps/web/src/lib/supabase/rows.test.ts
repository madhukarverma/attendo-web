import { describe, expect, it } from 'vitest';
import { rows, UnreachableError } from './rows';

// Spec 4.6, 9.12: a query gives its rows or throws, and a server that couldn't be reached is told
// apart from one that answered with an error.

describe('4.6 what a query answered', () => {
  it('gives the rows, an empty list too', () => {
    expect(rows({ data: [1, 2], error: null, status: 200 })).toEqual([1, 2]);
    expect(rows({ data: [], error: null })).toEqual([]);
  });

  it("throws the query's own error", () => {
    const error = new Error('permission denied for table courses');
    expect(() => rows({ data: null, error, status: 403 })).toThrow(error);
    expect(() => rows({ data: null, error })).toThrow(error);
    expect(() => rows({ data: null, error: null, status: 200 })).toThrow('No data');
  });

  it('9.12 tells a server out of reach apart', () => {
    const error = new Error('TypeError: Failed to fetch');
    expect(() => rows({ data: null, error, status: 0 })).toThrow(UnreachableError);
    expect(() => rows({ data: null, error, status: 503 })).not.toThrow(UnreachableError);
  });
});
