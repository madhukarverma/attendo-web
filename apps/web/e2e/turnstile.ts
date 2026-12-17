import type { Page } from '@playwright/test';

// A stand-in for Cloudflare's Turnstile script, served in place of the real one so the browser
// never reaches Cloudflare (blocked in some sandboxes, and a real challenge can't be scripted).
// The browser still loads it from challenges.cloudflare.com, so the content security policy is
// tested as it is in production. Its widget hands out a token at once. The server checks it with
// Cloudflare under the test secret key (playwright.config.ts), which accepts only the documented
// dummy token: the default, so sign-up goes through. Any other token is refused (AUTH-108).

/** Cloudflare's documented dummy token, the only one its test secret key accepts. */
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
/** A token the test secret key refuses, for the server's AUTH-108. */
export const REFUSED_TOKEN = 'XXXX.REFUSED.TOKEN.XXXX';

function standIn(token: string): string {
  return `
window.turnstile = {
  render(container, options) {
    const box = document.createElement('p');
    box.textContent = 'Security check stand-in';
    container.append(box);
    setTimeout(() => options.callback(${JSON.stringify(token)}), 0);
    return 'stand-in';
  },
  reset() {},
  remove() {},
};
`;
}

export async function standInTurnstile(page: Page, token = DUMMY_TOKEN): Promise<void> {
  const body = standIn(token);
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body }),
  );
}
