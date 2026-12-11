// A test-only CRON_SECRET for `next start` under Playwright (playwright.config.ts): not a secret,
// it only exists in the test server's environment.
export const E2E_CRON_SECRET = `e2e-cron-${'x'.repeat(40)}`;
