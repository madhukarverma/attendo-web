import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { siteAnswers } from './site-answers';

// 4.4.9: signing out needs a site that answers. e2e/offline.spec.ts tries it on a dead connection.

const network = vi.fn<typeof fetch>();
let onLine = true;

beforeEach(() => {
  onLine = true;
  vi.stubGlobal('fetch', network);
  vi.stubGlobal('navigator', {
    get onLine() {
      return onLine;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  network.mockReset();
});

describe('4.4.9 whether the site can be reached', () => {
  it('4.4.9 any answer says so, an error too', async () => {
    const limit = vi.spyOn(AbortSignal, 'timeout');
    network.mockResolvedValue(new Response(null, { status: 503 }));
    expect(await siteAnswers()).toBe(true);
    expect(network).toHaveBeenCalledExactlyOnceWith('/robots.txt', {
      method: 'HEAD',
      cache: 'no-store',
      signal: limit.mock.results[0]?.value as AbortSignal,
    });
    expect(limit).toHaveBeenCalledExactlyOnceWith(10_000);
  });

  it('4.4.9 no answer in time says that it can’t, and so does the device itself', async () => {
    network.mockRejectedValue(new DOMException('signal timed out', 'TimeoutError'));
    expect(await siteAnswers()).toBe(false);
    network.mockClear();
    onLine = false;
    expect(await siteAnswers()).toBe(false);
    expect(network).not.toHaveBeenCalled();
  });
});
