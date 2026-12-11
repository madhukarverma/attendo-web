import type messages from '../../../messages/en.json';

// Types every message key, so a missing or misspelt key fails the type check (spec 4.7).
declare module 'next-intl' {
  interface AppConfig {
    Locale: 'en-IN';
    Messages: typeof messages;
  }
}
