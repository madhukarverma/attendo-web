// PERF-N-002 (spec 14.1, 14.3): Lighthouse on Home and Classes as a seeded student with a week of
// marks. Lighthouse opens its page in the browser's default context, so this starts Chrome on a
// debugging port with the session that apps/web/e2e/speed.spec.ts saved: Playwright adds its
// cookies over the DevTools protocol and lets go (a page Playwright stays attached to never paints
// for Lighthouse). Then it runs the command it is given, `lhci collect --additive`, for the page,
// with LHCI_SIGNED_IN_PORT set, so that lighthouserc.cjs has it opened once in that Chrome.
//
// It does so RUNS times a page, each in a new Chrome from Lighthouse's own launcher, as Lighthouse
// CI does for the public pages. In a Chrome that has loaded /app before, the page's process is used
// again, and Lighthouse's debugger walks everything left on its heap just as the next load starts:
// a tenth of a second of work that isn't the page's, and 10 points off its score.
//
// The phone that Lighthouse plays is four times slower than the machine it runs on, unless it's told
// otherwise, and GitHub's machines differ by up to a factor of two: the same Classes held "the phone"
// up for some 100 ms on most of them, and for 325 ms on a slow one. So on a slower machine the phone
// is fewer times slower. How fast the machine is, the reports of the public pages say, which the
// nightly measures first.
//
// Every run must end on the page it asked for, with a Performance score: a lost session would land
// on /sign-in, and Lighthouse would measure that page instead.
// Usage (nightly.yml): node scripts/lighthouse-signed-in.mjs <storage state> <command...>

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const REPORTS = '.lighthouseci';
const PAGES = ['http://localhost:3100/app', 'http://localhost:3100/app/classes'];
const RUNS = 5;
/** The benchmark index of the machines that the limits were set on. */
const MACHINE = 3400;
/** What Lighthouse takes itself, and the most here: on faster machines Classes opened no sooner. */
const SLOWDOWN = 4;
/** The least, for a machine slower than any seen so far: better too strict there than too easy. */
const LEAST = 2;
/** On GitHub's slow machines a page's work takes longer than the index alone would say (#116). */
const STEEPER = 1.5;
/** How much faster the machine may turn out in the runs. On 17 of GitHub's it was 1.14 at most. */
const BUSY = 1.3;

/**
 * @typedef {{ name: string, value: string, domain: string, path: string, expires: number,
 *   httpOnly: boolean, secure: boolean, sameSite: 'Strict' | 'Lax' | 'None' }} Cookie
 * @typedef {{ requestedUrl?: string, finalDisplayedUrl?: string,
 *   categories?: { performance?: { score: number | null } },
 *   environment?: { benchmarkIndex?: number } }} Report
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
 * One line per run that says nothing about its page: it ended on another one, or it has no
 * Performance score, which LHCI's median would leave out. And one line when none of them does: the
 * machine is much faster in them than when its speed was taken, so the phone was a faster one.
 * @param {Report[]} reports
 * @param {number} slower how many times slower than the machine the phone was
 * @returns {string[]}
 */
export function badRuns(reports, slower) {
  const problems = reports.flatMap(
    ({ requestedUrl = '?', finalDisplayedUrl = '?', categories }) => {
      if (finalDisplayedUrl !== requestedUrl)
        return [`${requestedUrl} ended on ${finalDisplayedUrl}`];
      const score = categories?.performance?.score;
      return typeof score === 'number' ? [] : [`${requestedUrl} has no Performance score`];
    },
  );
  if (slowdown(reports) > BUSY * slower)
    problems.push('The machine was busy while its speed was taken: run this again.');
  return problems;
}

/**
 * How many times slower than this machine the phone is, so that it is the same phone on a slower one.
 * The middle one of the runs there are says how fast the machine is.
 * @param {Report[]} reports
 * @returns {number}
 */
export function slowdown(reports) {
  const speeds = reports
    .flatMap(({ environment }) => environment?.benchmarkIndex ?? [])
    .sort((a, b) => a - b);
  const middle = speeds[Math.floor(speeds.length / 2)] ?? MACHINE;
  const slower = Math.round(10 * SLOWDOWN * (middle / MACHINE) ** STEEPER) / 10;
  return Math.min(SLOWDOWN, Math.max(LEAST, slower));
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
 * @param {Iterable<string>} names
 * @returns {Report[]}
 */
function readReports(names) {
  return Array.from(names, (name) => /** @type {Report} */ (readJson(join(REPORTS, name))));
}

/**
 * Runs the command RUNS times for each page, each against a new Chrome that holds the session, and
 * returns its exit code, or 1 when a run is missing or bad.
 * @param {Cookie[]} cookies
 * @param {string[]} command
 * @returns {Promise<number>}
 */
async function measure(cookies, command) {
  const require = createRequire(import.meta.url);
  const { chromium } = await import('@playwright/test');
  // Lighthouse CI's own launcher and flags (headless, no sandbox), from the one settings file.
  /** @type {{ launch: (options: { chromePath: string, chromeFlags: string[] }) =>
   *   Promise<{ port: number, kill: () => void }> }} */
  const { launch } = createRequire(require.resolve('@lhci/cli/package.json'))('chrome-launcher');
  const { ci } = require('../lighthouserc.cjs');
  const [program = '', ...args] = command;
  const before = reportFiles();
  const slower = slowdown(readReports(before));
  process.stdout.write(`The phone is ${String(slower)} times slower than this machine.\n`);
  const opened = PAGES.flatMap((page) => Array.from({ length: RUNS }, () => page));
  for (const url of opened) {
    const chrome = await launch({
      // The Chromium the Playwright config uses: its own, or PLAYWRIGHT_CHROMIUM_EXECUTABLE.
      chromePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? chromium.executablePath(),
      chromeFlags: ci.collect.settings.chromeFlags.split(' '),
    });
    try {
      const browser = await chromium.connectOverCDP(`http://127.0.0.1:${String(chrome.port)}`);
      await browser.contexts()[0]?.addCookies(cookies);
      await browser.close();
      const { status } = spawnSync(program, [...args, `--url=${url}`], {
        stdio: 'inherit',
        env: {
          ...process.env,
          LHCI_SIGNED_IN_PORT: String(chrome.port),
          LHCI_CPU_SLOWDOWN: String(slower),
        },
      });
      if (status !== 0) return status ?? 1;
    } finally {
      chrome.kill();
    }
  }
  const reports = readReports([...reportFiles()].filter((name) => !before.has(name)));
  const problems =
    reports.length === opened.length ? badRuns(reports, slower) : ['A Lighthouse run is missing.'];
  for (const line of problems) process.stdout.write(`${line}\n`);
  return problems.length === 0 ? 0 : 1;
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
