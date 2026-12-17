// PERF-N-002 (spec 14.1, 14.3): Lighthouse on /app as a seeded student. Lighthouse opens its page
// in the browser's default context, so this starts Chrome on a debugging port with the session
// that apps/web/e2e/signed-in.setup.ts saved: Playwright adds its cookies over the DevTools
// protocol and lets go (a page Playwright stays attached to never paints for Lighthouse). Then it
// runs the command it is given, `lhci collect`, with LHCI_SIGNED_IN_PORT set, so lighthouserc.cjs
// measures /app in that Chrome. Lighthouse empties the cache and the service workers before each
// run and keeps cookies. Every run must end on the page it asked for: a lost session would land on
// /sign-in, and Lighthouse would measure that page instead.
// Usage (nightly.yml): node scripts/lighthouse-signed-in.mjs <storage state> <command...>

import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPORTS = '.lighthouseci';
const PORT_WAIT_MS = 15_000;

/**
 * @typedef {{ name: string, value: string, domain: string, path: string, expires: number,
 *   httpOnly: boolean, secure: boolean, sameSite: 'Strict' | 'Lax' | 'None' }} Cookie
 * @typedef {{ requestedUrl?: string, finalDisplayedUrl?: string }} Report
 */

/**
 * The cookies of a Playwright storage state, which hold the student's session.
 * @param {{ cookies?: Cookie[] }} state
 * @returns {Cookie[]}
 */
export function sessionCookies(state) {
  const cookies = state.cookies ?? [];
  if (cookies.length === 0) throw new Error('The storage state has no cookies: sign in first.');
  return cookies;
}

/**
 * The port Chrome chose, from the first line of the DevToolsActivePort file it writes.
 * @param {string} text
 * @returns {number | null}
 */
export function devtoolsPort(text) {
  const port = Number(text.split('\n')[0]);
  return Number.isInteger(port) && port > 0 ? port : null;
}

/**
 * One line per run that ended somewhere other than the page it asked for.
 * @param {Report[]} reports
 * @returns {string[]}
 */
export function strayRuns(reports) {
  return reports
    .filter((report) => report.finalDisplayedUrl !== report.requestedUrl)
    .map((report) => `${report.requestedUrl ?? '?'} ended on ${report.finalDisplayedUrl ?? '?'}`);
}

/** @returns {Set<string>} */
function reportFiles() {
  if (!existsSync(REPORTS)) return new Set();
  return new Set(readdirSync(REPORTS).filter((name) => /^lhr-.*\.json$/u.test(name)));
}

/**
 * A JSON file's contents. The parser's message quotes the text it read, which for the storage
 * state is the session's cookies, so a bad file is named and nothing more.
 * @param {string} path
 * @returns {unknown}
 */
export function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${path} is missing or not JSON.`);
  }
}

/**
 * @param {string} profile
 * @returns {Promise<number>}
 */
async function waitForPort(profile) {
  const file = join(profile, 'DevToolsActivePort');
  for (let waited = 0; waited < PORT_WAIT_MS; waited += 100) {
    const port = existsSync(file) ? devtoolsPort(readFileSync(file, 'utf8')) : null;
    if (port !== null) return port;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Chrome opened no debugging port.');
}

/**
 * Runs the command against a Chrome that holds the session, and returns its exit code, or 1 when
 * a run ended away from its page.
 * @param {Cookie[]} cookies
 * @param {string[]} command
 * @returns {Promise<number>}
 */
async function measure(cookies, command) {
  const { chromium } = await import('@playwright/test');
  // The flags Lighthouse CI gives its own Chrome (headless, no sandbox), from the one settings
  // file.
  const { ci } = createRequire(import.meta.url)('../lighthouserc.cjs');
  const profile = mkdtempSync(join(tmpdir(), 'lighthouse-signed-in-'));
  const chrome = spawn(
    // The Chromium the Playwright config uses: its own, or PLAYWRIGHT_CHROMIUM_EXECUTABLE.
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? chromium.executablePath(),
    [
      ...ci.collect.settings.chromeFlags.split(' '),
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    const port = await waitForPort(profile);
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${String(port)}`);
    await browser.contexts()[0]?.addCookies(cookies);
    await browser.close();

    const before = reportFiles();
    const [program = '', ...args] = command;
    const run = spawnSync(program, args, {
      stdio: 'inherit',
      env: { ...process.env, LHCI_SIGNED_IN_PORT: String(port) },
    });
    if (run.status !== 0) return run.status ?? 1;
    const added = [...reportFiles()].filter((name) => !before.has(name));
    /** @type {Report[]} */
    const reports = added.map((name) => /** @type {Report} */ (readJson(join(REPORTS, name))));
    const problems = reports.length === 0 ? ['No Lighthouse run finished.'] : strayRuns(reports);
    for (const line of problems) process.stdout.write(`${line}\n`);
    return problems.length === 0 ? 0 : 1;
  } finally {
    // Chrome writes to its profile while it shuts down, so the profile goes once Chrome has gone.
    if (chrome.exitCode === null && chrome.signalCode === null) {
      const exited = once(chrome, 'exit');
      chrome.kill();
      await exited;
    }
    rmSync(profile, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [statePath, ...command] = process.argv.slice(2);
  if (statePath === undefined || command.length === 0) {
    process.stderr.write(
      'Usage: node scripts/lighthouse-signed-in.mjs <storage state> <command...>\n',
    );
    process.exit(2);
  }
  const cookies = sessionCookies(/** @type {{ cookies?: Cookie[] }} */ (readJson(statePath)));
  process.exit(await measure(cookies, command));
}
