import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { PWNED_TIMEOUT_MS, createPwnedPasswordsChecker } from './pwned-passwords';

const password = 'correct horse battery staple';
const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
const prefix = hash.slice(0, 5);
const suffix = hash.slice(5);

function checker(answer: () => Promise<Response>) {
  const fetchStub = vi.fn<typeof fetch>(answer);
  return { breaches: createPwnedPasswordsChecker(fetchStub), fetchStub };
}

const range =
  (...lines: string[]) =>
  () =>
    Promise.resolve(new Response(lines.join('\r\n')));

describe('AUTH-F-001 leaked-password check (decision D1)', () => {
  it('AUTH-F-001 sends only the first 5 hash characters, with padding', async () => {
    const { breaches, fetchStub } = checker(range('0000000000000000000000000000000000A:0'));
    expect(await breaches.isBreached(password)).toBe(false);
    const [url, init] = fetchStub.mock.calls[0] ?? [];
    expect(url).toBe(`https://api.pwnedpasswords.com/range/${prefix}`);
    expect(init?.headers).toEqual({ 'Add-Padding': 'true' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(PWNED_TIMEOUT_MS).toBe(2_000);
  });

  it('AUTH-F-001 a suffix with a count is breached; a padding line with 0 is not', async () => {
    expect(await checker(range('ABC:1', `${suffix}:52`)).breaches.isBreached(password)).toBe(true);
    expect(await checker(range(`${suffix}:0`)).breaches.isBreached(password)).toBe(false);
  });

  it('AUTH-F-001 unknown (null) when the API errors or does not answer in time', async () => {
    const answers: (() => Promise<Response>)[] = [
      () => Promise.resolve(new Response('', { status: 429 })),
      () => Promise.reject(new DOMException('The operation timed out.', 'TimeoutError')),
    ];
    for (const answer of answers) {
      expect(await checker(answer).breaches.isBreached(password)).toBeNull();
    }
  });
});
