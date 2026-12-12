// PERF-N-003: gzipped first-load JavaScript per route, read from the build's
// .next/diagnostics/route-bundle-stats.json. Budgets: public pages 150 KB (raised from the spec's
// 120 KB by the Owner on 11 Dec 2026, ADR-0026: Next.js and React alone are 137 KB); the app shell
// (/app's first load) 220 KB; each /app or /console page's own JavaScript beyond the shell 60 KB.
// Never raise a budget here without the Owner (0.5): investigate with @next/bundle-analyzer.
// Usage: node scripts/check-bundle-budgets.mjs, after `pnpm --filter @attendo/web build`.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const KB = 1024;
export const BUDGETS = { public: 150 * KB, appShell: 220 * KB, extraRoute: 60 * KB };

/**
 * /app and /console pages, and the /e2e harnesses: they render the app shell for Playwright and
 * are a 404 everywhere else, so they are measured as app pages, never as public ones.
 * @param {string} route
 */
export const isAppRoute = (route) => /^\/(app|console|e2e)(\/|$)/.test(route);

/**
 * Public routes: their whole first load against the public budget. The app shell is /app's first
 * load, against its budget; every other /app and /console route only for its own chunks, the ones
 * /app doesn't load, against the route budget (PERF-N-003: "each extra route chunk").
 * @typedef {{ route: string, firstLoadChunkPaths: string[] }} RouteStats
 * @param {RouteStats[]} stats
 * @param {(chunk: string) => number} sizeOf gzipped bytes of a chunk
 * @returns {{ rows: { route: string, total: number, extra: number | null }[], problems: string[] }}
 */
export function checkBudgets(stats, sizeOf) {
  const shellStats = stats.find((s) => s.route === '/app');
  const shell = new Set(shellStats?.firstLoadChunkPaths ?? []);
  const sum = (/** @type {string[]} */ chunks) => chunks.reduce((n, c) => n + sizeOf(c), 0);
  const kb = (/** @type {number} */ bytes) => `${(bytes / KB).toFixed(1)} KB`;
  const rows = [];
  const problems = [];
  // A build that lists nothing, or not the home page, means the stats file changed shape.
  if (!stats.some((s) => s.route === '/')) {
    problems.push('No stats for /, so the build output was not read correctly.');
  }
  if (stats.some((s) => isAppRoute(s.route)) && shellStats === undefined) {
    problems.push('No stats for /app, so the app shell is unknown.');
  }
  for (const { route, firstLoadChunkPaths: chunks } of stats) {
    const total = sum(chunks);
    if (!isAppRoute(route)) {
      rows.push({ route, total, extra: null });
      if (total > BUDGETS.public) {
        problems.push(`${route}: ${kb(total)} first load, public budget ${kb(BUDGETS.public)}`);
      }
      continue;
    }
    const extra = sum(chunks.filter((c) => !shell.has(c)));
    rows.push({ route, total, extra });
    if (route === '/app' && total > BUDGETS.appShell) {
      problems.push(`/app: ${kb(total)} app shell, budget ${kb(BUDGETS.appShell)}`);
    }
    if (extra > BUDGETS.extraRoute) {
      problems.push(
        `${route}: ${kb(extra)} beyond the shell, route budget ${kb(BUDGETS.extraRoute)}`,
      );
    }
  }
  return { rows, problems };
}

if (import.meta.main) {
  const web = path.resolve(import.meta.dirname, '../apps/web');
  const file = path.join(web, '.next/diagnostics/route-bundle-stats.json');
  if (!existsSync(file)) {
    process.stderr.write(
      `${file} is missing. Build apps/web first; if Next.js no longer writes it, update this script.\n`,
    );
    process.exit(2);
  }
  /** @type {Map<string, number>} */
  const sizes = new Map();
  const sizeOf = (/** @type {string} */ chunk) => {
    let size = sizes.get(chunk);
    if (size === undefined) {
      size = gzipSync(readFileSync(path.join(web, chunk))).length;
      sizes.set(chunk, size);
    }
    return size;
  };
  const stats = /** @type {RouteStats[]} */ (JSON.parse(readFileSync(file, 'utf8')));
  const { rows, problems } = checkBudgets(stats, sizeOf);
  const table = rows.map(
    ({ route, total, extra }) =>
      `  ${route.padEnd(34)} ${(total / KB).toFixed(1).padStart(6)} KB${extra === null ? '' : `  (+${(extra / KB).toFixed(1)} KB beyond the shell)`}`,
  );
  process.stdout.write(`First-load JavaScript, gzipped (PERF-N-003):\n${table.join('\n')}\n`);
  if (problems.length > 0) {
    process.stderr.write(
      `Over budget (PERF-N-003):\n${problems.map((p) => `  ${p}`).join('\n')}\n`,
    );
    process.exit(1);
  }
}
