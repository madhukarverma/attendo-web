import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../test/later';
import { createNetworkOr, type NetworkOr } from './network';

// 4.8 on a connection that is up but dead: how long the worker waits for the network where a kept
// copy can stand in. e2e/offline.spec.ts presses tabs on one.

const network = vi.fn<(request: Request) => Promise<Response>>();
const COPY = new Response('kept');
const copy = () => Promise.resolve<Response | undefined>(COPY);
const request = {} as Request;
const silence = () => new Promise<never>(() => undefined);

let networkOr: NetworkOr;
/** What a request comes to, once `ms` have gone by. */
async function after(ms: number, standIn = copy): Promise<Response | 'nothing yet'> {
  const answer = Promise.race([
    networkOr(request, standIn),
    new Promise<'nothing yet'>((resolve) => setTimeout(resolve, ms, 'nothing yet')),
  ]);
  await vi.advanceTimersByTimeAsync(ms);
  return answer;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', network);
  networkOr = createNetworkOr();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  network.mockReset();
});

describe('4.8 the network, where a kept copy can stand in', () => {
  it('4.8 has 3 seconds to answer, then the copy stands in', async () => {
    const fresh = new Response('fresh');
    network.mockResolvedValueOnce(fresh);
    expect(await after(0)).toBe(fresh);
    network.mockImplementation(silence);
    expect(await after(2_999)).toBe('nothing yet');
    networkOr = createNetworkOr();
    expect(await after(3_001)).toBe(COPY);
  });

  it('4.8 the copy stands in at once for one that fails, and the next request is waited for', async () => {
    network.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await after(0)).toBe(COPY);
    network.mockImplementation(silence);
    expect(await after(2_000)).toBe('nothing yet');
  });

  it('4.8 after a silence nothing waits, for half a minute from the last one', async () => {
    network.mockImplementation(silence);
    await after(3_001);
    expect(await after(0)).toBe(COPY);
    await vi.advanceTimersByTimeAsync(29_000);
    expect(await after(0)).toBe(COPY);
    // It was asked then too, and was silent again.
    await vi.advanceTimersByTimeAsync(32_000);
    expect(await after(0)).toBe(COPY);
    await vi.advanceTimersByTimeAsync(33_001);
    expect(await after(0)).toBe('nothing yet');
  });

  it('4.8 an answer in time ends the silence, and one that is late does not', async () => {
    network.mockImplementation(silence);
    await after(3_001);
    const slow = later<Response>();
    network.mockReturnValueOnce(slow.promise);
    expect(await after(0)).toBe(COPY);
    await vi.advanceTimersByTimeAsync(4_000);
    slow.settle(new Response());
    expect(await after(0)).toBe(COPY);

    network.mockResolvedValueOnce(new Response());
    expect(await after(0)).toBe(COPY);
    expect(await after(0)).toBe('nothing yet');
  });

  it('4.8 one slow answer is no silence where a later request was answered', async () => {
    network.mockImplementationOnce(silence);
    const slow = networkOr(request, copy);
    await vi.advanceTimersByTimeAsync(1_000);
    network.mockResolvedValueOnce(new Response());
    await after(0);
    await vi.advanceTimersByTimeAsync(2_001);
    expect(await slow).toBe(COPY);
    network.mockImplementationOnce(silence);
    expect(await after(0)).toBe('nothing yet');
  });

  it('4.8 without a copy it has all the time it needs, and its failure is the answer', async () => {
    const none = () => Promise.resolve(undefined);
    const slow = later<Response>();
    network.mockReturnValueOnce(slow.promise);
    const answer = networkOr(request, none);
    await vi.advanceTimersByTimeAsync(20_000);
    const fresh = new Response('fresh');
    slow.settle(fresh);
    expect(await answer).toBe(fresh);
    network.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(networkOr(request, none)).rejects.toThrow('Failed to fetch');
  });
});
