import { describe, expect, it } from 'vitest';
import {
  auditLogScope,
  canModerate,
  canOpenSection,
  canVerifyTeacher,
  checkRoleChange,
  consoleSections,
  grantableRoles,
  PLATFORM_ROLES,
  userSearchScope,
  type PlatformRole,
} from './platform';

describe('console navigation (8.16)', () => {
  it('SEC-S-005 a user without a platform role sees no section', () => {
    expect(consoleSections([], 'production')).toEqual([]);
  });

  it('section 7 a moderator sees overview, reports, feedback and users', () => {
    expect(consoleSections(['moderator'], 'production')).toEqual([
      'overview',
      'reports',
      'feedback',
      'users',
    ]);
  });

  it('section 7 a maintainer sees overview and college packs', () => {
    expect(consoleSections(['maintainer'], 'production')).toEqual(['overview', 'packs']);
  });

  it('section 7 a developer sees flags on staging only, plus system and the audit log', () => {
    expect(consoleSections(['developer'], 'production')).toEqual([
      'overview',
      'feedback',
      'system',
      'audit',
    ]);
    expect(consoleSections(['developer'], 'staging')).toEqual([
      'overview',
      'feedback',
      'flags',
      'system',
      'audit',
    ]);
    expect(canOpenSection(['developer'], 'flags', 'local')).toBe(true);
  });

  it('section 7 admins and super admins see every section', () => {
    const all = ['overview', 'reports', 'feedback', 'users', 'packs', 'flags', 'system', 'audit'];
    expect(consoleSections(['admin'], 'production')).toEqual(all);
    expect(consoleSections(['super_admin'], 'production')).toEqual(all);
  });

  it('section 7 several roles combine', () => {
    expect(consoleSections(['moderator', 'maintainer'], 'production')).toEqual([
      'overview',
      'reports',
      'feedback',
      'users',
      'packs',
    ]);
  });

  it('CON-951 a moderator cannot open the audit log or packs', () => {
    expect(canOpenSection(['moderator'], 'audit', 'production')).toBe(false);
    expect(canOpenSection(['moderator'], 'packs', 'production')).toBe(false);
  });
});

describe('staff capabilities (section 7)', () => {
  it('CON-F-002 moderators, admins and super admins moderate; others do not', () => {
    expect(
      (['moderator', 'admin', 'super_admin'] as const).every((role) => canModerate([role])),
    ).toBe(true);
    expect((['maintainer', 'developer'] as const).some((role) => canModerate([role]))).toBe(false);
    expect(canModerate([])).toBe(false);
  });

  it('CON-F-004 only admins verify teachers', () => {
    expect(canVerifyTeacher(['admin'])).toBe(true);
    expect(canVerifyTeacher(['super_admin'])).toBe(true);
    for (const role of ['moderator', 'maintainer', 'developer'] as const)
      expect(canVerifyTeacher([role])).toBe(false);
  });

  it('CON-F-004 moderators search by name and code; admins also by email', () => {
    expect(userSearchScope(['moderator'])).toBe('basic');
    expect(userSearchScope(['admin'])).toBe('full');
    expect(userSearchScope(['moderator', 'super_admin'])).toBe('full');
    expect(userSearchScope(['developer'])).toBeNull();
  });

  it('CON-F-008 admins read the whole audit log; developers see actions only', () => {
    expect(auditLogScope(['admin'])).toBe('full');
    expect(auditLogScope(['developer'])).toBe('actions_only');
    expect(auditLogScope(['developer', 'super_admin'])).toBe('full');
    expect(auditLogScope(['moderator'])).toBeNull();
  });
});

describe('granting platform roles', () => {
  const change = (overrides: Partial<Parameters<typeof checkRoleChange>[0]>) =>
    checkRoleChange({
      actorRoles: ['super_admin'],
      change: 'grant',
      role: 'moderator',
      targetHasRole: false,
      superAdminCount: 1,
      ...overrides,
    });

  it('section 7 a super admin grants every role; an admin grants moderator, maintainer and developer', () => {
    expect(grantableRoles(['super_admin'])).toEqual([...PLATFORM_ROLES]);
    expect(grantableRoles(['admin'])).toEqual(['moderator', 'maintainer', 'developer']);
    for (const role of ['moderator', 'maintainer', 'developer'] as const)
      expect(grantableRoles([role])).toEqual([]);
  });

  it('CON-F-004 an admin grants a moderator role', () => {
    expect(change({ actorRoles: ['admin'] })).toEqual({ ok: true, changed: true });
  });

  it('CON-951 an admin cannot grant admin or super admin', () => {
    for (const role of ['admin', 'super_admin'] as const satisfies readonly PlatformRole[]) {
      expect(change({ actorRoles: ['admin'], role })).toEqual({ ok: false, code: 'CON-951' });
    }
  });

  it('CON-951 a moderator cannot grant anything', () => {
    expect(change({ actorRoles: ['moderator'] })).toEqual({ ok: false, code: 'CON-951' });
  });

  it('CON-F-004 granting a role someone already has, or revoking one they lack, changes nothing', () => {
    expect(change({ targetHasRole: true })).toEqual({ ok: true, changed: false });
    expect(change({ change: 'revoke', targetHasRole: false })).toEqual({
      ok: true,
      changed: false,
    });
  });

  it('CON-F-004 revoking follows the same rules as granting', () => {
    expect(change({ actorRoles: ['admin'], change: 'revoke', targetHasRole: true })).toEqual({
      ok: true,
      changed: true,
    });
    expect(
      change({ actorRoles: ['admin'], change: 'revoke', role: 'admin', targetHasRole: true }),
    ).toEqual({
      ok: false,
      code: 'CON-951',
    });
  });

  it('CON-953 the last super admin cannot be revoked', () => {
    expect(
      change({ change: 'revoke', role: 'super_admin', targetHasRole: true, superAdminCount: 1 }),
    ).toEqual({
      ok: false,
      code: 'CON-953',
    });
    expect(
      change({ change: 'revoke', role: 'super_admin', targetHasRole: true, superAdminCount: 2 }),
    ).toEqual({
      ok: true,
      changed: true,
    });
  });
});
