// Spec 14.3 (Stage 1 TG15): the deterministic test users, created with confirmed emails through
// Supabase Auth's admin API, for the local stack and staging only. Any other target is refused,
// so production never gets them (SEC-S-020). Staff users with known TOTP secrets join with the
// console (Stage 4).

export interface TestUser {
  readonly email: string;
  readonly displayName: string;
  /** False for an account that signs in as a Google sign-up does: no consent yet (8.1). */
  readonly consented: boolean;
}

/**
 * Enough students for each browser of the end-to-end tests to have its own in every journey that
 * changes one, since the files run side by side, and one for the speed checks.
 */
const STUDENTS = 19;

/**
 * student1 to student19, a class rep and a teacher; example.com never reaches a real inbox.
 * student6 hasn't given consent yet, so signing in leads to "Before you start" (/welcome).
 */
export const TEST_USERS: readonly TestUser[] = [
  ...Array.from({ length: STUDENTS }, (_, index) => index + 1).map((n) => ({
    email: `student${String(n)}@example.com`,
    displayName: `Student ${String(n)}`,
    consented: n !== 6,
  })),
  { email: 'rep@example.com', displayName: 'Class Rep', consented: true },
  { email: 'teacher@example.com', displayName: 'Teacher', consented: true },
];

/**
 * The consent the users are made with, as an email sign-up gives it (handle_new_user,
 * PRV-P-002), so they go straight to onboarding. The version says where it came from: no
 * person accepted the terms.
 */
const CONSENT = { age_confirmed: true, terms_version: 'test-users' } as const;

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** GoTrue's own minimum is 6; a hosted project's test users get a longer one. */
const MIN_PASSWORD = 12;

export interface Target {
  /** The project's API address, such as http://127.0.0.1:54321. */
  readonly url: string;
  /** staging's API address (GitHub variable SUPABASE_STAGING_URL), if known. */
  readonly stagingUrl?: string | undefined;
  /** production's (SUPABASE_PRODUCTION_URL), if known: refused even if staging names it too. */
  readonly productionUrl?: string | undefined;
}

function origin(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * Why the users may not be made at `target`, or null when they may: the local stack, or the
 * address staging is known by, once production's is known too (so a staging variable that holds
 * production's address can't slip through). Everything else is refused, production above all.
 */
export function targetProblem(target: Target, password: string | undefined): string | null {
  const at = origin(target.url);
  if (at === null) return `${target.url} is not a URL`;
  if (!password || password.length < MIN_PASSWORD) {
    return `TEST_USER_PASSWORD must be at least ${String(MIN_PASSWORD)} characters`;
  }
  const production = target.productionUrl ? origin(target.productionUrl) : null;
  if (at === production) return 'that is production, which never gets test users (SEC-S-020)';
  if (LOCAL_HOSTS.has(new URL(at).hostname)) return null;
  if (production === null) {
    return 'SUPABASE_PRODUCTION_URL is missing, so a hosted project could be production (SEC-S-020)';
  }
  const staging = target.stagingUrl ? origin(target.stagingUrl) : null;
  if (at === staging) return null;
  return `${at} is neither the local stack nor staging (SUPABASE_STAGING_URL)`;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface SeedOptions {
  readonly url: string;
  /** The project's secret key: a `sb_secret_...` key, or a legacy service_role JWT. */
  readonly secretKey: string;
  readonly password: string;
  readonly fetchImpl?: Fetch;
}

export type SeedOutcome = 'created' | 'updated';

function adminHeaders(secretKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: secretKey,
    'content-type': 'application/json',
  };
  // A legacy service_role JWT must also be the bearer; the API gateway turns a new secret key
  // into one itself, and refuses it as a bearer on hosted projects.
  if (secretKey.startsWith('eyJ')) headers.authorization = `Bearer ${secretKey}`;
  return headers;
}

async function failure(response: Response, what: string): Promise<Error> {
  // GoTrue's error body names a code; nothing else from it is printed.
  const body = (await response.json().catch(() => ({}))) as { error_code?: unknown };
  const code = typeof body.error_code === 'string' ? `, ${body.error_code}` : '';
  return new Error(`${what}: HTTP ${String(response.status)}${code}`);
}

/**
 * Makes each test user, or brings an existing one back to the known password and a confirmed
 * email, so every run ends in the same state.
 */
export async function seedTestUsers(
  options: SeedOptions,
): Promise<{ email: string; outcome: SeedOutcome }[]> {
  const { url, secretKey, password, fetchImpl = fetch } = options;
  const admin = `${url}/auth/v1/admin/users`;
  const headers = adminHeaders(secretKey);
  let existing: Map<string, string> | undefined;
  const results: { email: string; outcome: SeedOutcome }[] = [];

  for (const user of TEST_USERS) {
    const created = await fetchImpl(admin, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: user.email,
        password,
        email_confirm: true,
        user_metadata: { display_name: user.displayName, ...(user.consented ? CONSENT : {}) },
      }),
    });
    if (created.ok) {
      results.push({ email: user.email, outcome: 'created' });
      continue;
    }
    if (created.status !== 422) throw await failure(created, `Creating ${user.email}`);

    existing ??= await listUsers(admin, headers, fetchImpl);
    const id = existing.get(user.email);
    if (id === undefined) throw await failure(created, `Creating ${user.email}`);
    const updated = await fetchImpl(`${admin}/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ password, email_confirm: true }),
    });
    if (!updated.ok) throw await failure(updated, `Updating ${user.email}`);
    results.push({ email: user.email, outcome: 'updated' });
  }
  return results;
}

/** Every user's id by email (a test project holds far fewer than 1,000). */
async function listUsers(
  admin: string,
  headers: Record<string, string>,
  fetchImpl: Fetch,
): Promise<Map<string, string>> {
  const response = await fetchImpl(`${admin}?page=1&per_page=1000`, { headers });
  if (!response.ok) throw await failure(response, 'Listing the users');
  const { users } = (await response.json()) as { users: { id: string; email?: string }[] };
  return new Map(users.map((user) => [String(user.email).toLowerCase(), user.id]));
}
