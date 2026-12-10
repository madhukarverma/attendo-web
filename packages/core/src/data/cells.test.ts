import { describe, expect, test } from 'vitest';
import type { ColumnKind } from './catalogue';
import { canonicalCell, decodeCell, encodeCell } from './cells';

const U = '0190f3a0-0000-7000-8000-00000000000a';

describe('DATA-F-001 writing cells', () => {
  test.each<[ColumnKind, unknown, string]>([
    ['text', null, ''],
    ['text', undefined, ''],
    ['text', 'DSA', 'DSA'],
    ['text', '=1+1', "'=1+1"],
    ['integer', 75, '75'],
    ['integer', -3, "'-3"],
    ['decimal', 3.5, '3.5'],
    ['decimal', '3.50', '3.50'],
    ['boolean', true, 'true'],
    ['boolean', false, 'false'],
    ['uuid', U, U],
    ['json', { quiet_hours: { enabled: true } }, '{"quiet_hours":{"enabled":true}}'],
    ['json', 'plain', '"plain"'],
    ['integer_list', [1, 3, 5], '[1,3,5]'],
    ['text', { odd: true }, '{"odd":true}'],
  ])('DATA-F-001 %s %j is written as %j', (kind, value, expected) => {
    expect(encodeCell(kind, value)).toBe(expected);
  });
});

describe('DATA-F-002 reading cells', () => {
  test.each<[ColumnKind, string, unknown]>([
    ['text', '', null],
    ['text', 'DSA', 'DSA'],
    ['text', "'=1+1", '=1+1'],
    ['uuid', U.toUpperCase(), U],
    ['integer', '75', 75],
    ['integer', "'-3", -3],
    ['decimal', '3.50', 3.5],
    ['decimal', '-0.5', -0.5],
    ['boolean', 'true', true],
    ['boolean', 'false', false],
    ['date', '2026-09-15', '2026-09-15'],
    ['date', '2028-02-29', '2028-02-29'],
    ['time', '09:00', '09:00:00'],
    ['time', '23:59:59', '23:59:59'],
    ['time', '09:00:00.5', '09:00:00'],
    ['timestamp', '2026-09-15T09:00:00+05:30', '2026-09-15T03:30:00.000Z'],
    ['timestamp', '2026-09-15 03:30:00.123456+00', '2026-09-15T03:30:00.123Z'],
    ['timestamp', '2026-09-15T03:30:00Z', '2026-09-15T03:30:00.000Z'],
    ['json', '{"a":[1]}', { a: [1] }],
    ['integer_list', '[1,3,5]', [1, 3, 5]],
    ['integer_list', '[]', []],
  ])('DATA-F-002 %s %j reads as %j', (kind, cell, expected) => {
    expect(decodeCell(kind, cell)).toEqual({ ok: true, value: expected });
  });

  test.each<[ColumnKind, string]>([
    ['uuid', 'not-a-uuid'],
    ['integer', '7.5'],
    ['integer', '99999999999999999999'],
    ['integer', 'seven'],
    ['decimal', '1e3'],
    ['decimal', '3,5'],
    ['boolean', 'yes'],
    ['boolean', 'TRUE'],
    ['date', '2026-02-30'],
    ['date', '2027-02-29'],
    ['date', '15/09/2026'],
    ['time', '24:00'],
    ['time', '9:00'],
    ['timestamp', '2026-09-15'],
    ['timestamp', '2026-13-45T00:00:00Z'],
    ['timestamp', '2026-09-15T03:30:00'],
    ['json', '{nope'],
    ['integer_list', '[1,"2"]'],
    ['integer_list', '{"a":1}'],
    ['integer_list', '[1.5]'],
  ])('DATA-F-002 %s %j is refused', (kind, cell) => {
    expect(decodeCell(kind, cell)).toEqual({ ok: false });
  });

  test('DATA-F-002 every written value reads back the same', () => {
    const samples: [ColumnKind, unknown][] = [
      ['text', '-starts with a dash'],
      ['text', "'already quoted"],
      ['integer', -12],
      ['decimal', 92.25],
      ['boolean', false],
      ['json', { order: ['attendance'], hidden: [] }],
      ['integer_list', [0, 6]],
    ];
    for (const [kind, value] of samples) {
      expect(decodeCell(kind, encodeCell(kind, value))).toEqual({ ok: true, value });
    }
  });
});

describe('DATA-F-002 comparing cells', () => {
  test('DATA-F-002 equal values compare equal whatever their written form', () => {
    expect(canonicalCell('decimal', '3.50')).toBe(canonicalCell('decimal', 3.5));
    expect(canonicalCell('time', '09:00')).toBe(canonicalCell('time', '09:00:00'));
    expect(canonicalCell('timestamp', '2026-09-15T09:00:00+05:30')).toBe(
      canonicalCell('timestamp', '2026-09-15T03:30:00.000Z'),
    );
    expect(canonicalCell('uuid', U.toUpperCase())).toBe(canonicalCell('uuid', U));
  });

  test('DATA-F-002 a value that cannot be read compares by its text', () => {
    expect(canonicalCell('date', 'someday')).toBe('someday');
    expect(canonicalCell('text', null)).toBe('');
  });
});
