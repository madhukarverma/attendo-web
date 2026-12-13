import { describe, expect, it, vi } from 'vitest';
import { publicPageMetadata } from './metadata';
import { ogImagePath, PUBLIC_PAGES, publicPage } from './pages';

// 10.2: every public page has its own title (PUB-N-001) and a 120 to 160 character description
// (PUB-N-002), Open Graph and Twitter tags with its 1200 by 630 image (PUB-N-003) and a canonical
// link (PUB-N-005).

vi.mock('next-intl/server', () => import('../../test/intl'));

async function all() {
  return Promise.all(
    PUBLIC_PAGES.map(async (page) => ({ page, metadata: await publicPageMetadata(page.key) })),
  );
}

function titleOf(title: unknown): string {
  if (typeof title === 'string') return title;
  return (title as { absolute: string }).absolute;
}

describe('10.2 public page metadata', () => {
  it('PUB-N-001 "/" has its own title and every other page "{Page} · Attendo", all unique', async () => {
    const pages = await all();
    const home = pages.find(({ page }) => page.key === 'home');
    expect(home?.metadata.title).toEqual({ absolute: 'Attendo · Attendance tracker for students' });
    const shown = pages.map(({ metadata }) => metadata.openGraph?.title);
    expect(new Set(shown).size).toBe(PUBLIC_PAGES.length);
    for (const { page, metadata } of pages) {
      if (page.key === 'home') continue;
      expect(metadata.openGraph?.title).toBe(`${titleOf(metadata.title)} · Attendo`);
    }
  });

  it('PUB-N-002 each description is unique and 120 to 160 characters long', async () => {
    const descriptions = (await all()).map(({ metadata }) => metadata.description ?? '');
    expect(new Set(descriptions).size).toBe(PUBLIC_PAGES.length);
    for (const description of descriptions) {
      expect(description.length, description).toBeGreaterThanOrEqual(120);
      expect(description.length, description).toBeLessThanOrEqual(160);
      expect(description).not.toContain('—');
    }
  });

  it('PUB-N-003 PUB-N-005 each page has its share image and its canonical address', async () => {
    for (const { page, metadata } of await all()) {
      expect(metadata.alternates?.canonical).toBe(page.path);
      const image = { url: ogImagePath(page.key), width: 1200, height: 630 };
      expect(metadata.openGraph).toMatchObject({ url: page.path, images: [image] });
      expect(metadata.twitter).toMatchObject({ card: 'summary_large_image', images: [image] });
    }
  });

  it('PUB-N-001 a page outside the list is a mistake', () => {
    expect(() => publicPage('nowhere' as never)).toThrow('No public page nowhere');
  });
});
