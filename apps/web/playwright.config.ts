import { playwrightReporter } from '@attendo/config/reporters';
import { defineConfig, devices } from '@playwright/test';
import { E2E_CRON_SECRET } from './e2e/cron-secret';

// Runs against a production build (spec 14.1): `pnpm build` first, then Playwright starts
// `next start`. CI installs Chromium with `playwright install`. Where the browser download is
// blocked, PLAYWRIGHT_CHROMIUM_EXECUTABLE points at a Chromium that is already installed.
const port = 3100;
const baseURL = `http://127.0.0.1:${String(port)}`;
const ci = Boolean(process.env.CI);
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: 0,
  workers: 2,
  reporter: playwrightReporter,
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: executablePath ? { executablePath } : {},
      },
    },
  ],
  webServer: {
    command: `pnpm start --port ${String(port)}`,
    url: baseURL,
    reuseExistingServer: !ci,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
    // Added to the environment, so api.spec.ts can call an internal job with a known secret and
    // force a server error (/api/e2e/error, SEC-S-025).
    env: { CRON_SECRET: E2E_CRON_SECRET, ATTENDO_E2E: 'on' },
  },
});
