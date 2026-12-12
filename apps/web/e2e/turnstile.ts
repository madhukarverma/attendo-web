import type { Page } from '@playwright/test';

// A stand-in for Cloudflare's Turnstile script, served in place of the real one so the tests
// never reach Cloudflare (blocked in some sandboxes, and a real challenge can't be scripted).
// The browser still loads it from challenges.cloudflare.com, so the content security policy is
// tested as it is in production. Its widget hands out Cloudflare's documented dummy token,
// which the server's check refuses unless the test secret is set: a sign-up then gets AUTH-108.

const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

const STAND_IN = `
window.turnstile = {
  render(container, options) {
    const box = document.createElement('p');
    box.textContent = 'Security check stand-in';
    container.append(box);
    setTimeout(() => options.callback(${JSON.stringify(DUMMY_TOKEN)}), 0);
    return 'stand-in';
  },
  reset() {},
  remove() {},
};
`;

export async function standInTurnstile(page: Page): Promise<void> {
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: STAND_IN }),
  );
}
