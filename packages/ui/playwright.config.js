// The story checks (Stage 1 TG9, spec 9.6, 14.1): Playwright opens every story of the built
// Storybook in Light and Dark, runs axe and measures the 9.6 sizes. Plain JavaScript, like
// vitest.config.js. Build first (`pnpm build-storybook`), then `pnpm test:stories`. Where the
// browser download is blocked, PLAYWRIGHT_CHROMIUM_EXECUTABLE points at a Chromium installed.
import { playwrightReporter } from '@attendo/config/reporters';
import { defineConfig, devices } from '@playwright/test';

const port = 6106;
const baseURL = `http://127.0.0.1:${String(port)}`;
const ci = Boolean(process.env.CI);
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: 0,
  workers: 4,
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
    command: 'node e2e/serve-storybook.mjs',
    url: `${baseURL}/index.json`,
    reuseExistingServer: !ci,
    timeout: 30_000,
    env: { PORT: String(port) },
  },
});
