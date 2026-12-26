// Fakes for the auth actions' tests: a Supabase client that records its calls, an in-memory
// sliding-window limiter with the real RATE_LIMITS, and switchable Turnstile and breach checks.
import { fixedClock, type Clock } from '@attendo/core';
import { vi } from 'vitest';
import type { AuthDeps } from '../features/auth/server/deps';
import { RATE_LIMITS, limitKey, type RateLimiter } from '../server/rate-limit';

type Answer = { data?: unknown; error: { code?: string; message: string } | null };

const UNITS: Record<string, number> = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

function windowMs(window: string): number {
  const [amount = '0', unit = 's'] = window.split(' ');
  return Number(amount) * (UNITS[unit] ?? 0);
}

/** Counts requests per window and key against the clock, as Upstash's sliding window does. */
export function memoryLimiter(clock: Clock): RateLimiter & { calls: string[] } {
  const hits = new Map<string, number[]>();
  const calls: string[] = [];
  return {
    calls,
    allow(name, ...parts) {
      calls.push(name);
      const { tokens, window } = RATE_LIMITS[name];
      const key = `${name}:${limitKey(parts, 'test-key-secret')}`;
      const now = clock.now().getTime();
      const recent = (hits.get(key) ?? []).filter((at) => at > now - windowMs(window));
      const allowed = recent.length < tokens;
      if (allowed) recent.push(now);
      hits.set(key, recent);
      return Promise.resolve(allowed);
    },
  };
}

const ok = (data: unknown = {}): Promise<Answer> => Promise.resolve({ data, error: null });

/** A Supabase client with the calls the auth actions make; each one can be given an answer. */
export function fakeSupabase() {
  // An onboarded student's profile; a test can clear the dates or suspend them.
  const profile = {
    suspended_until: null as string | null,
    age_confirmed_at: '2026-09-01T09:00:00+05:30' as string | null,
    onboarded_at: '2026-09-01T09:05:00+05:30' as string | null,
  };
  const auth = {
    // A new address: the account has a way to sign in, and holds what the sign-up sent.
    signUp: vi.fn(({ options }: { options: { data: Record<string, unknown> } }) =>
      ok({
        user: { id: 'new-user', identities: [{ provider: 'email' }], user_metadata: options.data },
      }),
    ),
    signInWithPassword: vi.fn(() => ok({ user: { id: 'user-1' }, session: {} })),
    resend: vi.fn(() => ok()),
    resetPasswordForEmail: vi.fn(() => ok()),
    getUser: vi.fn(() => ok({ user: { id: 'user-1' } })),
    updateUser: vi.fn(() => ok({ user: { id: 'user-1' } })),
    signOut: vi.fn(() => Promise.resolve({ error: null as Answer['error'] })),
    verifyOtp: vi.fn(() => ok({ session: {} })),
    exchangeCodeForSession: vi.fn(() => ok({ session: {} })),
  };
  const rpc = vi.fn(() => ok(null));
  const maybeSingle = vi.fn(() => ok({ ...profile }));
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }));
  return { auth, rpc, from, profile, maybeSingle };
}

export type FakeSupabase = ReturnType<typeof fakeSupabase>;

export function fakeDeps(overrides: Partial<AuthDeps> = {}) {
  const clock = movable();
  const supabase = fakeSupabase();
  const limiter = memoryLimiter(clock);
  const turnstile = {
    verify: vi.fn((_token: string, _ip: string | null) => Promise.resolve(true)),
  };
  const breaches = {
    isBreached: vi.fn((_password: string) => Promise.resolve<boolean | null>(false)),
  };
  const warnings: string[] = [];
  /** The marks kept in this browser, oldest first (sign-up-mark.ts). */
  const marks: string[] = [];
  const renewSignUpMark = vi.fn();
  const reports: string[] = [];
  const deps: AuthDeps = {
    supabase: supabase as unknown as AuthDeps['supabase'],
    limiter,
    turnstile,
    breaches,
    ip: '203.0.113.7',
    origin: 'https://attendo.example',
    clock,
    keepSignUpMark(mark) {
      marks.push(mark);
    },
    renewSignUpMark,
    warn(route, code) {
      warnings.push(`${route} ${code}`);
    },
    report(_error, code) {
      reports.push(code);
    },
    ...overrides,
  };
  return {
    deps,
    clock,
    supabase,
    limiter,
    turnstile,
    breaches,
    marks,
    renewSignUpMark,
    warnings,
    reports,
  };
}

/** A clock at TEST_NOW that tests move forward. */
export function movable(): Clock & { advance(ms: number): void } {
  let at = fixedClock().now().getTime();
  return {
    now: () => new Date(at),
    advance(ms) {
      at += ms;
    },
  };
}

/** A Supabase auth error as supabase-js gives it. */
export function authError(code: string, message = `fake ${code}`) {
  return { data: { user: null, session: null }, error: { code, message } };
}
