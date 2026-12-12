import { afterEach, describe, expect, it, vi } from 'vitest';

// The cookies the server client writes when a server action or /auth/callback signs someone
// in: through Next.js's cookie store (mocked), after a sign-in answered by a stubbed Supabase.
const state = vi.hoisted(() => {
  const shared: { host: string; set: { name: string; options: Record<string, unknown> }[] } = {
    host: 'attendo.example',
    set: [],
  };
  return shared;
});

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      getAll: () => [],
      set: (name: string, _value: string, options: Record<string, unknown>) => {
        state.set.push({ name, options });
      },
    }),
  headers: () => Promise.resolve(new Headers({ host: state.host })),
}));

const session = {
  access_token: 'header.payload.signature',
  token_type: 'bearer',
  expires_in: 3600,
  // An hour from now, so the session never looks expired whenever the test runs.
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refresh-token',
  user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated' },
};

async function signIn(host: string) {
  vi.resetModules();
  state.host = host;
  state.set = [];
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnop.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => Promise.resolve(Response.json(session))),
  );
  const { createSupabaseServerClient } = await import('./server');
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: 'asha@example.com',
    password: 'correct horse battery staple',
  });
  expect(error).toBeNull();
  return state.set.filter(({ name }) => name.startsWith('sb-abcdefghijklmnop-auth-token'));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AUTH-F-005 the session cookie a server action writes', () => {
  it('AUTH-F-005 lasts 30 days, SameSite Lax and Secure', async () => {
    const written = await signIn('attendo.example');
    expect(written.length).toBeGreaterThan(0);
    for (const { options } of written) {
      expect(options).toMatchObject({
        maxAge: 2_592_000,
        sameSite: 'lax',
        secure: true,
        path: '/',
      });
    }
  });

  it('AUTH-F-005 is not Secure on a local http server', async () => {
    const written = await signIn('localhost:3000');
    expect(written.length).toBeGreaterThan(0);
    for (const { options } of written) expect(options.secure).toBe(false);
  });
});
