// 4.8, PERF-N-008: a deployment serves its service worker, and every file on the worker's list. With
// one of them missing no browser installs it, so nothing opens offline, and nothing says so. Only a
// deployment shows it: Vercel takes the build apart in a way of its own (ADR-0036). The worker that
// takes the others away in an emergency (apps/web/src/sw/remove.ts) has no list and passes too, with
// a warning on the run in case it was forgotten there.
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

/**
 * @param {string} worker the text of /sw.js
 * @returns {{ url: string, revision: string | null }[]} its list: each file's address, and what
 *   tells one version of it from the next where the address doesn't
 */
export function listOf(worker) {
  return [...worker.matchAll(/\{[^{}]*\burl:"[^{}]*\}/g)].flatMap(([entry]) => {
    const url = /\burl:"([^"]+)"/.exec(entry)?.[1];
    const revision = /\brevision:(?:null|"([^"]+)")/.exec(entry);
    return url && revision ? [{ url, revision: revision[1] ?? null }] : [];
  });
}

/**
 * @param {(path: string) => Promise<Response>} fetchPath
 * @returns {Promise<{ files: number, problems: string[], removes?: true }>}
 */
export async function checkServiceWorker(fetchPath) {
  const script = await fetchPath('/sw.js');
  const type = script.headers.get('content-type') ?? 'no type';
  if (script.status !== 200 || !type.includes('javascript')) {
    return { files: 0, problems: [`/sw.js answered ${String(script.status)}, ${type}`] };
  }
  const worker = await script.text();
  const list = listOf(worker);
  if (list.length === 0 && worker.includes('.unregister()')) {
    return { files: 0, problems: [], removes: true };
  }
  const problems = Object.entries(KINDS)
    .filter(([, kind]) => !list.some(({ url }) => kind.test(url)))
    .map(([name]) => `the list has not even ${name}`);
  const answers = await Promise.all(
    list.map(async ({ url }) => {
      try {
        const { status } = await fetchPath(url);
        return status === 200 ? [] : [`${url} answered ${String(status)}`];
      } catch (error) {
        return [`${url}: ${error instanceof Error ? error.message : String(error)}`];
      }
    }),
  );
  problems.push(...answers.flat());
  for (const { url, revision } of list) {
    // The browser has it already, from the page: with a revision the worker fetches it once more.
    if (revision !== null && url.startsWith('/_next/static/'))
      problems.push(`${url} has a revision, though another content gets another address`);
    if (revision === null && !url.startsWith('/_next/static/'))
      problems.push(`${url} has no revision, so a change to it reaches nobody`);
  }
  // A page is kept only if every file that it names is on the list, but for its pictures
  // (apps/web/src/sw/copies.ts): the landing page has some.
  for (const path of ['/offline', '/']) {
    const page = await (await fetchPath(path)).text();
    for (const file of new Set(page.match(/\/_next\/static\/[^"'\\\s]+/g) ?? [])) {
      if (!file.endsWith('.avif') && !list.some(({ url }) => url === file))
        problems.push(`${path} names ${file}, which is not on the list`);
    }
  }
  return { files: list.length, problems };
}

if (import.meta.main) {
  const base = process.argv[2];
  if (!base) {
    process.stderr.write('Usage: node scripts/check-service-worker.mjs <base URL>\n');
    process.exit(2);
  }
  const { files, problems, removes } = await checkServiceWorker(fetcherFor(base));
  if (problems.length > 0) {
    process.stderr.write(`Service worker:\n${problems.map((p) => `  ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write(
    removes
      ? '::warning::The service worker takes itself away from every browser (docs/runbooks/incident.md).\n'
      : `Service worker: served, with all ${String(files)} files on its list.\n`,
  );
}
