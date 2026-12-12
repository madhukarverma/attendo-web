import { describe, expect, it, vi } from 'vitest';
import { TURNSTILE_TIMEOUT_MS, TURNSTILE_TOKEN_MAX, createTurnstileVerifier } from './turnstile';

function verifier(answer: () => Promise<Response>) {
  const fetchStub = vi.fn<typeof fetch>(answer);
  return { turnstile: createTurnstileVerifier('turnstile-secret', fetchStub), fetchStub };
}

describe('AUTH-F-002 Turnstile', () => {
  it('AUTH-F-002 posts the secret, token and IP to the fixed siteverify URL', async () => {
    const { turnstile, fetchStub } = verifier(() =>
      Promise.resolve(Response.json({ success: true })),
    );
    expect(await turnstile.verify('token-1', '203.0.113.7')).toBe(true);
    const [url, init] = fetchStub.mock.calls[0] ?? [];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const body = init?.body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({
      secret: 'turnstile-secret',
      response: 'token-1',
      remoteip: '203.0.113.7',
    });
    expect(TURNSTILE_TIMEOUT_MS).toBe(5_000);
  });

  it('AUTH-F-002 leaves the IP out when it is unknown', async () => {
    const { turnstile, fetchStub } = verifier(() =>
      Promise.resolve(Response.json({ success: true })),
    );
    await turnstile.verify('token-1', null);
    const body = fetchStub.mock.calls[0]?.[1]?.body as URLSearchParams;
    expect(body.has('remoteip')).toBe(false);
  });

  it('AUTH-F-002 fails closed on a refusal, an error, a timeout or an odd answer', async () => {
    const answers: (() => Promise<Response>)[] = [
      () => Promise.resolve(Response.json({ success: false, 'error-codes': ['invalid-input'] })),
      () => Promise.resolve(new Response('busy', { status: 503 })),
      () => Promise.reject(new DOMException('The operation timed out.', 'TimeoutError')),
      () => Promise.resolve(Response.json({ ok: true })),
      () => Promise.resolve(new Response('not json')),
    ];
    for (const answer of answers) {
      expect(await verifier(answer).turnstile.verify('token-1', null)).toBe(false);
    }
  });

  it('AUTH-F-002 refuses an empty or oversized token without asking Cloudflare', async () => {
    const { turnstile, fetchStub } = verifier(() =>
      Promise.resolve(Response.json({ success: true })),
    );
    expect(await turnstile.verify('', null)).toBe(false);
    expect(await turnstile.verify('x'.repeat(TURNSTILE_TOKEN_MAX + 1), null)).toBe(false);
    expect(fetchStub).not.toHaveBeenCalled();
  });
});
