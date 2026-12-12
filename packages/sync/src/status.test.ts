import { describe, expect, test } from 'vitest';
import { syncChip } from './status';

describe('4.4.8 sync chip', () => {
  test.each([
    [{ pending: 0, dead: 0, pushing: false, online: true }, { state: 'saved' }],
    [{ pending: 0, dead: 0, pushing: false, online: false }, { state: 'saved' }],
    [{ pending: 2, dead: 0, pushing: true, online: true }, { state: 'saving' }],
    [{ pending: 2, dead: 0, pushing: false, online: true }, { state: 'saving' }],
    [{ pending: 0, dead: 0, pushing: true, online: true }, { state: 'saving' }],
    [{ pending: 2, dead: 0, pushing: false, online: false }, { state: 'offline' }],
    [{ pending: 2, dead: 0, pushing: true, online: false }, { state: 'offline' }],
    [
      { pending: 0, dead: 1, pushing: false, online: true },
      { state: 'problem', code: 'SYNC-204' },
    ],
    [
      { pending: 3, dead: 1, pushing: true, online: false },
      { state: 'problem', code: 'SYNC-204' },
    ],
  ])('%o shows %o', (input, chip) => {
    expect(syncChip(input)).toEqual(chip);
  });
});
