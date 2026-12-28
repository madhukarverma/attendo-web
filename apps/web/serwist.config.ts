import { randomUUID } from 'node:crypto';

/** In an emergency src/sw/remove.ts, which takes the worker away (docs/runbooks/incident.md). */
const WORKER = 'src/sw/remove.ts';

/**
 * Bundles the service worker into public/sw.js, with the list of the files it keeps from the moment
 * it installs (spec 4.8, ADR-0036). next.config.ts runs it inside `next build`, once the app's
 * files have their names: Vercel collects public/ as that command ends, so a step after it would
 * write a file that nobody is ever sent.
 */
export async function buildServiceWorker(): Promise<void> {
  // Only a build needs the tool; `next dev` and `next start` load this file too.
  const { runBuildCommand } = await import('@serwist/cli');
  await runBuildCommand({
    config: {
      swSrc: WORKER,
      swDest: 'public/sw.js',
      globDirectory: '.',
      // The scripts, styles, fonts and icons, by the addresses that pages ask for them.
      globPatterns: ['.next/static/**/*', 'public/icons/*'],
      // `.next/static/<build>/`: no page of the App Router asks for these.
      globIgnores: ['.next/static/*/_*Manifest.js'],
      modifyURLPrefix: { '.next/': '/_next/', 'public/': '/' },
      // Another content has another name: they need no revision, and what the page has loaded isn't
      // fetched again.
      dontCacheBustURLsMatching: /^\/_next\/static\//u,
      // Its text can change without any file above changing, so each build gives it another
      // revision, which is also the name of the worker's release (sw.ts).
      additionalPrecacheEntries: [{ url: '/offline', revision: randomUUID() }],
    },
    watch: false,
  });
}
