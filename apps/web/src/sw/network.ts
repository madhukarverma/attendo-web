import { inTime, isLate } from '../lib/in-time';

// The network, where a kept copy can stand in for it (spec 4.8, ADR-0036). On weak Wi-Fi a phone
// counts as connected while nothing gets through, and browsers let such a request hang for minutes.

/** 4.8: how long the network may take before a copy stands in. */
const PATIENCE_MS = 3_000;

/**
 * Once it has taken longer, a copy stands in at once for this long, or until an answer comes in
 * time. Else each page would cost the 3 seconds, and each pressed link twice as much.
 */
const SILENCE_MS = 30_000;

/**
 * Resolves to what the network answers; or, when that fails or doesn't come in time, to what
 * `standIn` finds. Where that is nothing, the network has all the time it needs.
 */
export type NetworkOr = (
  request: Request,
  standIn: () => Promise<Response | undefined>,
) => Promise<Response>;

export function createNetworkOr(): NetworkOr {
  let silentUntil = 0;
  /** When an answer last came in time. */
  let heardAt = 0;
  return async (request, standIn) => {
    const askedAt = performance.now();
    // In a silence it is asked all the same, to hear when that is over.
    const answer = fetch(request);
    const soon = inTime(answer, PATIENCE_MS).then(
      (response) => {
        heardAt = performance.now();
        silentUntil = 0;
        return response;
      },
      (error: unknown) => {
        // One request may be slow where a later one was answered: that is no silence.
        if (isLate(error) && heardAt <= askedAt) silentUntil = performance.now() + SILENCE_MS;
        return undefined;
      },
    );
    return (askedAt < silentUntil ? undefined : await soon) ?? (await standIn()) ?? answer;
  };
}
