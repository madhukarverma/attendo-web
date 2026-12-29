import {
  FIRST_PAGES,
  goesWithStudent,
  isMark,
  keptAddress,
  pagesCache,
} from '../lib/pwa/kept-pages';

// The copies of pages that the service worker keeps (spec 4.8, Stage 2 D3, ADR-0036). Without a
// connection a copy runs only with its scripts, and those come from the worker's own list of
// files. So it keeps no page of another release, which is what the server sends while an update of
// the worker waits; and no redirect (to /sign-in, say) and no error either.

export interface Release {
  /** What tells it from every other release. */
  name: string;
  /** The addresses of the files that the worker keeps for it. */
  files: ReadonlySet<string>;
}

/** Every file of the build that a page names, in its tags and in its data. */
const BUILD_FILE = /\/_next\/static\/[^"'\\\s]+/gu;

/** A picture isn't on the list, and the page runs without it (serwist.config.ts). */
const PICTURE = /\.avif$/u;

/** Whether the server's answer is a page of this release. */
export async function isKeepable(response: Response, { files }: Release): Promise<boolean> {
  if (response.status !== 200) return false;
  const named = (await response.clone().text()).match(BUILD_FILE);
  return named !== null && named.every((file) => files.has(file) || PICTURE.test(file));
}

async function isMarked(): Promise<boolean> {
  return (await caches.keys()).some(isMark);
}

async function keepPage(address: string, release: Release): Promise<void> {
  if (!(await isMarked())) return;
  const cache = await caches.open(pagesCache(release.name));
  if ((await cache.match(address)) !== undefined) return;
  const response = await fetch(address, { redirect: 'manual' });
  // The student may have signed out meanwhile (4.4.9): their mark has gone then, and so has this
  // cache, in which nobody finds what is put there now.
  if ((await isKeepable(response, release)) && (await isMarked())) {
    await cache.put(address, response);
  }
}

/**
 * Fetches the app's pages at these addresses, those that are on the list and aren't kept yet. One
 * that can't be fetched now is asked for again by the next page that opens.
 */
export async function keepPages(addresses: Iterable<string>, release: Release): Promise<void> {
  const wanted = new Set(Array.from(addresses, keptAddress).filter((address) => address !== null));
  await Promise.all(
    Array.from(wanted, (address) => keepPage(address, release).catch(() => undefined)),
  );
}

/** For a release that starts: the app's first pages, and those that an older one has kept. */
export async function keepFirstPages(release: Release): Promise<void> {
  const addresses = [...FIRST_PAGES];
  // Not the student's mark: to open a cache makes one, and they may have signed out just now.
  const ofPages = (name: string) => goesWithStudent(name) && !isMark(name);
  for (const name of (await caches.keys()).filter(ofPages)) {
    const kept = await (await caches.open(name)).keys();
    addresses.push(...kept.map(({ url }) => new URL(url).pathname));
  }
  await keepPages(addresses, release);
}

/** A release's public pages. Nothing in them is anybody's, so they outlast a sign-out. */
export function publicPagesCache(release: string): string {
  return `attendo-public-pages-${release}`;
}

/**
 * What to keep of the server's fresh answer for a public page, whose copy has just been shown. A
 * page of a newer release can't be kept, nor one that has gone or moved, and then the copy goes:
 * the page is fetched from now on, or a student who always has Attendo open would read last month's
 * terms. Only a server that fails says nothing about the page.
 */
export async function toKeep(
  address: string,
  response: Response,
  release: Release,
): Promise<Response | null> {
  if (await isKeepable(response, release)) return response;
  if (response.status < 500) {
    await (await caches.open(publicPagesCache(release.name))).delete(address);
  }
  return null;
}

/** Once a release has taken over: the copies of the older ones have lost their scripts. */
export async function dropOlderCopies({ name: release }: Release): Promise<void> {
  const own = [pagesCache(release), publicPagesCache(release)];
  const names = await caches.keys();
  const older = names.filter((name) => /^attendo-.+-pages-/u.test(name) && !own.includes(name));
  await Promise.all(older.map((name) => caches.delete(name)));
}
