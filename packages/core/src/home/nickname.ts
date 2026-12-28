// The short forms of a name (HOME-F-001): the nickname (spec 5.3), which Home greets with, and the
// letter on the avatar.
import { graphemes, isLetter } from '../text/graphemes';

const WHOLE_UP_TO = 10;
const SHORT_LENGTH = 4;

/**
 * A name of up to 10 characters stays whole. A longer one becomes its first 4 letters, or its
 * first 4 characters when it has no letter: the first in upper case, the others in lower case.
 */
export function nickname(name: string): string {
  const characters = graphemes(name.trim());
  if (characters.length <= WHOLE_UP_TO) return characters.join('');
  const letters = characters.filter(isLetter);
  const [first = '', ...rest] = (letters.length > 0 ? letters : characters).slice(0, SHORT_LENGTH);
  return first.toUpperCase() + rest.join('').toLowerCase();
}

/** What stands for the student on their avatar: the first letter of their name, in upper case. */
export function initial(name: string): string {
  const characters = graphemes(name.trim());
  return (characters.find(isLetter) ?? characters[0] ?? '').toUpperCase();
}
