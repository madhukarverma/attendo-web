import { setTimeout as wait } from 'node:timers/promises';

// The local stack's mail catcher: `supabase start` runs Mailpit (14.2), which keeps every mail
// Supabase Auth sends. Its API finds the newest one to an address, so a journey opens the link
// in it as a student would. The integration tests read it too, so nothing here is Playwright's.

/** The subjects of the auth emails (supabase/config.jsonc). */
export const CONFIRM_MAIL = 'Confirm your email for Attendo';
export const RESET_MAIL = 'Reset your Attendo password';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

/** The link in an auth email: on the site's own address (`site_url` in supabase/config.jsonc). */
const LINK = /http:\/\/localhost:3000(\/auth\/callback\?token_hash=[^\s)]+)/u;

/** How long a mail may take. */
const ARRIVES_WITHIN_MS = 15_000;

/** The IDs of the mails to `address` with this subject, newest first. */
export async function mailsTo(address: string, subject: string): Promise<string[]> {
  const query = encodeURIComponent(`to:"${address}" subject:"${subject}"`);
  const search = await fetch(`${MAILPIT}/api/v1/search?query=${query}`);
  const { messages } = (await search.json()) as { messages: { ID: string }[] };
  return messages.map(({ ID }) => ID);
}

/**
 * The link back to the app in the newest mail to `address` with this subject, once it arrives
 * (supabase/templates/). It comes back as a path, to open on the tests' own server.
 * @param address the recipient, an example.com address the test made
 */
export async function mailedLink(address: string, subject: string): Promise<string> {
  const deadline = Date.now() + ARRIVES_WITHIN_MS;
  while (Date.now() < deadline) {
    const [newest] = await mailsTo(address, subject);
    if (newest !== undefined) {
      const message = await fetch(`${MAILPIT}/api/v1/message/${newest}`);
      const { Text } = (await message.json()) as { Text: string };
      const link = LINK.exec(Text)?.[1];
      if (link !== undefined) return link;
    }
    await wait(100);
  }
  throw new Error(`No mail "${subject}" with a link came to ${address}.`);
}
