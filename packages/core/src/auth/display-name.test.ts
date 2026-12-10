import { describe, expect, test } from 'vitest';
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  checkDisplayName,
  normaliseDisplayName,
} from './display-name.ts';

describe('normaliseDisplayName', () => {
  test('AUTH-F-002 trims and collapses whitespace', () => {
    expect(normaliseDisplayName('  Priya \t  Raman\n')).toBe('Priya Raman');
  });
});

describe('checkDisplayName', () => {
  test('AUTH-F-002 accepts 2 to 60 characters', () => {
    expect(DISPLAY_NAME_MIN_LENGTH).toBe(2);
    expect(DISPLAY_NAME_MAX_LENGTH).toBe(60);
    expect(checkDisplayName('Al')).toEqual([]);
    expect(checkDisplayName('x'.repeat(60))).toEqual([]);
  });

  test('AUTH-F-002 refuses names that are too short or too long after trimming', () => {
    expect(checkDisplayName('  A  ')).toEqual(['too_short']);
    expect(checkDisplayName('')).toEqual(['too_short']);
    expect(checkDisplayName('x'.repeat(61))).toEqual(['too_long']);
  });

  test('AUTH-F-002 counts characters like Postgres char_length', () => {
    expect(checkDisplayName('அ'.repeat(60))).toEqual([]);
    expect(checkDisplayName('😀'.repeat(60))).toEqual([]);
    expect(checkDisplayName('😀')).toEqual(['too_short']);
  });

  test('AUTH-F-002 refuses control characters', () => {
    expect(checkDisplayName('Priya\u0000')).toEqual(['invalid_characters']);
    expect(checkDisplayName('Ravi\u007f Kumar')).toEqual(['invalid_characters']);
    expect(checkDisplayName('Ann\tLee')).toEqual([]);
  });
});
