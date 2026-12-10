import { describe, expect, test } from 'vitest';
import { isLab, shortName } from './short-name.ts';

describe('shortName', () => {
  test('5.2 builds initials from several words, skipping stop words', () => {
    expect(shortName({ name: 'Problem Solving and Programming', type: 'theory' })).toBe('PSP');
  });

  test('5.2 drops the word lab and appends " Lab" for a lab', () => {
    expect(shortName({ name: 'Operating Systems Lab', type: 'lab' })).toBe('OS Lab');
  });

  test('5.2 keeps the first 8 characters of a single word', () => {
    expect(shortName({ name: 'Compilers', type: 'theory' })).toBe('Compiler');
    expect(shortName({ name: 'DevOps', type: 'theory' })).toBe('DevOps');
  });

  test('5.2 the linked course short name wins', () => {
    expect(
      shortName({
        name: 'Problem Solving and Programming',
        type: 'theory',
        courseShortName: 'Python',
      }),
    ).toBe('Python');
  });

  test('5.2 a blank course short name falls back to the rule', () => {
    expect(shortName({ name: 'Data Science', type: 'theory', courseShortName: '  ' })).toBe('DS');
    expect(shortName({ name: 'Data Science', type: 'theory', courseShortName: null })).toBe('DS');
  });

  test('5.2 splits on hyphens and ignores extra spaces', () => {
    expect(shortName({ name: '  Object-oriented   Programming ', type: 'theory' })).toBe('OOP');
    expect(shortName({ name: 'Multi-core Programming', type: 'theory' })).toBe('MCP');
  });

  test('5.2 stop words are matched in any case', () => {
    expect(shortName({ name: 'Theory OF Computation USING Automata', type: 'theory' })).toBe('TCA');
  });

  test('5.2 keeps at most 5 initials', () => {
    expect(shortName({ name: 'One Two Three Four Five Six Seven', type: 'theory' })).toBe('OTTFF');
  });

  test('5.2 a name that contains the word lab is a lab even when typed as theory', () => {
    expect(shortName({ name: 'Problem Solving Lab using Python', type: 'theory' })).toBe('PSP Lab');
  });

  test('5.2 a single-word lab gets no suffix', () => {
    expect(shortName({ name: 'Lab', type: 'lab' })).toBe('Lab');
    expect(shortName({ name: 'Electronics', type: 'lab' })).toBe('Electron');
  });

  test('5.2 a name of only stop words falls back to its first word', () => {
    expect(shortName({ name: 'The Lab', type: 'lab' })).toBe('The');
  });

  test('5.2 an empty name gives an empty short name', () => {
    expect(shortName({ name: '  -  ', type: 'theory' })).toBe('');
  });

  test('5.2 never cuts a character in half', () => {
    expect(shortName({ name: 'Ωmegaβetaγ', type: 'theory' })).toBe('Ωmegaβet');
    expect(shortName({ name: '𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀', type: 'theory' })).toBe('𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ');
  });
});

describe('isLab', () => {
  test('5.2 the course type lab is a lab', () => {
    expect(isLab({ name: 'Business Communication', type: 'lab' })).toBe(true);
  });

  test('5.2 the word lab in the name makes a lab, in any case', () => {
    expect(isLab({ name: 'DBMS LAB', type: 'theory' })).toBe(true);
    expect(isLab({ name: 'Python-lab', type: 'other' })).toBe(true);
  });

  test('5.2 lab inside another word is not a lab', () => {
    expect(isLab({ name: 'Laboratory Safety', type: 'theory' })).toBe(false);
    expect(isLab({ name: 'Syllabus Design', type: 'theory' })).toBe(false);
  });
});
