import { describe, expect, test } from 'vitest';
import { isLab, shortName } from './short-name';

describe('5.2 short names (vectors verbatim)', () => {
  test('5.2 "Problem Solving and Programming" with no short name is "PSP"', () => {
    expect(shortName({ name: 'Problem Solving and Programming', courseShortName: null })).toBe(
      'PSP',
    );
  });

  test('5.2 "Operating Systems Lab" is "OS Lab"', () => {
    expect(shortName({ name: 'Operating Systems Lab' })).toBe('OS Lab');
  });

  test('5.2 "Compilers" is "Compiler"', () => {
    expect(shortName({ name: 'Compilers' })).toBe('Compiler');
  });
});

describe('5.2 short name rules', () => {
  test('5.2 the linked course short name wins', () => {
    expect(shortName({ name: 'Problem Solving and Programming', courseShortName: 'Python' })).toBe(
      'Python',
    );
  });

  test('5.2 a blank course short name falls back to the rules', () => {
    expect(shortName({ name: 'Operating Systems', courseShortName: '  ' })).toBe('OS');
  });

  test('5.2 one word keeps its first 8 characters and never gets " Lab"', () => {
    expect(shortName({ name: 'Mathematics', courseType: 'lab' })).toBe('Mathemat');
    expect(shortName({ name: '  Lab  ' })).toBe('Lab');
  });

  test('5.2 hyphens split words like spaces', () => {
    expect(shortName({ name: 'Object-oriented Programming' })).toBe('OOP');
  });

  test('5.2 stop words and "lab" are dropped, case-insensitively', () => {
    expect(shortName({ name: 'Data Structures LAB Using C' })).toBe('DSC Lab');
    expect(shortName({ name: 'Mathematical Foundations OF Computer Applications' })).toBe('MFCA');
  });

  test('5.2 keeps at most 5 initials', () => {
    expect(shortName({ name: 'One Two Three Four Five Six Seven' })).toBe('OTTFF');
  });

  test('5.2 a lab by course type gets " Lab" even without the word', () => {
    expect(shortName({ name: 'Business Communication', courseType: 'lab' })).toBe('BC Lab');
  });

  test('5.2 an initial is the first letter or digit, skipping punctuation', () => {
    expect(shortName({ name: 'Data Structures (Advanced)' })).toBe('DSA');
    expect(shortName({ name: 'C++ Programming' })).toBe('CP');
    expect(shortName({ name: 'Web 2.0 Design' })).toBe('W2D');
  });

  test('5.2 a word with no letter or digit gives no initial', () => {
    expect(shortName({ name: 'Theory & Practice' })).toBe('TP');
  });

  test('5.2 if every word is dropped, the first word is cut to 8 characters', () => {
    expect(shortName({ name: 'The Lab' })).toBe('The');
  });

  test('5.2 an empty name has an empty short name', () => {
    expect(shortName({ name: '   ' })).toBe('');
  });

  test('5.2 counts characters as a reader sees them', () => {
    expect(shortName({ name: 'प्रोग्रामिंग' })).toBe('प्रोग्रामिंग');
  });
});

describe('5.2 isLab', () => {
  test('5.2 the course type is lab', () => {
    expect(isLab({ name: 'Business Communication', courseType: 'lab' })).toBe(true);
  });

  test('5.2 the subject type is lab, for subjects without a course', () => {
    expect(isLab({ name: 'Physics Practical', subjectType: 'lab' })).toBe(true);
  });

  test('5.2 the name contains the word "lab", in any case', () => {
    expect(isLab({ name: 'DBMS lab' })).toBe(true);
    expect(isLab({ name: 'Networks (LAB)' })).toBe(true);
  });

  test('5.2 a word that only starts with "lab" does not count', () => {
    expect(isLab({ name: 'Laboratory Safety', courseType: 'theory' })).toBe(false);
  });
});
