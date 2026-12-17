// Spec 14.3: makes the test users (seed/test-users.ts) in the local stack or staging.
//   pnpm seed:test-users
// Reads SUPABASE_URL (default: the local stack), SUPABASE_SERVICE_ROLE_KEY (Auth's admin API
// needs it; `supabase status` prints the local stack's as SECRET_KEY), TEST_USER_PASSWORD, and
// SUPABASE_STAGING_URL and SUPABASE_PRODUCTION_URL (the GitHub variables) to tell staging from
// production. Prints each address and what happened to it, never the password or a key.
import { seedTestUsers, targetProblem } from './seed/test-users.ts';

const LOCAL_API = 'http://127.0.0.1:54321';

async function main(): Promise<number> {
  const url = process.env.SUPABASE_URL ?? LOCAL_API;
  const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const password = process.env.TEST_USER_PASSWORD;
  const problem = targetProblem(
    {
      url,
      stagingUrl: process.env.SUPABASE_STAGING_URL,
      productionUrl: process.env.SUPABASE_PRODUCTION_URL,
    },
    password,
  );
  if (problem !== null) {
    process.stderr.write(`No test users made: ${problem}.\n`);
    return 1;
  }
  if (!secretKey) {
    process.stderr.write('No test users made: SUPABASE_SERVICE_ROLE_KEY is missing.\n');
    return 1;
  }
  const results = await seedTestUsers({ url, secretKey, password: String(password) });
  for (const { email, outcome } of results) process.stdout.write(`${email}: ${outcome}\n`);
  return 0;
}

process.exitCode = await main();
