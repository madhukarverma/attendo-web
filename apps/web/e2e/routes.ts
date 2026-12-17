// One URL for every page in spec 4.3, by who may open it. Dynamic segments use a sample value.

/** Pages anyone can open: static public pages and the signed-out auth screens. */
export const openPages = [
  '/',
  '/about',
  '/privacy',
  '/terms',
  '/help',
  '/help/errors/AUTH-101',
  '/changelog',
  '/offline',
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
] as const;

/** Pages the proxy sends signed-out visitors away from (4.3): security.spec.ts checks the
 * redirects; smoke.spec.ts runs axe on the /app ones as a seeded student (TG15). */
export const signedInPages = [
  '/welcome',
  '/onboarding',
  '/app',
  '/app/classes',
  '/app/classes/0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f23',
  '/app/timetable',
  '/app/calendar',
  '/app/tasks',
  '/app/focus',
  '/app/stats',
  '/app/groups',
  '/app/groups/0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f24',
  '/app/groups/join',
  '/app/friends',
  '/app/friends/0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f25',
  '/app/notifications',
  '/app/settings',
  '/app/settings/profile',
  '/app/settings/academics',
  '/console',
] as const;
