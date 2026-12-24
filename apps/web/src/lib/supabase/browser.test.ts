import { afterEach, describe, expect, it, vi } from 'vitest';

// The cookies the browser client writes through its own document.cookie methods, after a
// sign-in answered by a stubbed Supabase. A minimal window and document stand in for a browser.
// @supabase/ssr keeps one browser client per page (a singleton that outlives resetModules), so
// this file has one case; `secure: false` on http is covered in cookies.test.ts.
const USER = '00000000-0000-4000-8000-000000000001';
const session = {
  // The payload is {"sub": USER}.
  access_token: `header.${btoa(JSON.stringify({ sub: USER })).replaceAll('=', '')}.signature`,
  token_type: 'bearer',
  expires_in: 3600,
  // An hour from now: a fixed time would pass, and an expired session makes the client refresh
  // in the background after the fake document is gone.
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refresh-token',
  user: { id: USER, aud: 'authenticated', role: 'authenticated' },
};

function fakeBrowser(protocol: string) {
  const written: string[] = [];
  const jar = new Map<string, string>();
  const document = {
    get cookie() {
      return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    },
    set cookie(line: string) {
      written.push(line);
      const [pair = ''] = line.split(';');
      const at = pair.indexOf('=');
      jar.set(pair.slice(0, at), pair.slice(at + 1));
    },
    visibilityState: 'visible',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  const window = {
    document,
    location: { protocol, href: `${protocol}//attendo.example/sign-in` },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', window);
  return written;
}

async function signIn(protocol: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnop.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => Promise.resolve(Response.json(session))),
  );
  const written = fakeBrowser(protocol);
  const { createSupabaseBrowserClient } = await import('./browser');
  const client = createSupabaseBrowserClient();
  const { error } = await client.auth.signInWithPassword({
    email: 'asha@example.com',
    password: 'correct horse battery staple',
  });
  expect(error).toBeNull();
  // No timers left running once the fake browser is taken away.
  await client.auth.stopAutoRefresh();
  const { sessionUserId } = await import('./session-user');
  return {
    written: written.filter((line) => line.startsWith('sb-abcdefghijklmnop-auth-token')),
    signedIn: sessionUserId(),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AUTH-F-005 the session cookie the browser writes', () => {
  it('AUTH-F-005 lasts 30 days, SameSite Lax and Secure on https; session-user.ts reads it', async () => {
    const { written, signedIn } = await signIn('https:');
    expect(signedIn).toBe(USER);
    expect(written.length).toBeGreaterThan(0);
    for (const line of written) {
      expect(line).toContain('Max-Age=2592000');
      expect(line).toContain('Path=/');
      expect(line).toContain('SameSite=Lax');
      expect(line).toContain('; Secure');
    }
  });
});
