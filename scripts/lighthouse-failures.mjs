// PERF-N-002 (spec 14.1): what each Lighthouse run measured, and the audits that cost a page its
// points. LHCI's assertions name only the categories, and the preview workflow can't keep the
// reports, because each one records the request headers, the Vercel bypass secret included. So this
// prints each run's speed, then each failing audit's ID, title and explanation, and a few fields of
// its first items, and never the report's settings or the request headers.
// Usage (preview.yml when Lighthouse fails, nightly.yml after every run):
//   node scripts/lighthouse-failures.mjs [.lighthouseci]

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const ITEM_FIELDS = ['source', 'description', 'url', 'issueType', 'href', 'text', 'value', 'label'];
const MAX_ITEMS = 5;
const MAX_LINE = 400;

/**
 * @typedef {{ id: string, title: string, score: number | null, explanation?: string,
 *   numericValue?: number, details?: { items?: Record<string, unknown>[] } }} Audit
 * @typedef {{ score: number | null, auditRefs: { id: string, weight: number }[] }} Category
 * @typedef {{ finalDisplayedUrl: string, categories: Record<string, Category>,
 *   audits: Record<string, Audit>, environment: { benchmarkIndex: number },
 *   runtimeError?: { code: string, message: string } }} Report
 */

/**
 * What one run measured, when it has a score: how long the page was blocked, its longest task (on
 * the slowed-down phone Lighthouse plays), and the machine's speed as Lighthouse reads it, its
 * benchmark index. A task that is long in one run alone, or a low index, points at the runner.
 * @param {Report} report
 * @returns {string[]}
 */
export function measured(report) {
  const score = report.categories['performance']?.score;
  if (typeof score !== 'number') return [];
  const page = new URL(report.finalDisplayedUrl).pathname;
  const blocked = Math.round(report.audits['total-blocking-time']?.numericValue ?? 0);
  const [longest] = (report.audits['long-tasks']?.details?.items ?? []).toSorted(
    (a, b) => Number(b['duration']) - Number(a['duration']),
  );
  const task = longest
    ? ` (longest task ${String(Math.round(Number(longest['duration'])))} ms, ${String(longest['url'])})`
    : '';
  const index = Math.round(report.environment.benchmarkIndex);
  return [
    `${page} performance ${String(score)}: blocked ${String(blocked)} ms${task}, benchmark index ${String(index)}`.slice(
      0,
      MAX_LINE,
    ),
  ];
}

/**
 * The fields of one item that say what went wrong: a console message, an issue's URLs, a link.
 * @param {Record<string, unknown>} item
 * @returns {string}
 */
export function describeItem(item) {
  /** @type {Record<string, unknown>} */
  const kept = {};
  for (const field of ITEM_FIELDS) if (item[field] !== undefined) kept[field] = item[field];
  const node = /** @type {{ snippet?: unknown } | undefined} */ (item['node']);
  if (node?.snippet !== undefined) kept['node'] = node.snippet;
  const sub = /** @type {{ items?: { url?: unknown }[] } | undefined} */ (item['subItems']);
  if (sub?.items) kept['urls'] = sub.items.map((entry) => entry.url).filter(Boolean);
  return JSON.stringify(kept).slice(0, MAX_LINE);
}

/**
 * One line per category under 1, then one per weighted audit that failed, with its first items.
 * @param {Report} report
 * @returns {string[]}
 */
export function failingAudits(report) {
  const page = new URL(report.finalDisplayedUrl).pathname;
  /** @type {string[]} */
  const lines = [];
  // A page Lighthouse couldn't load has no scores, only the reason.
  const failure = report.runtimeError;
  if (failure) return [`${page} ${failure.code}: ${failure.message}`.slice(0, MAX_LINE)];
  for (const name of CATEGORIES) {
    const category = report.categories[name];
    if (!category || category.score === 1) continue;
    if (category.score === null) {
      lines.push(`${page} ${name} has no score`);
      continue;
    }
    lines.push(`${page} ${name} ${String(category.score)}`);
    for (const ref of category.auditRefs) {
      const audit = report.audits[ref.id];
      if (!audit || ref.weight === 0 || audit.score === null || audit.score >= 1) continue;
      const why = audit.explanation ? `: ${audit.explanation}` : '';
      lines.push(`  ${audit.id} (${audit.title})${why}`.slice(0, MAX_LINE));
      for (const item of (audit.details?.items ?? []).slice(0, MAX_ITEMS))
        lines.push(`    ${describeItem(item)}`);
    }
  }
  return lines;
}

/**
 * What every run in the folder measured, then each failure, printed once however many runs repeat
 * it.
 * @param {string} folder
 * @returns {string[]}
 */
export function summarise(folder) {
  const reports = readdirSync(folder)
    .filter((name) => name.startsWith('lhr-') && name.endsWith('.json'))
    .sort();
  /** @type {string[]} */
  const runs = [];
  /** @type {Set<string>} */
  const failures = new Set();
  for (const name of reports) {
    /** @type {Report} */
    let report;
    try {
      report = JSON.parse(readFileSync(join(folder, name), 'utf8'));
    } catch {
      // The parser's message quotes the file's text, so only the name is printed.
      failures.add(`${name} is not a readable report`);
      continue;
    }
    runs.push(...measured(report));
    const failed = failingAudits(report);
    if (failed.length > 0) failures.add(failed.join('\n'));
  }
  return [...runs, ...failures];
}

if (import.meta.main) {
  const folder = process.argv[2] ?? '.lighthouseci';
  // An earlier step can fail before Lighthouse runs, leaving no reports.
  const lines = existsSync(folder) ? summarise(folder) : [];
  process.stdout.write(`${lines.join('\n') || `No Lighthouse reports in ${folder}.`}\n`);
}
