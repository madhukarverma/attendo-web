// Runs the story checks in Playwright's container image (14.1 Visual), where the screenshot
// baselines in e2e/__screenshots__/ come from: the same Chromium and fonts on every machine,
// so a difference is the component's, not the computer's. Needs Docker and a built Storybook.
// CI runs it; after a deliberate change, update and review the baselines with
// `pnpm --filter @attendo/ui test:visual --update-snapshots`. Other arguments go to Playwright.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** The image of the pinned @playwright/test, by digest (ADR-0021): upgrade the two together. */
const IMAGE =
  'mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe';

// The whole repository, since the package's node_modules link into the root's.
const root = fileURLToPath(new URL('../../../', import.meta.url));

const run = spawnSync(
  'docker',
  [
    'run',
    '--rm',
    // Chromium needs more shared memory than Docker's default (Playwright's Docker guide).
    '--ipc=host',
    ...(process.env.CI ? ['--env', 'CI'] : []),
    '--volume',
    `${root}:/work`,
    '--workdir',
    '/work/packages/ui',
    IMAGE,
    'node_modules/.bin/playwright',
    'test',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
);
process.exitCode = run.status ?? 1;
