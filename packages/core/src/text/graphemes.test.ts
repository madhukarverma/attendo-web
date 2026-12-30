import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.spyOn(Intl, 'Segmenter');
let graphemes: (text: string) => string[];

beforeEach(async () => {
  vi.resetModules();
  create.mockClear();
  ({ graphemes } = await import('./graphemes'));
});

describe('graphemes', () => {
  it('HOME-F-001 splits a name into what a reader sees as its characters', () => {
    expect(graphemes('Asha R.')).toEqual(['A', 's', 'h', 'a', ' ', 'R', '.']);
    expect(graphemes('')).toEqual([]);
    expect(graphemes('प्रभांशु')).toEqual(['प्र', 'भां', 'शु']);
    // The same name in one code point for each letter, and with the accent on its own.
    expect(graphemes('Zoë')).toEqual(['Z', 'o', 'ë']);
    expect(graphemes('Zoe\u0308')).toEqual(['Z', 'o', 'e\u0308']);
    expect(graphemes('a\r\nb')).toEqual(['a', '\r\n', 'b']);
  });

  it('PERF-N-001 sets the browser’s segmenter up once, and only for a name that needs it', () => {
    graphemes('Object Oriented Programming');
    expect(create).not.toHaveBeenCalled();
    graphemes('José');
    graphemes('प्रभांशु');
    expect(create).toHaveBeenCalledTimes(1);
  });
});
