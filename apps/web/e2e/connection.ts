import { test as base } from '@playwright/test';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';

// For the service worker's tests (4.8): `page.route` doesn't see what a worker fetches, so this
// stands between the browser and the app, and passes everything on. The cookies of localhost are
// the same on every port.

export interface Connection {
  /** Keeps what the server answers at this path waiting until the test calls what this returns. */
  hold: (pathname: string) => () => void;
  /** From now on the site has the service worker of a new release. */
  release: () => Promise<void>;
}

/** What tells a release from the others is its /offline (serwist.config.ts). */
export const NEXT_RELEASE = 'the-next-release';

export const test = base.extend<{ connection: Connection & { address: string } }>({
  connection: async ({ browserName: _any }, provide, { project }) => {
    const app = new URL(project.use.baseURL ?? 'http://localhost:3100');
    const held = new Map<string, Promise<void>>();
    let nextWorker: string | null = null;

    const server = createServer((incoming, outgoing) => {
      const { url: path = '/', method, headers } = incoming;
      const { pathname } = new URL(path, app);
      if (pathname === '/sw.js' && nextWorker !== null) {
        outgoing.writeHead(200, { 'Content-Type': 'text/javascript' }).end(nextWorker);
        return;
      }
      void (held.get(pathname) ?? Promise.resolve()).then(() => {
        const asked = request(new URL(path, app), { method, headers }, (answer) => {
          outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
          answer.pipe(outgoing);
        });
        asked.on('error', () => outgoing.destroy());
        incoming.pipe(asked);
      });
    });
    await new Promise<void>((listening) => server.listen(0, 'localhost', listening));

    await provide({
      address: `http://localhost:${String((server.address() as AddressInfo).port)}`,
      hold(pathname) {
        let letGo: () => void = () => undefined;
        held.set(pathname, new Promise((resolve) => (letGo = resolve)));
        return () => {
          held.delete(pathname);
          letGo();
        };
      },
      async release() {
        const worker = await (await fetch(new URL('/sw.js', app))).text();
        nextWorker = worker.replace(/"[^"]+"(,url:"\/offline")/u, `"${NEXT_RELEASE}"$1`);
      },
    });
    server.closeAllConnections();
    server.close();
  },
  baseURL: async ({ connection }, provide) => {
    await provide(connection.address);
  },
});
