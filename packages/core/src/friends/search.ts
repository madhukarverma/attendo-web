// FRN-F-001: search by display name prefix (at least 2 characters, debounced 300 ms, at most 20
// results) or by exact friend code. The RPC does the matching; this decides what to send it.

import { isFriendCode, normaliseFriendCode } from './friend-code';

export const FRIEND_SEARCH = {
  /** Shortest name prefix that runs a search. */
  minChars: 2,
  /** Longest prefix sent: display names are at most 60 characters (6.1). */
  maxChars: 60,
  maxResults: 20,
  /** PERF-N-011. */
  debounceMs: 300,
} as const;

export interface FriendSearchQuery {
  /** Name prefix to match case-insensitively, after trimming and collapsing spaces. */
  namePrefix: string;
  /** Exact friend code to match, or null when the input can't be one. */
  friendCode: string | null;
}

/**
 * Reads the search box. Returns null when there's nothing to search yet (fewer than 2
 * characters), so the screen shows its hint instead of calling the RPC.
 *
 * Input that reads as a friend code once spaces and hyphens are dropped ("AB3 K7Q", or a name
 * such as "Rahul K") could be either, so both are sent and the RPC returns the union.
 */
export function parseFriendSearch(input: string): FriendSearchQuery | null {
  const prefix = Array.from(input.normalize('NFC').trim().replace(/\s+/g, ' '))
    .slice(0, FRIEND_SEARCH.maxChars)
    .join('')
    .trimEnd();
  if (Array.from(prefix).length < FRIEND_SEARCH.minChars) {
    return null;
  }
  const code = normaliseFriendCode(prefix);
  return { namePrefix: prefix, friendCode: isFriendCode(code) ? code : null };
}
