// Spec 5.3: the short name used in greetings (HOME-F-001).
import { capitalise, graphemes, isLetter } from '../text/graphemes';

const KEEP_WHOLE_UP_TO = 10;
const NICKNAME_LENGTH = 4;

/**
 * Names of 10 characters or fewer are kept as they are (trimmed). Longer names become their first
 * 4 letters, skipping anything that isn't a letter (or the first 4 characters when there are no
 * letters), lower-cased with the first one capitalised.
 */
export function nickname(name: string): string {
  const trimmed = name.trim();
  const characters = graphemes(trimmed);
  if (characters.length <= KEEP_WHOLE_UP_TO) return trimmed;
  const letters = characters.filter(isLetter);
  const picked = (letters.length > 0 ? letters : characters).slice(0, NICKNAME_LENGTH);
  return capitalise(picked.join('').toLowerCase());
}
