import { setTimeout as wait } from 'node:timers/promises';
import { CONFIRM_MAIL, mailsTo } from '../e2e/mailpit';
import { isLocalHost } from '../src/lib/supabase/cookies';

// Runs once before the tests: they make accounts, so only the local stack will do, and it must send
// the app's own mails. A stack that has just started sends Supabase's own instead: Auth asks for
// the templates before the gateway that serves them is up, and asks again 10 seconds later.

const READY_WITHIN_MS = 30_000;

export default async function stackIsReady(): Promise<void> {
  const { NEXT_PUBLIC_SUPABASE_URL: url = '', NEXT_PUBLIC_SUPABASE_ANON_KEY: key = '' } =
    process.env;
  if (!URL.canParse(url) || !isLocalHost(new URL(url).host)) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL must be the local stack: these tests make accounts.');
  }
  const deadline = Date.now() + READY_WITHIN_MS;
  while (Date.now() < deadline) {
    const email = `integration-${crypto.randomUUID()}@example.com`;
    const answer = await fetch(`${url}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: crypto.randomUUID() }),
    });
    if (!answer.ok) throw new Error(`The local stack refused a sign-up: ${await answer.text()}`);
    // Auth hands the mail over before it answers.
    if ((await mailsTo(email, CONFIRM_MAIL)).length > 0) return;
    await wait(500);
  }
  throw new Error(`The local stack sends no "${CONFIRM_MAIL}": see supabase/templates.`);
}
