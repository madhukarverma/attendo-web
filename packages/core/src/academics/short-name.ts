// Spec 5.2: subject short names and the lab test.
import { codePointPrefix } from '../text.ts';
import type { CourseType } from './types.ts';

const STOP_WORDS = new Set(['and', 'of', 'using', 'for', 'the', 'in', 'to', 'with']);
const MAX_INITIALS = 5;
const ONE_WORD_LENGTH = 8;

/** True when the course type is lab, or the name contains the word "lab" (any case). */
export function isLab({ name, type }: { name: string; type: CourseType }): boolean {
  return type === 'lab' || /\blab\b/i.test(name);
}

/**
 * The short name shown on subject rows (spec 5.2).
 * 1. The linked course's `short_name` wins.
 * 2. One word: its first 8 characters.
 * 3. Several words: drop stop words and "lab", take up to 5 initials in upper case, and append
 *    " Lab" for a lab. If only stop words are left, the first word is used as in rule 2.
 */
export function shortName({
  name,
  type,
  courseShortName = null,
}: {
  name: string;
  type: CourseType;
  courseShortName?: string | null;
}): string {
  const linked = courseShortName?.trim();
  if (linked) return linked;

  const words = name.split(/[\s-]+/).filter((word) => word.length > 0);
  const [first] = words;
  if (first === undefined) return '';
  if (words.length === 1) return codePointPrefix(first, ONE_WORD_LENGTH);

  const kept = words.filter((word) => {
    const lower = word.toLowerCase();
    return !STOP_WORDS.has(lower) && lower !== 'lab';
  });
  if (kept.length === 0) return codePointPrefix(first, ONE_WORD_LENGTH);

  const initials = kept
    .slice(0, MAX_INITIALS)
    .map((word) => codePointPrefix(word, 1).toUpperCase())
    .join('');
  return isLab({ name, type }) ? `${initials} Lab` : initials;
}
