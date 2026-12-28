import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedTestUsers, targetProblem, TEST_USERS } from './test-users.ts';

const PASSWORD = 'test-users-password';
const LOCAL = 'http://127.0.0.1:54321';
const STAGING = 'https://staging-ref.supabase.co';
const PRODUCTION = 'https://prod-ref.supabase.co';

test('14.3 the users are student1 to student19, a rep and a teacher, all at example.com', () => {
  assert.deepEqual(
    TEST_USERS.map((user) => user.email),
    [
      'student1@example.com',
      'student2@example.com',
      'student3@example.com',
      'student4@example.com',
      'student5@example.com',
      'student6@example.com',
      'student7@example.com',
      'student8@example.com',
      'student9@example.com',
      'student10@example.com',
      'student11@example.com',
      'student12@example.com',
      'student13@example.com',
      'student14@example.com',
      'student15@example.com',
      'student16@example.com',
      'student17@example.com',
      'student18@example.com',
      'student19@example.com',
      'rep@example.com',
      'teacher@example.com',
    ],
  );
});

test('SEC-S-020 test users go only to the local stack or staging, never production', () => {
  const known = { stagingUrl: STAGING, productionUrl: PRODUCTION };
  assert.equal(targetProblem({ url: LOCAL, ...known }, PASSWORD), null);
  assert.equal(targetProblem({ url: 'http://localhost:54321' }, PASSWORD), null);
  assert.equal(targetProblem({ url: `${STAGING}/`, ...known }, PASSWORD), null);
  assert.equal(
    targetProblem({ url: PRODUCTION, ...known }, PASSWORD),
    'that is production, which never gets test users (SEC-S-020)',
  );
  // Even when staging is misconfigured with production's address.
  assert.match(
    String(targetProblem({ url: PRODUCTION, stagingUrl: PRODUCTION, productionUrl: PRODUCTION }, PASSWORD)),
    /production/u,
  );
  assert.equal(
    targetProblem({ url: 'https://other-ref.supabase.co', ...known }, PASSWORD),
    'https://other-ref.supabase.co is neither the local stack nor staging (SUPABASE_STAGING_URL)',
  );
  // Without SUPABASE_STAGING_URL, no hosted project qualifies.
  assert.match(
    String(targetProblem({ url: STAGING, productionUrl: PRODUCTION }, PASSWORD)),
    /neither/u,
  );
  // Without SUPABASE_PRODUCTION_URL neither, even at staging's address: that variable could hold
  // production's address by mistake, and nothing would tell the two apart.
  assert.equal(
    targetProblem({ url: STAGING, stagingUrl: STAGING }, PASSWORD),
    'SUPABASE_PRODUCTION_URL is missing, so a hosted project could be production (SEC-S-020)',
  );
  assert.match(
    String(targetProblem({ url: PRODUCTION, stagingUrl: PRODUCTION }, PASSWORD)),
    /SUPABASE_PRODUCTION_URL is missing/u,
  );
  assert.equal(targetProblem({ url: 'not a url' }, PASSWORD), 'not a url is not a URL');
});

test('14.3 the password comes from TEST_USER_PASSWORD and is never short', () => {
  for (const password of [undefined, '', 'short']) {
    assert.equal(
      targetProblem({ url: LOCAL }, password),
      'TEST_USER_PASSWORD must be at least 12 characters',
    );
  }
});

interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

/** GoTrue's admin API: `taken` addresses already have users (ids `id-<email>`). */
function fakeAdmin(taken: readonly string[] = []) {
  const calls: Call[] = [];
  const answer = (method: string, body: unknown): Response => {
    if (method === 'POST') {
      const { email } = body as { email: string };
      return taken.includes(email)
        ? Response.json({ error_code: 'email_exists' }, { status: 422 })
        : Response.json({ id: `id-${email}` });
    }
    if (method === 'GET') {
      return Response.json({ users: taken.map((email) => ({ id: `id-${email}`, email })) });
    }
    return Response.json({});
  };
  const fetchImpl = (url: string, init?: RequestInit): Promise<Response> => {
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, headers: init?.headers as Record<string, string>, body });
    return Promise.resolve(answer(method, body));
  };
  return { calls, fetchImpl };
}

test('14.3 each user is made with a confirmed email and, but for one, the consent a sign-up gives', async () => {
  const admin = fakeAdmin();
  const results = await seedTestUsers({
    url: LOCAL,
    secretKey: 'sb_secret_local',
    password: PASSWORD,
    fetchImpl: admin.fetchImpl,
  });
  assert.deepEqual(
    results,
    TEST_USERS.map((user) => ({ email: user.email, outcome: 'created' })),
  );
  const first = admin.calls.at(0);
  assert.ok(first);
  assert.equal(first.url, `${LOCAL}/auth/v1/admin/users`);
  assert.deepEqual(first.body, {
    email: 'student1@example.com',
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: 'Student 1', age_confirmed: true, terms_version: 'test-users' },
  });
  // student6 signs in as a Google sign-up does, before giving consent on /welcome.
  const sixth = admin.calls.find(({ body }) => (body as { email: string }).email.startsWith('student6'));
  assert.deepEqual(sixth?.body, {
    email: 'student6@example.com',
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: 'Student 6' },
  });
  // A new secret key goes in apikey only; the API gateway refuses it as a bearer.
  assert.deepEqual(first.headers, { apikey: 'sb_secret_local', 'content-type': 'application/json' });
});

test('14.3 a second run brings existing users back to the password, with one listing', async () => {
  const admin = fakeAdmin(['student2@example.com', 'teacher@example.com']);
  const results = await seedTestUsers({
    url: LOCAL,
    secretKey: 'eyJlegacy.service.role',
    password: PASSWORD,
    fetchImpl: admin.fetchImpl,
  });
  assert.deepEqual(
    results.filter((result) => result.outcome === 'updated').map((result) => result.email),
    ['student2@example.com', 'teacher@example.com'],
  );
  assert.equal(admin.calls.filter((call) => call.method === 'GET').length, 1);
  const updates = admin.calls.filter((call) => call.method === 'PUT');
  assert.deepEqual(
    updates.map((call) => [call.url, call.body]),
    [
      [
        `${LOCAL}/auth/v1/admin/users/id-student2@example.com`,
        { password: PASSWORD, email_confirm: true },
      ],
      [
        `${LOCAL}/auth/v1/admin/users/id-teacher@example.com`,
        { password: PASSWORD, email_confirm: true },
      ],
    ],
  );
  // A legacy service_role JWT is also the bearer.
  assert.equal(updates[0]?.headers.authorization, 'Bearer eyJlegacy.service.role');
});

test('14.3 a refusal stops the run and names the address and code, never the password', async () => {
  const fetchImpl = () =>
    Promise.resolve(Response.json({ error_code: 'not_admin' }, { status: 403 }));
  await assert.rejects(
    seedTestUsers({ url: LOCAL, secretKey: 'sb_secret_local', password: PASSWORD, fetchImpl }),
    (error: Error) => {
      assert.equal(error.message, 'Creating student1@example.com: HTTP 403, not_admin');
      return true;
    },
  );
});
