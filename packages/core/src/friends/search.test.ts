import { describe, expect, test } from 'vitest';
import { FRIEND_SEARCH, parseFriendSearch } from './search';

describe('FRN-F-001 friend search', () => {
  test('FRN-F-001 limits: 2 characters, 20 results, 300 ms debounce', () => {
    expect(FRIEND_SEARCH).toEqual({ minChars: 2, maxChars: 60, maxResults: 20, debounceMs: 300 });
  });

  test.each(['', ' ', 'a', '  a  ', '\n'])('FRN-F-001 %j is too short to search', (input) => {
    expect(parseFriendSearch(input)).toBeNull();
  });

  test('FRN-F-001 a name prefix is trimmed and its spaces collapsed', () => {
    expect(parseFriendSearch('  Ana   Ma ')).toEqual({ namePrefix: 'Ana Ma', friendCode: null });
  });

  test('FRN-F-001 two characters are enough', () => {
    expect(parseFriendSearch('Jo')).toEqual({ namePrefix: 'Jo', friendCode: null });
  });

  test('FRN-F-001 two Devanagari characters count as two, not by UTF-16 length', () => {
    expect(parseFriendSearch('रा')).toEqual({ namePrefix: 'रा', friendCode: null });
  });

  test('FRN-F-001 a code-shaped input searches both the name and the exact code', () => {
    expect(parseFriendSearch('ab3k7q')).toEqual({ namePrefix: 'ab3k7q', friendCode: 'AB3K7Q' });
  });

  test('FRN-F-001 a code typed with a space or hyphen still matches the code', () => {
    expect(parseFriendSearch('AB3-K7Q')?.friendCode).toBe('AB3K7Q');
    expect(parseFriendSearch('ab3 k7q')?.friendCode).toBe('AB3K7Q');
  });

  test('FRN-F-001 a name that reads as a code keeps the name search', () => {
    expect(parseFriendSearch('Rahul K')).toEqual({ namePrefix: 'Rahul K', friendCode: 'RAHULK' });
  });

  test('FRN-F-001 input that cannot be a code sends no code', () => {
    expect(parseFriendSearch('Priya')?.friendCode).toBeNull();
    expect(parseFriendSearch('OLIVIA')?.friendCode).toBeNull();
  });

  test('FRN-F-001 the prefix is cut to 60 characters, display names being at most 60', () => {
    const long = `${'a'.repeat(59)} bcdef`;
    expect(parseFriendSearch(long)?.namePrefix).toBe('a'.repeat(59));
    expect(parseFriendSearch('x'.repeat(80))?.namePrefix).toHaveLength(60);
  });

  test('FRN-F-001 the prefix is NFC-normalised so composed and decomposed input match', () => {
    const decomposed = 'Renée';
    expect(parseFriendSearch(decomposed)?.namePrefix).toBe('Renée');
  });
});
