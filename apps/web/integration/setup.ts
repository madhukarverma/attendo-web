import { vi } from 'vitest';
import { publicEnv } from '../src/lib/public-env';
import { isLocalHost } from '../src/lib/supabase/cookies';
import { askingBrowser, SITE } from './browser';

// What stands in for the parts that this process has no copy of. Everything else is the app's own
// code and the local Supabase (CLAUDE.md here).

if (!isLocalHost(new URL(publicEnv.NEXT_PUBLIC_SUPABASE_URL).host)) {
  throw new Error('NEXT_PUBLIC_SUPABASE_URL must be the local stack: these tests make accounts.');
}

interface CookieToSet {
  name: string;
  value: string;
  maxAge?: number;
}

// Next.js knows which request it is answering; here it is the asking Browser's.
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers({ host: new URL(SITE).host })),
  cookies() {
    const browser = askingBrowser();
    const all = () => [...browser.cookies].map(([name, value]) => ({ name, value }));
    return Promise.resolve({
      getAll: all,
      get: (name: string) => all().find((cookie) => cookie.name === name),
      set(cookie: string | CookieToSet, value = '', options: { maxAge?: number } = {}) {
        if (typeof cookie === 'string') browser.keep(cookie, value, options);
        else browser.keep(cookie.name, cookie.value, cookie);
      },
      delete(name: string) {
        browser.keep(name, '');
      },
    });
  },
}));

// The services on the internet: Cloudflare's bot check, the leaked passwords and Upstash's limits.
// Each has unit tests of its own next to it.
vi.mock('../src/server/services', () => ({
  turnstile: () => ({ verify: () => Promise.resolve(true) }),
  pwnedPasswords: () => ({ isBreached: () => Promise.resolve(false) }),
  rateLimiter: () => ({ allow: () => Promise.resolve(true) }),
}));
