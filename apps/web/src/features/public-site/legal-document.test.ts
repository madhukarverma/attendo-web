import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import messages from '../../../messages/en.json';
import { TERMS_VERSION } from '../../lib/legal';
import {
  headingId,
  parseLegalMarkdown,
  readLegalDocument,
  type LegalDocument,
  type LegalInline,
} from './legal-document';

// PUB-F-002, spec 10.1: /privacy and /terms come from the templates in docs/legal/. The parser
// reads only the Markdown they use and refuses the rest; the templates themselves cover each
// privacy rule of spec 12 (PRV-P-*) and keep their version in step with TERMS_VERSION.

const text = (content: LegalInline[]) => content.map((part) => part.text).join('');

/** Each "##" section's text, by its anchor. */
function sections(document: LegalDocument): Map<string, string> {
  const result = new Map<string, string>();
  let current = '';
  for (const block of document.blocks) {
    if (block.kind === 'heading') {
      current = block.id;
      result.set(current, '');
      continue;
    }
    const words = block.kind === 'list' ? block.items.map(text) : [text(block.content)];
    result.set(current, `${result.get(current) ?? ''} ${words.join(' ')}`);
  }
  return result;
}

describe('PUB-F-002 the legal templates as blocks', () => {
  it('PUB-F-002 reads the title, headings, paragraphs, lists, bold, code and links', () => {
    const document = parseLegalMarkdown(
      [
        '# Privacy policy',
        '',
        'Intro that runs',
        'over two lines.',
        '',
        '## Who runs it',
        '',
        '- **Bold** and `sb-…-auth-token`, then',
        '  a second line.',
        '- See [the terms](/terms), [cookies](#cookies) or [write](mailto:a@example.com).',
        '',
        '### More',
      ].join('\n'),
    );
    expect(document.title).toBe('Privacy policy');
    expect(document.blocks).toEqual([
      { kind: 'paragraph', content: [{ kind: 'text', text: 'Intro that runs over two lines.' }] },
      { kind: 'heading', level: 2, id: 'who-runs-it', text: 'Who runs it' },
      {
        kind: 'list',
        items: [
          [
            { kind: 'strong', text: 'Bold' },
            { kind: 'text', text: ' and ' },
            { kind: 'code', text: 'sb-…-auth-token' },
            { kind: 'text', text: ', then a second line.' },
          ],
          [
            { kind: 'text', text: 'See ' },
            { kind: 'link', text: 'the terms', href: '/terms' },
            { kind: 'text', text: ', ' },
            { kind: 'link', text: 'cookies', href: '#cookies' },
            { kind: 'text', text: ' or ' },
            { kind: 'link', text: 'write', href: 'mailto:a@example.com' },
            { kind: 'text', text: '.' },
          ],
        ],
      },
      { kind: 'heading', level: 3, id: 'more', text: 'More' },
    ]);
  });

  it('PUB-F-002 refuses what the pages could show wrongly or unsafely', () => {
    const parse =
      (...lines: string[]) =>
      () =>
        parseLegalMarkdown(['# T', '', ...lines].join('\n'));
    expect(parse('A [link](javascript:alert(1)).')).toThrow(/line 3: links may go/u);
    expect(parse('A [link](http://example.com).')).toThrow(/links may go/u);
    expect(parse('| a | b |')).toThrow(/unsupported Markdown/u);
    expect(parse('1. first')).toThrow(/unsupported Markdown/u);
    expect(parse('#### Deep')).toThrow(/unsupported Markdown/u);
    expect(parse('<b>html</b>')).toThrow(/unsupported Markdown/u);
    expect(parse('Half **bold.')).toThrow(/unsupported or broken formatting/u);
    expect(parse('An em dash \u2014 here.')).toThrow(/no em dashes/u);
    expect(parse('- item', 'not indented')).toThrow(/indent a list item/u);
    expect(parse('Text', '- item')).toThrow(/blank line between a paragraph and a list/u);
    expect(parse('## Same', '', '## Same')).toThrow(/anchor #same/u);
    expect(() => parseLegalMarkdown('No title')).toThrow(/starts with a "#" title/u);
    expect(() => parseLegalMarkdown('# One\n\n# Two')).toThrow(/title comes first, once/u);
  });

  it('PUB-F-002 makes heading anchors from their words', () => {
    expect(headingId('Cookies and storage on your device')).toBe(
      'cookies-and-storage-on-your-device',
    );
    expect(headingId('Who can see what, and why?')).toBe('who-can-see-what-and-why');
  });
});

describe('PUB-F-002 the templates in docs/legal', () => {
  it('PUB-F-002 both parse, under the titles their pages use', async () => {
    const [privacy, terms] = await Promise.all([
      readLegalDocument('privacy'),
      readLegalDocument('terms'),
    ]);
    expect(privacy.title).toBe(messages.publicSite.privacy.title);
    expect(terms.title).toBe(messages.publicSite.terms.title);
  });

  it('PRV-P-001 PRV-P-003 the policy limits what is collected and what it is used for', async () => {
    const policy = sections(await readLegalDocument('privacy'));
    expect(policy.get('the-short-version')).toMatch(
      /never asks for your phone number, date of birth, location or contacts/u,
    );
    expect(policy.get('the-short-version')).toMatch(
      /No ads, no selling of data, no profiling for anyone else/u,
    );
    expect(policy.has('what-attendo-collects-and-why')).toBe(true);
  });

  it('PRV-P-004 PRV-P-005 the policy names the rights, the 18+ rule and the grievance contact', async () => {
    const policy = sections(await readLegalDocument('privacy'));
    const rights = policy.get('your-rights') ?? '';
    for (const right of ['take a copy', 'correct it', 'delete your account', 'name someone']) {
      expect(rights).toContain(right);
    }
    expect(rights).toContain('Data Protection Board of India');
    expect(policy.get('children')).toMatch(/only for people aged 18 or older/u);
    expect(policy.has('contact-and-grievances')).toBe(true);
  });

  it('PRV-P-006 PRV-P-007 the policy says where data is kept and for how long', async () => {
    const policy = sections(await readLegalDocument('privacy'));
    const where = policy.get('where-your-data-is-kept-and-who-helps-us') ?? '';
    expect(where).toMatch(/Supabase stores your account and everything you save, in Mumbai/u);
    expect(where).toMatch(/Sentry, in Germany/u);
    const kept = policy.get('how-long-we-keep-it') ?? '';
    for (const period of [
      'Notifications: 60 days',
      'synced changes: 30 days',
      'Feedback: 2 years',
    ]) {
      expect(kept).toContain(period);
    }
    expect(kept).toMatch(/Backups: 30 days/u);
  });

  it('PRV-P-009 PRV-P-010 the policy states the sharing defaults and lists every cookie', async () => {
    const policy = sections(await readLegalDocument('privacy'));
    const sharing = policy.get('who-can-see-what') ?? '';
    expect(sharing).toMatch(
      /this is on by default, and the first friend request shows the switch/u,
    );
    expect(sharing).toMatch(/Your grades only if you turn that on/u);
    expect(sharing).toMatch(/share their attendance with teachers \(off by default\)/u);
    const cookies = policy.get('cookies-and-storage-on-your-device') ?? '';
    // The two names @supabase/ssr writes for this project (AUTH-F-005); nothing else sets one.
    expect(cookies).toContain('sb-…-auth-token');
    expect(cookies).toContain('sb-…-auth-token-code-verifier');
    expect(cookies).toMatch(/no advertising or tracking cookies/u);
  });

  it('PRV-P-002 the newest version in docs/legal/CHANGELOG.md is the TERMS_VERSION sign-ups record', async () => {
    const changelog = await readFile(
      path.join(process.cwd(), '..', '..', 'docs', 'legal', 'CHANGELOG.md'),
      'utf8',
    );
    const versions = [...changelog.matchAll(/^## (\d{4}-\d{2}-\d{2})$/gmu)].map(([, v]) => v);
    expect(versions[0]).toBe(TERMS_VERSION);
    expect([...versions].sort().reverse()).toEqual(versions);
  });
});
