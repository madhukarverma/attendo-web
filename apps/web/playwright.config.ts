import { playwrightReporter } from '@attendo/config/reporters';
import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import { E2E_CRON_SECRET } from './e2e/cron-secret';

// Runs against a production build (spec 14.1): `pnpm build` first, then Playwright starts
// `next start`. Four projects: Chromium, WebKit and the mobile viewports Pixel 7 (Chromium) and
// iPhone 14 (WebKit). PRs run the smoke set on Chromium (`test:smoke`); the nightly workflow runs
// every test on all four (`test:e2e`), and the speed checks alone (`test:speed`). CI installs the
// browsers with `playwright install`. Where the download is blocked,
// PLAYWRIGHT_CHROMIUM_EXECUTABLE points at a Chromium already installed (it serves the two Chromium
// projects; WebKit then can't run). After a release, the Release workflow runs the checks tagged
// @production against production itself (15.7 step 7): E2E_BASE_URL names the deployed site, and no
// server starts.
const port = 3100;
const deployed = process.env.E2E_BASE_URL;
// localhost, not 127.0.0.1: `next start` builds request URLs on localhost, so a redirect from a
// route handler (the auth callback) must land on the host whose cookies the browser holds.
const baseURL = deployed ?? `http://localhost:${String(port)}`;
const ci = Boolean(process.env.CI);
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
// The whole Chromium, as students have it. Left to itself, Playwright starts a cut-down one without
// a window, which has no Background Sync (4.4.7).
const chromiumLaunch = executablePath
  ? { launchOptions: { executablePath } }
  : { channel: 'chromium' };

// The server the tests start, unless E2E_BASE_URL names a deployed site.
const server: PlaywrightTestConfig['webServer'] = {
  command: `pnpm start --port ${String(port)}`,
  url: baseURL,
  reuseExistingServer: !ci,
  timeout: 60_000,
  stdout: 'ignore',
  stderr: 'pipe',
  // Added to the environment, so api.spec.ts can call an internal job with a known secret and
  // force a server error (/api/e2e/error, SEC-S-025). The server needs the Upstash and Turnstile
  // values to start (SEC-S-002). Upstash gets placeholders where none are set (CI): they point
  // at a reserved .invalid host, so the rate limits fail open. Turnstile always gets
  // Cloudflare's documented test secret key, which passes only the dummy token that the tests'
  // stand-in widget hands out (e2e/turnstile.ts). None of these are secrets. The Supabase
  // address and publishable key are the build's (the local stack's in CI, 14.1).
  env: {
    CRON_SECRET: E2E_CRON_SECRET,
    ATTENDO_E2E: 'on',
    UPSTASH_REDIS_REST_URL:
      process.env.UPSTASH_REDIS_REST_URL ?? 'https://e2e-placeholder.upstash.invalid',
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN ?? 'e2e-placeholder-token',
    TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
  },
};

export default defineConfig({
  testDir: './e2e',
  // This one takes the landing page's pictures and is no test: only its own command runs it.
  testIgnore:
    process.env.npm_lifecycle_event === 'landing:pictures' ? [] : '**/landing-pictures.spec.ts',
  fullyParallel: true,
  forbidOnly: ci,
  retries: 0,
  workers: 2,
  reporter: playwrightReporter,
  // The service worker (4.8) is only for the tests of the offline app and of later visits, which
  // allow it: what a worker answers, `page.route` never sees.
  use: { baseURL, trace: 'retain-on-failure', serviceWorkers: 'block' },
  projects: [
    // Signs a seeded student in once (e2e/signed-in.setup.ts), before the projects that use it.
    {
      name: 'setup',
      testMatch: /\.setup\.ts$/u,
      use: { ...devices['Desktop Chrome'], ...chromiumLaunch },
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...chromiumLaunch },
      dependencies: ['setup'],
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, dependencies: ['setup'] },
    {
      name: 'pixel-7',
      use: { ...devices['Pixel 7'], ...chromiumLaunch },
      dependencies: ['setup'],
    },
    { name: 'iphone-14', use: { ...devices['iPhone 14'] }, dependencies: ['setup'] },
  ],
  webServer: deployed === undefined ? server : undefined,
});
