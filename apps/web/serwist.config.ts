import { randomUUID } from 'node:crypto';
import { copyFile } from 'node:fs/promises';

type Worker = 'sw' | 'remove';

/** The one of src/sw that the site serves: in an emergency 'remove' (docs/runbooks/incident.md). */
const SERVED: Worker = 'sw';

/**
 * Bundles the service workers of src/sw into .next/workers, and copies the one that the site serves
 * to public/sw.js (spec 4.8, ADR-0036). next.config.ts runs it inside `next build`, once the app's
 * files have their names: Vercel collects public/ as that command ends, so a step after it would
 * write a file that nobody is ever sent.
 */
export async function buildServiceWorker(): Promise<void> {
  await bundle('sw');
  await bundle('remove');
  await copyFile(`.next/workers/${SERVED}.js`, 'public/sw.js');
}

/** Gives the worker the list of the files it keeps from the moment it installs, if it keeps any. */
async function bundle(worker: Worker): Promise<void> {
  // Only a build needs the tool; `next dev` and `next start` load this file too.
  const { runBuildCommand } = await import('@serwist/cli');
  await runBuildCommand({
    config: {
      swSrc: `src/sw/${worker}.ts`,
      swDest: `.next/workers/${worker}.js`,
      globDirectory: '.',
      // The scripts, styles, fonts and icons, by the addresses that pages ask for them. No pattern
      // names a folder of the build: Vercel can put them all into one more, `immutable/`.
      globPatterns: ['.next/static/**/*', 'public/icons/*'],
      globIgnores: [
        // `.next/static/<build>/`: no page of the App Router asks for these.
        '.next/static/*/_*Manifest.js',
        // The landing page's pictures: 180 KB that the app itself never shows.
        '.next/static/**/*.avif',
      ],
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
