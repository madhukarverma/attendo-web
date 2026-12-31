import { test as base } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';

// For the service worker's tests (4.8): `page.route` doesn't see what a worker fetches, so this
// stands between the browser and the app, and passes everything on but for what a test asks. The
// cookies of localhost are the same on every port. The worker is this build's src/sw/sw.ts also when
// the site serves the one that takes it away (serwist.config.ts): that release has to pass too.

export interface Connection {
  /** Keeps what the server answers at this path waiting until the test calls what this returns. */
  hold: (pathname: string) => () => void;
  /** How often the site has been asked for this path, what it holds included. */
  asked: (pathname: string) => number;
  /** The same for the whole site: the device counts as connected. Supabase still answers. */
  silence: () => () => void;
  /** From now on the page at this path is what `change` makes of it. */
  edit: (pathname: string, change: (html: string) => string) => void;
  /**
   * From now on the site has the service worker of a new release: one that has this file of the
   * build no more, if a file is given.
   */
  release: (without?: string) => void;
  /** From now on the site has the worker for emergencies, which takes the other away. */
  takeWorkerAway: () => void;
}

/** What tells a release from the others is its /offline (serwist.config.ts). */
export const NEXT_RELEASE = 'the-next-release';

/** What waits until its second part is called. */
function gate(): [Promise<void>, () => void] {
  let open: () => void = () => undefined;
  return [
    new Promise((resolve) => (open = resolve)),
    () => {
      open();
    },
  ];
}

const workerOfBuild = (name: 'sw' | 'remove') => readFileSync(`.next/workers/${name}.js`, 'utf8');

export const test = base.extend<{ connection: Connection & { address: string } }>({
  connection: async ({ browserName: _any }, provide, { project }) => {
    const app = new URL(project.use.baseURL ?? 'http://localhost:3100');
    const asked = new Map<string, number>();
    const held = new Map<string, Promise<void>>();
    let silence = Promise.resolve();
    const edits = new Map<string, (html: string) => string>();
    let worker = workerOfBuild('sw');

    const server = createServer((incoming, outgoing) => {
      const { url: path = '/', method, headers } = incoming;
      const { pathname } = new URL(path, app);
      asked.set(pathname, (asked.get(pathname) ?? 0) + 1);
      void Promise.all([silence, held.get(pathname)]).then(async () => {
        if (pathname === '/sw.js') {
          outgoing.writeHead(200, { 'Content-Type': 'text/javascript' }).end(worker);
          return;
        }
        const change = edits.get(pathname);
        if (change !== undefined) {
          const html = change(await (await fetch(new URL(path, app))).text());
          outgoing.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
          return;
        }
        const passed = request(new URL(path, app), { method, headers }, (answer) => {
          outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
          answer.pipe(outgoing);
        });
        passed.on('error', () => outgoing.destroy());
        incoming.pipe(passed);
      });
    });
    await new Promise<void>((listening) => server.listen(0, 'localhost', listening));

    await provide({
      address: `http://localhost:${String((server.address() as AddressInfo).port)}`,
      asked: (pathname) => asked.get(pathname) ?? 0,
      hold(pathname) {
        const [wait, letGo] = gate();
        held.set(pathname, wait);
        return () => {
          held.delete(pathname);
          letGo();
        };
      },
      silence() {
        const [wait, letGo] = gate();
        silence = wait;
        return letGo;
      },
      edit(pathname, change) {
        edits.set(pathname, change);
      },
      release(without) {
        worker = workerOfBuild('sw')
          .replace(/"[^"]+"(,url:"\/offline")/u, `"${NEXT_RELEASE}"$1`)
          .replace(`{url:"${String(without)}",revision:null},`, '');
      },
      takeWorkerAway() {
        worker = workerOfBuild('remove');
      },
    });
    server.closeAllConnections();
    server.close();
  },
  baseURL: async ({ connection }, provide) => {
    await provide(connection.address);
  },
});
