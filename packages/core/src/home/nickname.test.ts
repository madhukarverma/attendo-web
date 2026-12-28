import { describe, expect, test } from 'vitest';
import { initial, nickname } from './nickname';

describe('5.3 the nickname', () => {
  test.each([
    ['Alexandra Fernandes', 'Alex'],
    ['Ten Chars!', 'Ten Chars!'],
    ['Al Pacino Junior', 'Alpa'],
    ['12345678901', '1234'],
  ])('5.3 "%s" becomes "%s" (the spec\'s vectors)', (name, expected) => {
    expect(nickname(name)).toBe(expected);
  });

  test('5.3 a name is trimmed before it is counted', () => {
    expect(nickname('   Priya   ')).toBe('Priya');
    expect(nickname(' Ten Chars! ')).toBe('Ten Chars!');
  });

  test('5.3 a long name with fewer than 4 letters keeps those it has', () => {
    expect(nickname('Jo 123456789')).toBe('Jo');
  });

  test('5.3 only the first letter is in upper case', () => {
    expect(nickname('ALEXANDRA FERNANDES')).toBe('Alex');
    expect(nickname('alexandra fernandes')).toBe('Alex');
  });

  test('5.3 characters are counted and cut as a reader sees them, in any script', () => {
    // 10 characters, of 20 code points.
    expect(nickname('प्रभांशु कुमार वर्मा')).toBe('प्रभांशु कुमार वर्मा');
    expect(nickname('प्रभांशु कुमार वर्मा जी')).toBe('प्रभांशुकु');
  });
});

describe('HOME-F-001 the letter on the avatar', () => {
  test.each([
    ['Asha Verma', 'A'],
    ['  priya', 'P'],
    // The nickname starts with the same one.
    ['.Vik Alexander', 'V'],
    ['प्रभांशु कुमार', 'प्र'],
    // Without a letter, whatever it starts with.
    ['42', '4'],
  ])('HOME-F-001 "%s" is shown as "%s"', (name, expected) => {
    expect(initial(name)).toBe(expected);
  });
});
