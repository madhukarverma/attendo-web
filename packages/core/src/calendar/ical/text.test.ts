import { describe, expect, it } from 'vitest';
import { escapeText, foldLine } from './text';

function octets(line: string): number {
  let sum = 0;
  for (const char of line) {
    const cp = char.codePointAt(0) ?? 0;
    sum += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return sum;
}

describe('CAL-F-010 RFC 5545 text', () => {
  it('CAL-F-010 escapes backslashes, semicolons, commas and newlines', () => {
    expect(escapeText('a\\b; c, d\ne\r\nf\rg')).toBe('a\\\\b\\; c\\, d\\ne\\nf\\ng');
  });

  it('CAL-F-010 leaves short lines alone', () => {
    expect(foldLine('SUMMARY:DSA')).toBe('SUMMARY:DSA');
    expect(foldLine('X'.repeat(75))).toBe('X'.repeat(75));
  });

  it('CAL-F-010 folds at 75 octets without splitting a character', () => {
    const long = `SUMMARY:${'Attendo · पाठ्यक्रम 😀 '.repeat(8)}`;
    const folded = foldLine(long);
    const physical = folded.split('\r\n');
    expect(physical.length).toBeGreaterThan(1);
    for (const line of physical) expect(octets(line)).toBeLessThanOrEqual(75);
    for (const line of physical.slice(1)) expect(line.startsWith(' ')).toBe(true);
    expect(physical.map((line, i) => (i === 0 ? line : line.slice(1))).join('')).toBe(long);
  });
});
