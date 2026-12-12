import { NextRequest, NextResponse } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The cookie @supabase/ssr actually writes, through the proxy's client: a session saved after a
// sign-in answered by a stubbed Supabase Auth.
const session = {
  access_token: 'header.payload.signature',
  token_type: 'bearer',
  expires_in: 3600,
  // An hour from now, so the session never looks expired whenever the test runs.
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refresh-token',
  user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated' },
};

async function signedInCookies(url: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnop.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => Promise.resolve(Response.json(session))),
  );
  const { createProxySupabase } = await import('./proxy');
  const { supabase, commit } = createProxySupabase(new NextRequest(url));
  const { error } = await supabase.auth.signInWithPassword({
    email: 'asha@example.com',
    password: 'correct horse battery staple',
  });
  expect(error).toBeNull();
  return commit(NextResponse.next())
    .headers.getSetCookie()
    .filter((cookie) => cookie.startsWith('sb-abcdefghijklmnop-auth-token'));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AUTH-F-005 the session cookie the proxy writes', () => {
  it('AUTH-F-005 lasts 30 days, SameSite Lax and Secure', async () => {
    const cookies = await signedInCookies('https://attendo.example/app');
    expect(cookies.length).toBeGreaterThan(0);
    for (const cookie of cookies) {
      expect(cookie).toContain('Max-Age=2592000');
      expect(cookie).not.toContain('Max-Age=34560000');
      expect(cookie).toMatch(/SameSite=lax/i);
      expect(cookie).toMatch(/; Secure/i);
      expect(cookie).toContain('Path=/');
    }
  });

  it('AUTH-F-005 is not Secure on a local http server', async () => {
    const cookies = await signedInCookies('http://localhost:3000/app');
    expect(cookies.length).toBeGreaterThan(0);
    for (const cookie of cookies) expect(cookie).not.toMatch(/; Secure/i);
  });
});
