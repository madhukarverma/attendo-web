import { describe, expect, it } from 'vitest';
import {
  accessFor,
  decide,
  isDynamicAccess,
  landingFor,
  signInFor,
  viewerOf,
  type Viewer,
} from './access';

const student: Viewer = { consented: true, onboarded: true, staff: false, mfa: false };
const noConsent: Viewer = { ...student, consented: false, onboarded: false };
const notOnboarded: Viewer = { ...student, onboarded: false };
const staffNoMfa: Viewer = { ...student, staff: true };
const staff: Viewer = { ...student, staff: true, mfa: true };

describe('4.3 which rule each path follows', () => {
  it.each([
    ['/', 'public'],
    ['/about', 'public'],
    ['/help/errors/AUTH-101', 'public'],
    ['/offline', 'public'],
    ['/application', 'public'],
    ['/consoles', 'public'],
    ['/sign-in', 'signedOut'],
    ['/reset-password', 'signedOut'],
    ['/welcome', 'consent'],
    ['/onboarding', 'onboarding'],
    ['/app', 'app'],
    ['/app/settings/profile', 'app'],
    ['/console', 'console'],
    ['/console/users', 'console'],
  ] as const)('4.3 %s is %s', (path, access) => {
    expect(accessFor(path)).toBe(access);
  });

  it('SEC-S-028 only public pages are static (no nonce)', () => {
    expect(isDynamicAccess('public')).toBe(false);
    for (const access of ['signedOut', 'consent', 'onboarding', 'app', 'console'] as const) {
      expect(isDynamicAccess(access)).toBe(true);
    }
  });
});

describe('4.3 the proxy redirect matrix', () => {
  // [path, viewer, expected]
  const cases: [string, Viewer | null, string][] = [
    ['/', null, 'next'],
    ['/sign-in', null, 'next'],
    ['/sign-in', student, 'next'],
    ['/app', null, '/sign-in?next=%2Fapp'],
    ['/app/classes?tab=all', null, '/sign-in?next=%2Fapp%2Fclasses%3Ftab%3Dall'],
    ['/app', noConsent, '/welcome'],
    ['/app', notOnboarded, '/onboarding'],
    ['/app', student, 'next'],
    ['/welcome', null, '/sign-in?next=%2Fwelcome'],
    ['/welcome', noConsent, 'next'],
    ['/welcome', notOnboarded, '/onboarding'],
    ['/welcome', student, '/app'],
    ['/onboarding', null, '/sign-in?next=%2Fonboarding'],
    ['/onboarding', noConsent, '/welcome'],
    ['/onboarding', notOnboarded, 'next'],
    ['/onboarding', student, '/app'],
    ['/console', null, '/sign-in?next=%2Fconsole'],
    ['/console', noConsent, '/welcome'],
    ['/console', student, '404'],
    ['/console', staffNoMfa, '404'],
    ['/console/users', staff, 'next'],
  ];

  it.each(cases)('4.3 %s for %j goes to %s', (pathWithQuery, viewer, expected) => {
    const decision = decide(accessFor(pathWithQuery.split('?')[0] ?? ''), pathWithQuery, viewer);
    const outcome =
      decision.kind === 'redirect' ? decision.to : decision.kind === 'notFound' ? '404' : 'next';
    expect(outcome).toBe(expected);
  });

  it('SEC-S-005 the console needs a platform role and a second factor', () => {
    expect(decide('console', '/console', staffNoMfa)).toEqual({ kind: 'notFound' });
    expect(decide('console', '/console', staff)).toEqual({ kind: 'next' });
  });

  it('4.3 a path that would be unsafe as next is dropped, not passed on', () => {
    expect(signInFor('//evil.example')).toBe('/sign-in');
  });
});

describe('4.3 where a server action sends a signed-in visitor', () => {
  it('4.3 a viewer is read from the profile; no profile yet counts as neither', () => {
    const roles = { staff: false, mfa: false };
    expect(viewerOf({ age_confirmed_at: '2026-09-01', onboarded_at: null }, roles)).toEqual(
      notOnboarded,
    );
    expect(viewerOf(null, roles)).toEqual(noConsent);
    expect(viewerOf(null, { staff: true, mfa: true })).toMatchObject({ staff: true, mfa: true });
  });

  it.each([
    ['/app', student, '/app'],
    ['/app/classes?tab=all', student, '/app/classes?tab=all'],
    ['/app/classes?tab=all', notOnboarded, '/onboarding'],
    ['/app', noConsent, '/welcome'],
    ['/help', notOnboarded, '/help'],
    ['/console', student, '/console'],
  ] as const)('4.3 %s for %j lands on %s', (path, viewer, expected) => {
    expect(landingFor(path, viewer)).toBe(expected);
  });
});
