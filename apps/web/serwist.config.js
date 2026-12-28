// The second step of this app's build (`serwist build`, ADR-0036): bundles the service worker
// (src/sw/sw.ts) into public/sw.js, with the list of the files it keeps from the moment it
// installs (spec 4.8). It runs after `next build`, whose output it lists.
import { serwist } from '@serwist/next/config';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const offlinePage = readFileSync('.next/server/app/offline.html');

export default await serwist.withNextConfig(() => ({
  swSrc: 'src/sw/sw.ts',
  swDest: 'public/sw.js',
  // The scripts, styles, fonts and icons. The tool's own list forgets the fonts, and has the share
  // images and three files (`.next/static/<build>/`) that no page of the App Router asks for.
  globPatterns: ['.next/static/{chunks,media}/**/*', 'public/icons/*'],
  // Of the pages only /offline, by its address and what it holds.
  precachePrerendered: false,
  additionalPrecacheEntries: [
    {
      url: '/offline',
      revision: createHash('sha256').update(offlinePage).digest('hex').slice(0, 16),
    },
  ],
}));
