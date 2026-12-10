import { describe, expect, it } from 'vitest';
import { linkify } from './links';

describe('announcement links', () => {
  it('SEC-S-009 plain text without links is one text segment', () => {
    expect(linkify('Lab moved to B201.')).toEqual([{ kind: 'text', text: 'Lab moved to B201.' }]);
    expect(linkify('')).toEqual([]);
  });

  it('SEC-S-009 detects http and https links inside text', () => {
    expect(linkify('Slides: https://example.com/dsa/week3 and notes')).toEqual([
      { kind: 'text', text: 'Slides: ' },
      {
        kind: 'link',
        text: 'https://example.com/dsa/week3',
        href: 'https://example.com/dsa/week3',
      },
      { kind: 'text', text: ' and notes' },
    ]);
    expect(linkify('http://example.org')).toEqual([
      { kind: 'link', text: 'http://example.org', href: 'http://example.org' },
    ]);
  });

  it('SEC-S-009 a www. link gets https', () => {
    expect(linkify('See www.nitt.edu today')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', text: 'www.nitt.edu', href: 'https://www.nitt.edu' },
      { kind: 'text', text: ' today' },
    ]);
  });

  it('SEC-S-009 sentence punctuation after a link is not part of it', () => {
    expect(linkify('Form: https://example.com/form.')).toEqual([
      { kind: 'text', text: 'Form: ' },
      { kind: 'link', text: 'https://example.com/form', href: 'https://example.com/form' },
      { kind: 'text', text: '.' },
    ]);
    expect(linkify('(https://example.com/a)')).toEqual([
      { kind: 'text', text: '(' },
      { kind: 'link', text: 'https://example.com/a', href: 'https://example.com/a' },
      { kind: 'text', text: ')' },
    ]);
  });

  it('SEC-S-009 balanced brackets inside a link are kept', () => {
    expect(linkify('https://en.wikipedia.org/wiki/Heap_(data_structure)!')).toEqual([
      {
        kind: 'link',
        text: 'https://en.wikipedia.org/wiki/Heap_(data_structure)',
        href: 'https://en.wikipedia.org/wiki/Heap_(data_structure)',
      },
      { kind: 'text', text: '!' },
    ]);
  });

  it('SEC-S-009 never makes a link from other schemes', () => {
    for (const text of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox',
    ]) {
      expect(linkify(text)).toEqual([{ kind: 'text', text }]);
    }
  });

  it('SEC-S-009 markup stays text; only the bare URL inside it becomes a link', () => {
    const text = '<a href="https://evil.example" onclick="x()">x</a>';
    const segments = linkify(text);
    expect(segments.filter((segment) => segment.kind === 'link')).toEqual([
      { kind: 'link', text: 'https://evil.example', href: 'https://evil.example' },
    ]);
    expect(segments.map((segment) => segment.text).join('')).toBe(text);
  });

  it('SEC-S-009 a link with user info is not a link, so it cannot pose as another site', () => {
    expect(linkify('https://nitt.edu@evil.example/login')).toEqual([
      { kind: 'text', text: 'https://nitt.edu@evil.example/login' },
    ]);
  });

  it('SEC-S-009 keeps ports, queries and fragments, and accepts non-Latin hostnames', () => {
    expect(linkify('https://example.com:8443/a?b=1#c')).toEqual([
      {
        kind: 'link',
        text: 'https://example.com:8443/a?b=1#c',
        href: 'https://example.com:8443/a?b=1#c',
      },
    ]);
    expect(linkify('https://उदाहरण.भारत')).toEqual([
      { kind: 'link', text: 'https://उदाहरण.भारत', href: 'https://उदाहरण.भारत' },
    ]);
  });

  it('SEC-S-009 leaves hostnames without a dot, bare schemes and huge links as text', () => {
    expect(linkify('http://localhost:3000')).toEqual([
      { kind: 'text', text: 'http://localhost:3000' },
    ]);
    expect(linkify('https://')).toEqual([{ kind: 'text', text: 'https://' }]);
    expect(linkify('https://[::1')).toEqual([{ kind: 'text', text: 'https://[::1' }]);
    const huge = `https://example.com/${'a'.repeat(2100)}`;
    expect(linkify(huge)).toEqual([{ kind: 'text', text: huge }]);
  });

  it('SEC-S-009 keeps every character of the original text, in order', () => {
    const text = 'Two links: https://a.example/x, www.b.example; done.\nNext line';
    const segments = linkify(text);
    expect(segments.map((segment) => segment.text).join('')).toBe(text);
    expect(segments.filter((segment) => segment.kind === 'link')).toHaveLength(2);
  });

  it('SEC-S-009 stays fast on long input without links', () => {
    const started = Date.now();
    linkify('www.'.repeat(5000));
    linkify('https://'.repeat(5000));
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
