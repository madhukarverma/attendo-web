import { describe, expect, test } from 'vitest';
import { guardCsvCell, unguardCsvCell } from './csv-guard';

describe('SEC-S-016 CSV formula injection', () => {
  test.each([
    ['=SUM(A1:A9)', "'=SUM(A1:A9)"],
    ['+91 98765 43210', "'+91 98765 43210"],
    ['-revise unit 2', "'-revise unit 2"],
    ['@everyone', "'@everyone"],
    ['\tindented', "'\tindented"],
    ['\rcarriage', "'\rcarriage"],
    ['=HYPERLINK("http://evil.example","x")', '\'=HYPERLINK("http://evil.example","x")'],
  ])('SEC-S-016 %j is prefixed with a quote', (value, expected) => {
    expect(guardCsvCell(value)).toBe(expected);
  });

  test.each(['DSA', '', '75%', 'a=b', "'quoted", "it's", ' =padded'])(
    'SEC-S-016 %j is left alone',
    (value) => {
      expect(guardCsvCell(value)).toBe(value);
    },
  );

  test('SEC-S-016 a value that already starts with a quote before a trigger gets one more', () => {
    expect(guardCsvCell("'=x")).toBe("''=x");
    expect(unguardCsvCell("''=x")).toBe("'=x");
  });

  test('DATA-F-002 the import removes the prefix again', () => {
    expect(unguardCsvCell("'=SUM(A1:A9)")).toBe('=SUM(A1:A9)');
    expect(unguardCsvCell("'hello")).toBe("'hello");
    expect(unguardCsvCell('plain')).toBe('plain');
  });

  test('SEC-S-016 export then import gives back every value, and no guarded cell starts with a trigger', () => {
    const alphabet = ["'", '=', '+', '-', '@', '\t', '\r', 'a', ' ', '1'];
    let seed = 7;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed;
    };
    for (let i = 0; i < 5000; i += 1) {
      const length = next() % 6;
      const value = Array.from({ length }, () => alphabet[next() % alphabet.length]).join('');
      const guarded = guardCsvCell(value);
      expect(unguardCsvCell(guarded)).toBe(value);
      expect(guarded).not.toMatch(/^[=+\-@\t\r]/);
    }
  });
});
