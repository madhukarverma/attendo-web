// Spec 5.2: subject short names, and whether a subject is a lab.
import { graphemes, isLetterOrDigit } from '../text/graphemes';

const STOP_WORDS = new Set(['and', 'of', 'using', 'for', 'the', 'in', 'to', 'with']);
const ONE_WORD_LENGTH = 8;
const MAX_INITIALS = 5;

export interface ShortNameInput {
  name: string;
  /** The linked course's `short_name`, when there is a linked course. */
  courseShortName?: string | null;
  /** The linked course's `type` (6.2). */
  courseType?: 'theory' | 'lab' | 'elective' | 'other' | null;
  /** The subject's own `type` (6.4), for subjects without a course. */
  subjectType?: 'theory' | 'lab' | 'other' | null;
}

function words(name: string): string[] {
  return name.split(/[\s-]+/u).filter((word) => word.length > 0);
}

/** A word compared without case or punctuation, so "Lab," and "(Lab)" both read as "lab". */
function bare(word: string): string {
  return word.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
}

function firstCharacters(word: string, count: number): string {
  return graphemes(word).slice(0, count).join('');
}

/** The course type is lab (or the subject's own type, without a course), or the name has the word "lab". */
export function isLab(input: ShortNameInput): boolean {
  if (input.courseType === 'lab' || input.subjectType === 'lab') return true;
  return words(input.name).some((word) => bare(word) === 'lab');
}

/**
 * 1. The linked course's short name, when it has one.
 * 2. One word: its first 8 characters.
 * 3. Several words: the initials of the words left after dropping the stop words and "lab", at
 *    most 5, upper-cased, plus " Lab" for a lab. A word's initial is its first letter or digit.
 *    If every word is dropped, the one-word rule applies to the first word.
 */
export function shortName(input: ShortNameInput): string {
  const own = input.courseShortName?.trim();
  if (own) return own;

  const [first, ...rest] = words(input.name);
  if (first === undefined) return '';
  if (rest.length === 0) return firstCharacters(first, ONE_WORD_LENGTH);

  const initials = [first, ...rest]
    .filter((word) => !STOP_WORDS.has(bare(word)) && bare(word) !== 'lab')
    .map((word) => graphemes(word).find(isLetterOrDigit))
    .filter((initial) => initial !== undefined)
    .slice(0, MAX_INITIALS)
    .join('')
    .toUpperCase();

  if (initials === '') return firstCharacters(first, ONE_WORD_LENGTH);
  return isLab(input) ? `${initials} Lab` : initials;
}
