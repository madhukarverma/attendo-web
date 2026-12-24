import { createChunks, stringToBase64URL } from '@supabase/ssr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The cookies come from @supabase/ssr's own encoder; browser.test.ts reads one that the real
// client wrote.
const ASHA = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';
const KEY = 'sb-abcdefghijklmnop-auth-token';

function sessionCookies(sub: unknown, { padding = 0, expiresAt = 4_102_444_800 } = {}): string {
  const claims = stringToBase64URL(JSON.stringify({ sub, exp: expiresAt }));
  const session = {
    access_token: `header.${claims}.signature`,
    expires_at: expiresAt,
    user: { id: sub, user_metadata: { full_name: `अशा ${'x'.repeat(padding)}` } },
  };
  return createChunks(KEY, `base64-${stringToBase64URL(JSON.stringify(session))}`)
    .map(({ name, value }) => `${name}=${value}`)
    .join('; ');
}

async function signedInWith(cookie: string): Promise<string | null> {
  vi.stubGlobal('document', { cookie });
  const { sessionUserId } = await import('./session-user');
  return sessionUserId();
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnop.supabase.co');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('4.4.9 whose session this browser holds', () => {
  it("is the token's student, among other cookies", async () => {
    expect(await signedInWith(`theme=dark; ${sessionCookies(ASHA)}; other=1`)).toBe(ASHA);
  });

  it('reads a session split over several cookies', async () => {
    const cookies = sessionCookies(ASHA, { padding: 6_000 });
    expect(cookies).toContain(`${KEY}.1=`);
    expect(await signedInWith(cookies)).toBe(ASHA);
  });

  it('reads an expired session just the same', async () => {
    expect(await signedInWith(sessionCookies(ASHA, { expiresAt: 1_000 }))).toBe(ASHA);
  });

  it.each([
    ['no cookie', ''],
    ["another project's session", sessionCookies(ASHA).replaceAll(KEY, 'sb-other-auth-token')],
    ['a cookie that does not read', `${KEY}=base64-%%%`],
    ['a session without a token', `${KEY}=base64-${stringToBase64URL('{}')}`],
    ['a token without a student', sessionCookies(undefined)],
  ])('is null with %s', async (_label, cookie) => {
    expect(await signedInWith(cookie)).toBeNull();
  });
});
