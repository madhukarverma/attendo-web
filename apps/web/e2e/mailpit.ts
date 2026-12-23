import { expect } from '@playwright/test';

// The local stack's mail catcher: `supabase start` runs Mailpit (14.2), which keeps every mail
// Supabase Auth sends. Its API finds the newest one to an address, so a journey opens the link
// in it as a student would.

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

/** The link in an auth email: on the site's own address (`site_url` in supabase/config.jsonc). */
const LINK = /http:\/\/localhost:3000(\/auth\/callback\?token_hash=[^\s)]+)/u;

interface Found {
  messages: { ID: string }[];
}

/**
 * The link back to the app in the newest mail to `address` with this subject, once it arrives
 * (supabase/templates/). It comes back as a path, to open on the tests' own server.
 * @param address the recipient, an example.com address the test made
 */
export async function mailedLink(address: string, subject: string): Promise<string> {
  const query = encodeURIComponent(`to:"${address}" subject:"${subject}"`);
  let link = '';
  await expect
    .poll(
      async () => {
        const search = await fetch(`${MAILPIT}/api/v1/search?query=${query}`);
        const newest = ((await search.json()) as Found).messages.at(0);
        if (!newest) return '';
        const message = await fetch(`${MAILPIT}/api/v1/message/${newest.ID}`);
        const { Text } = (await message.json()) as { Text: string };
        link = LINK.exec(Text)?.[1] ?? '';
        return link;
      },
      { message: `a "${subject}" mail to ${address}`, timeout: 15_000 },
    )
    .not.toBe('');
  return link;
}
