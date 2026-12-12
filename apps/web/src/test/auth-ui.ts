// Helpers for the auth components' tests: the real copy (through the intl stand-in, which each
// test file mocks next-intl/server with) and a stand-in Turnstile that hands out a token.
import { vi } from 'vitest';
import { consentCopy, fieldsCopy } from '../features/auth/components/copy-server';
import type { TurnstileApi } from '../features/auth/components/turnstile';

export async function authCopy() {
  return { fields: await fieldsCopy(), consent: await consentCopy() };
}

/** Puts a fake `window.turnstile` in place: render passes `token` to the callback at once. */
export function fakeTurnstile(token: string | null = 'turnstile-test-token') {
  const api = {
    render: vi.fn<TurnstileApi['render']>((_container, options) => {
      if (token !== null) options.callback(token);
      return 'widget-1';
    }),
    reset: vi.fn<TurnstileApi['reset']>(),
    remove: vi.fn<TurnstileApi['remove']>(),
  };
  window.turnstile = api;
  return api;
}
