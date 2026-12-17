// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '../../../lib/errors';
import { readLegalDocument } from '../legal-document';
import { AboutPage } from './about-page';
import { HelpErrorPage, helpErrorMetadata, helpErrorParams } from './help-error-page';
import { HelpPage } from './help-page';

// PUB-F-002: /help (questions, search box, error codes, FAQPage JSON-LD), /about (what Attendo is
// until the Owner's story arrives) and one page per error code in use, with what happened and
// what to do (spec 17).

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
afterEach(cleanup);

interface FaqPage {
  '@type': string;
  url: string;
  mainEntity: { '@type': string; name: string; acceptedAnswer: { text: string } }[];
}

describe('PUB-F-002 the help page', () => {
  it('PUB-F-002 has one h1, the search box, at least 12 questions and every error code', async () => {
    const { container } = render(await HelpPage());
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1.map((h) => h.textContent)).toEqual(['Help']);
    expect(screen.getByRole('searchbox', { name: 'Search help' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(12);
    const codes = screen.getByRole('region', { name: 'Error codes' });
    const links = within(codes).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(ERROR_CODES);
    expect(links[0]?.getAttribute('href')).toBe('/help/errors/AUTH-101');
    expect(container.querySelector('main#main')).not.toBeNull();
  });

  it('PUB-N-004 carries a FAQPage with every question and its answer', async () => {
    const { container } = render(await HelpPage());
    const script = container.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script?.textContent ?? '{}') as FaqPage;
    expect(data['@type']).toBe('FAQPage');
    expect(data.url).toBe('http://localhost:3000/help');
    const questions = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(data.mainEntity.map((entry) => entry.name)).toEqual(questions);
    expect(data.mainEntity[0]?.['@type']).toBe('Question');
    expect(data.mainEntity[0]?.acceptedAnswer.text).toMatch(/NIT Trichy MCA/u);
  });
});

describe('PUB-F-002 the about page', () => {
  it('PUB-F-002 says what Attendo is, who it is for, its promise and what it is not', async () => {
    render(await AboutPage());
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'About Attendo',
    ]);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      "Who it's for",
      'What it promises',
      "What it isn't",
      'The story behind it',
    ]);
    expect(screen.getByRole('link', { name: 'Read the privacy policy' }).getAttribute('href')).toBe(
      '/privacy',
    );
  });
});

describe('17 the error-code pages', () => {
  it('17 builds one page per code in use and 404s any other', async () => {
    expect(helpErrorParams()).toEqual(ERROR_CODES.map((code) => ({ code })));
    await expect(helpErrorMetadata('ATT-999')).rejects.toThrow();
    await expect(HelpErrorPage({ code: 'nope' })).rejects.toThrow();
  });

  it('PUB-N-002 PUB-N-003 each has its own title, description, canonical and share tags', async () => {
    for (const code of ERROR_CODES) {
      const metadata = await helpErrorMetadata(code);
      expect(metadata.title).toBe(`Error ${code}`);
      const description = String(metadata.description);
      expect(description).toContain(code);
      expect(description.length).toBeGreaterThanOrEqual(120);
      expect(description.length).toBeLessThanOrEqual(160);
      const path = `/help/errors/${code}`;
      expect(metadata.alternates?.canonical).toBe(path);
      const image = {
        url: '/og/help.png',
        width: 1200,
        height: 630,
        alt: `Error ${code} · Attendo`,
      };
      expect(metadata.openGraph).toMatchObject({ url: path, images: [image] });
      expect(metadata.twitter).toMatchObject({ card: 'summary_large_image', images: [image] });
    }
  });

  it('17 shows the code, its message, what happened, what to do and the way back', async () => {
    render(await HelpErrorPage({ code: 'SYNC-201' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Error SYNC-201');
    expect(screen.getByText(/Your changes are kept on this device/u)).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'What happened',
      'What to do',
    ]);
    expect(screen.getByText(/Your device couldn't reach Attendo's server/u)).toBeTruthy();
    expect(screen.getByText(/Attendo sends them as soon as it reaches the server/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'All help topics' }).getAttribute('href')).toBe(
      '/help',
    );
  });

  it('17 every code in use says what happened and what to do', async () => {
    for (const code of ERROR_CODES) {
      const { container } = render(await HelpErrorPage({ code }));
      const texts = [...container.querySelectorAll('h2 + p')].map((p) => p.textContent);
      expect(texts, code).toHaveLength(2);
      for (const text of texts) expect(text.length, code).toBeGreaterThanOrEqual(60);
      cleanup();
    }
  });

  it("17 a code that may need us links to the privacy policy's contact section", async () => {
    render(await HelpErrorPage({ code: 'SYS-500' }));
    expect(screen.getByRole('link', { name: 'write to us' }).getAttribute('href')).toBe(
      '/privacy#contact-and-grievances',
    );
    // The anchor is the policy's own heading.
    const { blocks } = await readLegalDocument('privacy');
    expect(blocks).toContainEqual(
      expect.objectContaining({ kind: 'heading', id: 'contact-and-grievances' }),
    );
  });
});
