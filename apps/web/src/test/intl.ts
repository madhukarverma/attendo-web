// Stands in for `next-intl/server` in component tests: getTranslations reads messages/en.json
// through next-intl's own translator, and getMessages hands over the same file, so the copy under
// test is the real copy.
//   vi.mock('next-intl/server', () => import('../../../test/intl'));
import { createTranslator } from 'next-intl';
import messages from '../../messages/en.json';

export function getTranslations(namespace?: string) {
  // The namespace is checked by the screens' own types; here any key of en.json goes.
  return Promise.resolve(
    createTranslator({ locale: 'en-IN', messages, namespace: namespace as never }),
  );
}

export function getMessages() {
  return Promise.resolve(messages);
}
