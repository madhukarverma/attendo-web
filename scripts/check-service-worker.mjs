// 4.8, PERF-N-008: a deployment serves its service worker, and every file on the worker's list. With
// one of them missing no browser installs it, so nothing opens offline, and nothing says so. Only a
// deployment shows it: Vercel takes the build apart in a way of its own (ADR-0036).
// Usage: node scripts/check-service-worker.mjs <base URL>, for example the Vercel preview (with
// VERCEL_AUTOMATION_BYPASS_SECRET, as in check-headers.mjs) or http://127.0.0.1:3100.
import { fetcherFor } from './check-headers.mjs';

/** What the list has at least one of (serwist.config.ts); a build laid out otherwise loses some. */
const KINDS = {
  'a script': /^\/_next\/static\/.+\.js$/,
  'a style sheet': /^\/_next\/static\/.+\.css$/,
  'a font': /^\/_next\/static\/.+\.woff2$/,
  'an icon': /^\/icons\//,
  'the offline page': /^\/offline$/,
};

/** @param {string} worker the text of /sw.js @returns {string[]} the addresses on its list */
export function listOf(worker) {
  return [...worker.matchAll(/\burl:"([^"]+)"/g)].map((entry) => String(entry[1]));
}

/**
 * @param {(path: string) => Promise<Response>} fetchPath
 * @returns {Promise<{ files: number, problems: string[] }>}
 */
export async function checkServiceWorker(fetchPath) {
  const script = await fetchPath('/sw.js');
  const type = script.headers.get('content-type') ?? 'no type';
  if (script.status !== 200 || !type.includes('javascript')) {
    return { files: 0, problems: [`/sw.js answered ${String(script.status)}, ${type}`] };
  }
  const list = listOf(await script.text());
  const problems = Object.entries(KINDS)
    .filter(([, kind]) => !list.some((url) => kind.test(url)))
    .map(([name]) => `the list has not even ${name}`);
  const answers = await Promise.all(
    list.map(async (url) => ({ url, status: (await fetchPath(url)).status })),
  );
  for (const { url, status } of answers) {
    if (status !== 200) problems.push(`${url} answered ${String(status)}`);
  }
  // A page is kept only if every file that it names is on the list (apps/web/src/sw/copies.ts).
  const page = await (await fetchPath('/offline')).text();
  for (const file of new Set(page.match(/\/_next\/static\/[^"'\\\s]+/g) ?? [])) {
    if (!list.includes(file)) problems.push(`/offline names ${file}, which is not on the list`);
  }
  return { files: list.length, problems };
}

if (import.meta.main) {
  const base = process.argv[2];
  if (!base) {
    process.stderr.write('Usage: node scripts/check-service-worker.mjs <base URL>\n');
    process.exit(2);
  }
  const { files, problems } = await checkServiceWorker(fetcherFor(base));
  if (problems.length > 0) {
    process.stderr.write(`Service worker:\n${problems.map((p) => `  ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write(`Service worker: served, with all ${String(files)} files on its list.\n`);
}
