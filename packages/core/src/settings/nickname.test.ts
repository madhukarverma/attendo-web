import { describe, expect, test } from 'vitest';
import { nickname } from './nickname';

describe('5.3 nickname (vectors verbatim)', () => {
  test.each([
    ['Alexandra Fernandes', 'Alex'],
    ['Ten Chars!', 'Ten Chars!'],
    ['Al Pacino Junior', 'Alpa'],
    ['12345678901', '1234'],
  ])('5.3 "%s" becomes "%s"', (name, expected) => {
    expect(nickname(name)).toBe(expected);
  });
});

describe('5.3 nickname rules', () => {
  test('5.3 the name is trimmed before it is measured', () => {
    expect(nickname('   Priya   ')).toBe('Priya');
  });

  test('5.3 a long name with fewer than 4 letters keeps the letters it has', () => {
    expect(nickname('Jo 123456789')).toBe('Jo');
  });

  test('5.3 lower-cases the letters and capitalises the first', () => {
    expect(nickname('MADHUKAR VERMA')).toBe('Madh');
  });

  test('5.3 works in other scripts, counting characters as a reader sees them', () => {
    // 3 + 1 + 3 + 1 + 2 = 10 characters: kept whole, although it is 20 code points.
    expect(nickname('प्रभांशु कुमार वर्मा')).toBe('प्रभांशु कुमार वर्मा');
    // Longer: the first 4 letters (प्र, भां, शु, कु), skipping the space.
    expect(nickname('प्रभांशु कुमार वर्मा जी')).toBe('प्रभांशुकु');
  });
});
