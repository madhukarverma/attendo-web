/**
 * Platform roles and what each may do in the staff console (section 7, CON-F-*). The console's
 * navigation and server actions use these; every RPC checks the same rules again in SQL
 * (SEC-S-004).
 */
export const PLATFORM_ROLES = [
  'super_admin',
  'admin',
  'moderator',
  'maintainer',
  'developer',
] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export type DeployEnvironment = 'production' | 'staging' | 'local';

/** Console sections in navigation order (8.16). */
export const CONSOLE_SECTIONS = [
  'overview',
  'reports',
  'feedback',
  'users',
  'packs',
  'flags',
  'system',
  'audit',
] as const;
export type ConsoleSection = (typeof CONSOLE_SECTIONS)[number];

const ADMINS: readonly PlatformRole[] = ['super_admin', 'admin'];

function holdsAny(roles: readonly PlatformRole[], allowed: readonly PlatformRole[]): boolean {
  return roles.some((role) => allowed.includes(role));
}

/** Section 7, one row per console section. Overview has counts only, so every staff role sees it. */
export function canOpenSection(
  roles: readonly PlatformRole[],
  section: ConsoleSection,
  environment: DeployEnvironment,
): boolean {
  switch (section) {
    case 'overview':
      return roles.length > 0;
    case 'reports':
    case 'users':
      return holdsAny(roles, [...ADMINS, 'moderator']);
    case 'feedback':
      return holdsAny(roles, [...ADMINS, 'moderator', 'developer']);
    case 'packs':
      return holdsAny(roles, [...ADMINS, 'maintainer']);
    case 'flags':
      return (
        holdsAny(roles, ADMINS) || (environment !== 'production' && roles.includes('developer'))
      );
    case 'system':
    case 'audit':
      return holdsAny(roles, [...ADMINS, 'developer']);
  }
}

/** Role-based navigation: the sections a role allows, in order (8.16). */
export function consoleSections(
  roles: readonly PlatformRole[],
  environment: DeployEnvironment,
): ConsoleSection[] {
  return CONSOLE_SECTIONS.filter((section) => canOpenSection(roles, section, environment));
}

/** Hide announcements, resolve reports, suspend users for up to 30 days. */
export function canModerate(roles: readonly PlatformRole[]): boolean {
  return holdsAny(roles, [...ADMINS, 'moderator']);
}

/** Only an admin grants the teacher flag, after checking the person (section 7). */
export function canVerifyTeacher(roles: readonly PlatformRole[]): boolean {
  return holdsAny(roles, ADMINS);
}

/**
 * Users search (CON-F-004): moderators see display name and friend code; admins can also search
 * by email.
 */
export function userSearchScope(roles: readonly PlatformRole[]): 'full' | 'basic' | null {
  if (holdsAny(roles, ADMINS)) return 'full';
  if (roles.includes('moderator')) return 'basic';
  return null;
}

/** Audit log (CON-F-008): admins read all of it, developers only actions and times. */
export function auditLogScope(roles: readonly PlatformRole[]): 'full' | 'actions_only' | null {
  if (holdsAny(roles, ADMINS)) return 'full';
  if (roles.includes('developer')) return 'actions_only';
  return null;
}

/** Admins grant moderator, maintainer and developer; a super admin grants every role. */
export function grantableRoles(roles: readonly PlatformRole[]): PlatformRole[] {
  if (roles.includes('super_admin')) return [...PLATFORM_ROLES];
  if (roles.includes('admin')) return ['moderator', 'maintainer', 'developer'];
  return [];
}

export type RoleChangeOutcome =
  { ok: true; changed: boolean } | { ok: false; code: 'CON-951' | 'CON-953' };

/**
 * Granting or revoking a platform role. The same set of roles can be granted and revoked. The
 * last super admin can't be revoked, or nobody could grant roles again (CON-953).
 */
export function checkRoleChange(facts: {
  actorRoles: readonly PlatformRole[];
  change: 'grant' | 'revoke';
  role: PlatformRole;
  targetHasRole: boolean;
  superAdminCount: number;
}): RoleChangeOutcome {
  if (!grantableRoles(facts.actorRoles).includes(facts.role)) return { ok: false, code: 'CON-951' };
  if (facts.change === 'grant') return { ok: true, changed: !facts.targetHasRole };
  if (!facts.targetHasRole) return { ok: true, changed: false };
  if (facts.role === 'super_admin' && facts.superAdminCount <= 1) {
    return { ok: false, code: 'CON-953' };
  }
  return { ok: true, changed: true };
}
