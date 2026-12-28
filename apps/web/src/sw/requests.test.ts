import { describe, expect, it } from 'vitest';
import { wayOf, type Way } from './requests';

// 4.8: what the service worker does with a request, one row of ADR-0036's table each. The first
// row, the build's own files and /offline, is Serwist's own (e2e/offline.spec.ts).

const ORIGIN = 'https://a.test';
const OPENING = { method: 'GET', mode: 'navigate' } as const;

function wayTo(address: string, request: Parameters<typeof wayOf>[0] = OPENING): Way {
  return wayOf(request, new URL(address, ORIGIN), ORIGIN);
}

describe('4.8 what the service worker does with a request', () => {
  it.each<[string, Way, string[]]>([
    [
      "the app's pages that are kept",
      'kept page',
      [
        '/app',
        '/app?welcome=1',
        '/app/classes?date=2026-09-14',
        '/app/classes/any-id',
        '/app/tasks',
      ],
    ],
    [
      "the app's other pages",
      'other page',
      ['/app/settings/account', '/app/settings/academics', '/app/groups/join', '/app/none'],
    ],
    ['the public pages', 'public page', ['/', '/help', '/help/errors/SYNC-201', '/privacy']],
    [
      'the sign-in screens, and the two pages after them',
      'other page',
      ['/sign-in?next=%2Fapp', '/sign-up', '/verify-email', '/welcome', '/onboarding'],
    ],
    [
      'the server’s own addresses, links that work once, and the console',
      'untouched',
      ['/api/health', '/auth/confirm?token_hash=abc', '/auth/callback?code=abc', '/console'],
    ],
    ['another site', 'untouched', ['https://b.test/app']],
  ])('4.8 opening %s: %s', (_what, way, addresses) => {
    expect(addresses.map((address) => wayTo(address))).toEqual(addresses.map(() => way));
  });

  it('4.8 anything but opening a page goes on as if there were no worker', () => {
    // A form, what a screen asks for, and what Next.js fetches for a link.
    expect(wayTo('/app/classes', { method: 'POST', mode: 'navigate' })).toBe('untouched');
    expect(wayTo('/app/classes', { method: 'GET', mode: 'cors' })).toBe('untouched');
    expect(wayTo('/app/classes?_rsc=1a2b3', { method: 'GET', mode: 'cors' })).toBe('untouched');
  });
});
