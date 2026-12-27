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
        '### Cookies',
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
      { kind: 'heading', level: 3, id: 'cookies', text: 'Cookies' },
    ]);
  });

  it('PUB-F-002 refuses what the pages could show wrongly or unsafely', () => {
    const parse =
      (...lines: string[]) =>
      () =>
        parseLegalMarkdown(['# T', '', ...lines].join('\n'));
    expect(parse('A [link](javascript:alert(1)).')).toThrow(/line 3: links may go/u);
    expect(parse('A [link](http://example.com).')).toThrow(/links may go/u);
    // Protocol-relative: browsers open it as another host (here 127.0.0.1 written as a number).
    expect(parse('A [link](//2130706433).')).toThrow(/links may go/u);
    expect(parse('| a | b |')).toThrow(/unsupported Markdown/u);
    expect(parse('1. first')).toThrow(/unsupported Markdown/u);
    expect(parse('1) first')).toThrow(/unsupported Markdown/u);
    expect(parse('#### Deep')).toThrow(/unsupported Markdown/u);
    expect(parse('##No space')).toThrow(/unsupported Markdown/u);
    expect(parse('---')).toThrow(/unsupported Markdown/u);
    expect(parse('<b>html</b>')).toThrow(/unsupported Markdown/u);
    expect(parse('Some <b>html</b> mid-line.')).toThrow(/unsupported or broken formatting/u);
    expect(parse('An &amp; entity.')).toThrow(/unsupported or broken formatting/u);
    expect(parse('Some _emphasis_ here.')).toThrow(/unsupported or broken formatting/u);
    expect(parse('Some ~~struck~~ words.')).toThrow(/unsupported or broken formatting/u);
    expect(parse('Half **bold.')).toThrow(/unsupported or broken formatting/u);
    expect(parse('## Closed ##')).toThrow(/headings are plain text/u);
    expect(() => parseLegalMarkdown('# Privacy *policy*')).toThrow(/line 1: titles and headings/u);
    // An anchor that couldn't spell its heading: nothing left, or letters outside a to z.
    expect(parse('## ?!')).toThrow(/line 3: a heading is written in letters a to z/u);
    expect(parse('## 日本語')).toThrow(/letters a to z and digits/u);
    expect(parse('## Straße')).toThrow(/letters a to z and digits/u);
    // A link to a heading must find it, before or after the link.
    expect(parse('See [this](#nowhere).')).toThrow(
      /line 3: the link to #nowhere names no heading/u,
    );
    expect(parse('- See [this](#later).', '', '## Later')).not.toThrow();
    expect(parse('An em dash \u2014 here.')).toThrow(/no em dashes/u);
    expect(parse('- item', 'not indented')).toThrow(/indent a list item/u);
    expect(parse('- item', '  - nested')).toThrow(/lists don't nest/u);
    expect(parse('Text', '- item')).toThrow(/blank line between a paragraph and a list/u);
    expect(parse('## Same', '', '## Same')).toThrow(/anchor #same/u);
    expect(() => parseLegalMarkdown('No title')).toThrow(/starts with a "#" title/u);
    expect(() => parseLegalMarkdown('# One\n\n# Two')).toThrow(/title comes first, once/u);
    // An underscore inside a word is plain text.
    expect(parse('A snake_case word.')).not.toThrow();
  });

  it('PUB-F-002 makes heading anchors from their words', () => {
    expect(headingId('Cookies and storage on your device')).toBe(
      'cookies-and-storage-on-your-device',
    );
    expect(headingId('Who can see what, and why?')).toBe('who-can-see-what-and-why');
    expect(headingId('Café hours')).toBe('cafe-hours');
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
    const terms = sections(await readLegalDocument('terms'));
    const rights = policy.get('your-rights') ?? '';
    for (const right of ['take a copy', 'correct it', 'delete your account', 'name someone']) {
      expect(rights).toContain(right);
    }
    expect(rights).toContain('Data Protection Board of India');
    // DATA-F-004: staff never open a student's records, so a request by email gets a deletion,
    // not a copy made for them.
    expect(rights).toMatch(/we will delete your account for you/u);
    expect(policy.get('children')).toMatch(/only for people aged 18 or older/u);
    expect(terms.get('who-can-use-it')).toMatch(/You must be 18 or older/u);
    // PRV-P-004: the grievance contact is an email address, the one the Owner gave (19.3), and
    // its link writes to that same address.
    const contact = 'attendo.app.noreply@gmail.com';
    expect(policy.get('contact-and-grievances')).toContain(
      `write to our grievance contact at ${contact}.`,
    );
    const links = (await readLegalDocument('privacy')).blocks
      .flatMap((block) => (block.kind === 'paragraph' ? block.content : []))
      .filter((part) => part.kind === 'link');
    expect(links).toContainEqual({ kind: 'link', text: contact, href: `mailto:${contact}` });
  });

  it('PRV-P-006 PRV-P-007 the policy says where data is kept and for how long', async () => {
    const policy = sections(await readLegalDocument('privacy'));
    const where = policy.get('where-your-data-is-kept-and-who-helps-us') ?? '';
    expect(policy.get('the-short-version')).toMatch(
      /stored in Mumbai, India, with encrypted backups on GitHub/u,
    );
    expect(where).toMatch(/Supabase stores your account and everything you save, in Mumbai/u);
    // The backups (backup-reusable.yml) run on GitHub's servers and stay there, encrypted.
    expect(where).toMatch(/GitHub makes our weekly backups/u);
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
    expect(sharing).toMatch(
      /Anyone who types your email address.* is told if it already has one/su,
    );
    const cookies = policy.get('cookies-and-storage-on-your-device') ?? '';
    // Every name @supabase/ssr writes (lib/supabase/server.test.ts proves the list), and the one
    // that sign-up sets (the auth feature's server/sign-up-mark.ts). Nothing else sets a cookie.
    for (const name of [
      'sb-…-auth-token',
      'sb-…-auth-token-code-verifier',
      'sb-…-auth-token-flows-code-verifier',
      'sb-…-auth-token-flow-…-code-verifier',
      'attendo-sign-up',
    ]) {
      expect(cookies).toContain(name);
    }
    expect(cookies).toMatch(/no advertising or tracking cookies/u);
  });

  it('PRV-P-002 AUTH-F-002 the newest version in docs/legal/CHANGELOG.md is the TERMS_VERSION sign-ups record', async () => {
    const changelog = await readFile(
      path.join(process.cwd(), '..', '..', 'docs', 'legal', 'CHANGELOG.md'),
      'utf8',
    );
    const versions = [...changelog.matchAll(/^## (\d{4}-\d{2}-\d{2})$/gmu)].map(([, v]) => v);
    expect(versions[0]).toBe(TERMS_VERSION);
    expect([...versions].sort().reverse()).toEqual(versions);
  });
});
