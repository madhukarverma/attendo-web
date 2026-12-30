// Proves the check that a deployment serves its service worker with every file on its list (4.8,
// PERF-N-008).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkServiceWorker, listOf } from '../check-service-worker.mjs';

const FILES = [
  '/_next/static/chunks/main.js',
  '/_next/static/chunks/main.css',
  '/_next/static/media/bricolage.woff2',
  '/icons/icon-192.png',
  '/offline',
];

/** Another content of a file under `/_next/static/` has another address. @param {string} url */
const revisionOf = (url) => (url.startsWith('/_next/static/') ? null : 'r1');

/**
 * The worker as esbuild writes it: its list, in which either key may come first, and the page that
 * it falls back to.
 * @param {string[]} list
 * @param {(url: string) => string | null} revision
 */
function workerWith(list, revision = revisionOf) {
  const entries = list.map((url) =>
    url === '/offline'
      ? `{revision:${JSON.stringify(revision(url))},url:"${url}"}`
      : `{url:"${url}",revision:${JSON.stringify(revision(url))}}`,
  );
  return `var m=[${entries.join(',')}];fallbacks={entries:[{url:"/offline",matcher:()=>!0}]}`;
}

/**
 * A deployment: what it answers at each address, and 404 elsewhere.
 * @param {string[]} [list] the worker's
 * @param {Record<string, Response>} [changes]
 * @returns {(path: string) => Promise<Response>}
 */
function deployment(list = FILES, changes = {}) {
  /** @type {Record<string, Response>} */
  const answers = {
    ...Object.fromEntries(FILES.map((url) => [url, new Response('a file')])),
    '/sw.js': new Response(workerWith(list), {
      headers: { 'content-type': 'application/javascript; charset=UTF-8' },
    }),
    '/offline': new Response('<script src="/_next/static/chunks/main.js"></script>'),
    '/': new Response(
      '<script src="/_next/static/chunks/main.js"></script><img src="/_next/static/media/app.avif"/>',
    ),
    ...changes,
  };
  return (path) =>
    Promise.resolve((answers[path] ?? new Response('Not found', { status: 404 })).clone());
}

describe('4.8 a deployment serves its service worker', () => {
  test('PERF-N-008 the list is read from the worker as it is served', () => {
    assert.deepEqual(
      listOf(workerWith(FILES)),
      FILES.map((url) => ({ url, revision: revisionOf(url) })),
    );
  });

  test('PERF-N-008 a worker whose files are all there passes', async () => {
    assert.deepEqual(await checkServiceWorker(deployment()), { files: 5, problems: [] });
  });

  test('PERF-N-008 no worker, or a page in its place, fails', async () => {
    const page = new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
    for (const [answer, problem] of /** @type {const} */ ([
      [new Response('Not found', { status: 404 }), '/sw.js answered 404, text/plain;charset=UTF-8'],
      [page, '/sw.js answered 200, text/html'],
    ])) {
      const { problems } = await checkServiceWorker(deployment(FILES, { '/sw.js': answer }));
      assert.deepEqual(problems, [problem]);
    }
  });

  test('4.8 the worker that takes itself away passes, and only without a list', async () => {
    const worker = 'self.addEventListener("activate",()=>self.registration.unregister())';
    const serving = (/** @type {string} */ text) =>
      new Response(text, { headers: { 'content-type': 'text/javascript' } });
    assert.deepEqual(await checkServiceWorker(deployment(FILES, { '/sw.js': serving(worker) })), {
      files: 0,
      problems: [],
      removes: true,
    });
    const both = `${workerWith(['/offline'])};${worker}`;
    const { problems } = await checkServiceWorker(deployment(FILES, { '/sw.js': serving(both) }));
    assert.equal(problems[0], 'the list has not even a script');
  });

  test('PERF-N-008 a file on the list that is not there fails', async () => {
    const { problems } = await checkServiceWorker(
      deployment([...FILES, '/_next/static/chunks/gone.js']),
    );
    assert.deepEqual(problems, ['/_next/static/chunks/gone.js answered 404']);
  });

  test('SEC-S-019 a file on another site is named among the problems', async () => {
    const list = [...FILES, 'https://other.test/_next/static/a.js'];
    const { files, problems } = await checkServiceWorker((path) => {
      if (URL.canParse(path)) return Promise.reject(new Error('not on https://a.test'));
      return deployment(list)(path);
    });
    assert.equal(files, 6);
    assert.deepEqual(problems, ['https://other.test/_next/static/a.js: not on https://a.test']);
  });

  test('PERF-N-008 a revision where the address says it, or none where it does not, fails', async () => {
    const worker = workerWith(FILES, (url) => (/main\.js$/.test(url) ? 'r1' : null));
    const { problems } = await checkServiceWorker(
      deployment(FILES, {
        '/sw.js': new Response(worker, { headers: { 'content-type': 'text/javascript' } }),
      }),
    );
    assert.deepEqual(problems, [
      '/_next/static/chunks/main.js has a revision, though another content gets another address',
      '/icons/icon-192.png has no revision, so a change to it reaches nobody',
      '/offline has no revision, so a change to it reaches nobody',
    ]);
  });

  test("PERF-N-008 a list that misses a kind of file, or one of the offline page's own, fails", async () => {
    const { problems } = await checkServiceWorker(
      deployment(FILES.filter((url) => !/\.(js|woff2)$|^\/offline$/.test(url))),
    );
    assert.deepEqual(problems, [
      'the list has not even a script',
      'the list has not even a font',
      'the list has not even the offline page',
      '/offline names /_next/static/chunks/main.js, which is not on the list',
      '/ names /_next/static/chunks/main.js, which is not on the list',
    ]);
  });

  test('4.8 a picture that the landing page names by another kind of address fails', async () => {
    const page = new Response('<img src="/_next/static/media/app.avif?dpl=1"/>');
    const { problems } = await checkServiceWorker(deployment(FILES, { '/': page }));
    assert.deepEqual(problems, [
      '/ names /_next/static/media/app.avif?dpl=1, which is not on the list',
    ]);
  });
});
