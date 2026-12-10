import { describe, expect, test } from 'vitest';
import {
  ACCOUNT_DELETION,
  DAILY_JOB,
  deletionDueAt,
  isDeleteConfirmation,
  isDeletionDue,
  isRecentlyAuthenticated,
  scheduledDeletion,
} from './deletion';

const NOW = new Date('2026-09-15T03:30:00Z'); // TEST_NOW, 09:00 IST (spec 14.3)
const seconds = (date: Date): number => Math.floor(date.getTime() / 1000);

describe('DATA-F-003 confirming a deletion', () => {
  test('DATA-F-003 the rules: 7 days, sign-in within 5 minutes, type DELETE', () => {
    expect(ACCOUNT_DELETION).toEqual({
      graceDays: 7,
      reauthWindowSeconds: 300,
      confirmPhrase: 'DELETE',
    });
    expect(DAILY_JOB).toEqual({ hour: 3, minute: 0, timeZone: 'Asia/Kolkata' });
  });

  test.each(['DELETE', ' DELETE ', 'DELETE\n'])('DATA-F-003 %j confirms', (typed) => {
    expect(isDeleteConfirmation(typed)).toBe(true);
  });

  test.each(['delete', 'Delete', 'DELET', 'DELETE IT', '', '"DELETE"'])(
    'DATA-F-003 %j does not confirm',
    (typed) => {
      expect(isDeleteConfirmation(typed)).toBe(false);
    },
  );
});

describe('DATA-F-003 re-authentication within the last 5 minutes', () => {
  test('DATA-F-003 a sign-in 4 minutes ago counts', () => {
    const amr = [{ method: 'password', timestamp: seconds(NOW) - 240 }];
    expect(isRecentlyAuthenticated(amr, NOW)).toBe(true);
  });

  test('DATA-F-003 exactly 5 minutes ago still counts, a second more does not', () => {
    expect(isRecentlyAuthenticated([{ method: 'oauth', timestamp: seconds(NOW) - 300 }], NOW)).toBe(
      true,
    );
    expect(isRecentlyAuthenticated([{ method: 'oauth', timestamp: seconds(NOW) - 301 }], NOW)).toBe(
      false,
    );
  });

  test('DATA-F-003 the latest sign-in method is the one that counts', () => {
    const amr = [
      { method: 'password', timestamp: seconds(NOW) - 86_400 },
      { method: 'totp', timestamp: seconds(NOW) - 60 },
    ];
    expect(isRecentlyAuthenticated(amr, NOW)).toBe(true);
  });

  test('DATA-F-003 no sign-in record means sign in again', () => {
    expect(isRecentlyAuthenticated([], NOW)).toBe(false);
  });

  test('DATA-F-003 a sign-in a little in the future (clock drift) counts, far ahead does not', () => {
    expect(
      isRecentlyAuthenticated([{ method: 'password', timestamp: seconds(NOW) + 30 }], NOW),
    ).toBe(true);
    expect(
      isRecentlyAuthenticated([{ method: 'password', timestamp: seconds(NOW) + 3600 }], NOW),
    ).toBe(false);
  });
});

describe('DATA-F-003 the 7-day schedule', () => {
  const requested = new Date('2026-12-10T15:30:00Z'); // 21:00 IST on 10 Dec

  test('DATA-F-003 due exactly 7 days after the request', () => {
    expect(deletionDueAt(requested).toISOString()).toBe('2026-12-17T15:30:00.000Z');
  });

  test('DATA-F-003 the daily job purges only once the 7 days are up', () => {
    expect(isDeletionDue(requested, new Date('2026-12-17T15:29:59Z'))).toBe(false);
    expect(isDeletionDue(requested, new Date('2026-12-17T15:30:00Z'))).toBe(true);
  });

  test('DATA-F-003 the banner date is the daily run that deletes the account', () => {
    const { runsAt, localDate } = scheduledDeletion(requested, 'Asia/Kolkata');
    expect(runsAt.toISOString()).toBe('2026-12-17T21:30:00.000Z'); // 03:00 IST on 18 Dec
    expect(localDate).toBe('2026-12-18');
  });

  test('DATA-F-003 a request made at 03:00 IST is deleted by the run 7 days later', () => {
    const atRun = new Date('2026-12-10T21:30:00Z');
    const { runsAt } = scheduledDeletion(atRun, 'Asia/Kolkata');
    expect(runsAt.toISOString()).toBe('2026-12-17T21:30:00.000Z');
    expect(isDeletionDue(atRun, runsAt)).toBe(true);
  });

  test('ACAD-F-001 the banner date uses the institution time zone', () => {
    expect(scheduledDeletion(requested, 'UTC').localDate).toBe('2026-12-17');
  });
});
