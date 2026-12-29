import { describe, expect, it } from 'vitest';
import { wayOf, type Way } from './requests';

// 4.8: what the service worker does with a request, one row of ADR-0036's table each. The first
// row, the build's own files and /offline, is Serwist's own (e2e/offline.spec.ts).

const ORIGIN = 'https://a.test';
const OPENING = { method: 'GET', mode: 'navigate' } as const;
/** What a page asks for once it is open. */
const FETCH = { method: 'GET', mode: 'cors' } as const;

function wayTo(
  address: string,
  request: Pick<Request, 'method' | 'mode'> = OPENING,
  headers: HeadersInit = {},
): Way {
  return wayOf({ ...request, headers: new Headers(headers) }, new URL(address, ORIGIN), ORIGIN);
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

  it('4.8 a pressed link to a page that is kept opens it too', () => {
    const pressed = { RSC: '1', 'Next-Router-State-Tree': '%5B%5D' };
    expect(wayTo('/app/classes?_rsc=1a2b3', FETCH, pressed)).toBe('link to a kept page');
    expect(wayTo('/app/classes/any-id?_rsc=1a2b3', FETCH, pressed)).toBe('link to a kept page');
    expect(wayTo('/app/settings/account?_rsc=1a2b3', FETCH, pressed)).toBe('untouched');
    expect(wayTo('/help?_rsc=1a2b3', FETCH, pressed)).toBe('untouched');
    // What Next.js fetches ahead, for the links that are in view.
    const ahead = { ...pressed, 'Next-Router-Prefetch': '1' };
    expect(wayTo('/app/classes?_rsc=1a2b3', FETCH, ahead)).toBe('untouched');
  });

  it('4.8 anything else goes on as if there were no worker', () => {
    // A form, one that Next.js sends, and what a screen asks for.
    expect(wayTo('/app/classes', { method: 'POST', mode: 'navigate' })).toBe('untouched');
    expect(wayTo('/app/classes', { method: 'POST', mode: 'cors' }, { RSC: '1' })).toBe('untouched');
    expect(wayTo('/app/classes', FETCH)).toBe('untouched');
  });
});
