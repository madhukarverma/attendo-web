import type { Page } from '@playwright/test';

// A stand-in for Cloudflare's Turnstile script, served in place of the real one so the browser
// never reaches Cloudflare (blocked in some sandboxes, and a real challenge can't be scripted).
// The browser still loads it from challenges.cloudflare.com, so the content security policy is
// tested as it is in production. Its widget hands out a token at once. The server checks it with
// Cloudflare under the always-pass test secret key (playwright.config.ts), so Cloudflare's dummy
// token, the default, lets sign-up go through.

/** Cloudflare's documented dummy token, which its test secret key passes. */
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
/**
 * An empty token, as a bot that skipped the check would send: the server refuses it (AUTH-108)
 * before asking Cloudflare. Cloudflare can't stand in for a refusal here, since in CI its test
 * secret key passed a made-up token too.
 */
export const REFUSED_TOKEN = '';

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
