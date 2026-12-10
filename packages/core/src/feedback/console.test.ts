import { describe, expect, test } from 'vitest';
import { FEEDBACK_STATUSES, feedbackAccess, type PlatformRole } from './console';

describe('CON-F-003 feedback in the console', () => {
  test('CON-F-003 statuses are new, triaged and closed', () => {
    expect(FEEDBACK_STATUSES).toEqual(['new', 'triaged', 'closed']);
  });

  test.each<[PlatformRole[], boolean, boolean, boolean]>([
    [['moderator'], true, true, true],
    [['admin'], true, true, true],
    [['super_admin'], true, true, true],
    [['developer'], true, false, false],
    [['maintainer'], false, false, false],
    [[], false, false, false],
    [['developer', 'admin'], true, true, true],
    [['maintainer', 'developer'], true, false, false],
  ])(
    'CON-F-003 roles %j: read %s, contact %s, status %s',
    (roles, read, seeContact, changeStatus) => {
      expect(feedbackAccess(roles)).toEqual({ read, seeContact, changeStatus });
    },
  );
});
