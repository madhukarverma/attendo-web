// FRN-F-002 and FRN-F-005: the rules `send_friend_request` and `respond_friend_request` apply.
// The RPCs (Stage 8 TG5) run the same checks in SQL, in the same order, and their pgTAP tests use
// the vectors in requests.test.ts. Keep the two in step.

export const FRIEND_REQUEST_LIMITS = {
  /** Pending requests one person may have sent and not had answered. */
  maxPendingOutgoing: 20,
  /** Requests one person may send in the rolling window (SEC-S-018). */
  maxSendsPerWindow: 30,
  windowHours: 24,
} as const;

/**
 * Error codes (spec 17). FRN-804 is added by the Stage 8 plan (clarification c): FRN-802 says
 * "Try tomorrow", which is wrong for the pending limit.
 */
export const FRIEND_ERRORS = {
  notFound: 'FRN-801',
  tooManyToday: 'FRN-802',
  notAllowed: 'FRN-803',
  tooManyPending: 'FRN-804',
} as const;

export type FriendErrorCode = (typeof FRIEND_ERRORS)[keyof typeof FRIEND_ERRORS];

/** What the RPC knows about the sender and the target when it decides. */
export interface SendRequestFacts {
  senderId: string;
  /**
   * The target, or null when no visible student matched: the ID is unknown, or the profile is
   * hidden because its deletion is scheduled (DATA-F-003).
   */
  target: {
    id: string;
    sameInstitution: boolean;
    /** Either person has blocked the other (FRN-F-005). */
    blocked: boolean;
  } | null;
  alreadyFriends: boolean;
  /** The sender already has a pending request to the target. */
  outgoingPending: boolean;
  /** The target has a pending request to the sender. */
  incomingPending: boolean;
  pendingOutgoingCount: number;
  /** Requests the sender sent in the last `windowHours`, cancelled or answered ones included. */
  sentInWindow: number;
}

export type SendRequestOutcome =
  | { kind: 'sent' }
  /** The target had already sent one: it's accepted and the two are now friends. */
  | { kind: 'accepted' }
  | { kind: 'already_friends' }
  /** A repeat of a request that's still pending: nothing changes (idempotent). */
  | { kind: 'already_sent' }
  | { kind: 'refused'; code: FriendErrorCode };

/**
 * Decides what sending a request does. The order matters:
 * - who the target is comes first, so the limits never reveal anything about a hidden profile;
 * - accepting an incoming request isn't a new request, so the limits don't apply to it.
 */
export function decideSendRequest(facts: SendRequestFacts): SendRequestOutcome {
  const { target } = facts;
  if (target === null) {
    return { kind: 'refused', code: FRIEND_ERRORS.notFound };
  }
  // While `multi_institution` is off, search and requests stay within one institution (FRN-F-001).
  if (sameUser(target.id, facts.senderId) || target.blocked || !target.sameInstitution) {
    return { kind: 'refused', code: FRIEND_ERRORS.notAllowed };
  }
  if (facts.alreadyFriends) {
    return { kind: 'already_friends' };
  }
  if (facts.incomingPending) {
    return { kind: 'accepted' };
  }
  if (facts.outgoingPending) {
    return { kind: 'already_sent' };
  }
  if (facts.sentInWindow >= FRIEND_REQUEST_LIMITS.maxSendsPerWindow) {
    return { kind: 'refused', code: FRIEND_ERRORS.tooManyToday };
  }
  if (facts.pendingOutgoingCount >= FRIEND_REQUEST_LIMITS.maxPendingOutgoing) {
    return { kind: 'refused', code: FRIEND_ERRORS.tooManyPending };
  }
  return { kind: 'sent' };
}

export type RequestAction = 'accept' | 'decline' | 'cancel';

/** Who may do what to a pending request: the recipient answers it, the sender cancels it. */
export function canActOnRequest(
  action: RequestAction,
  request: { fromUser: string; toUser: string },
  actorId: string,
): boolean {
  if (action === 'cancel') {
    return sameUser(request.fromUser, actorId);
  }
  return sameUser(request.toUser, actorId);
}

/**
 * The ordered pair stored in `friendships` (`user_a < user_b`, spec 6.5). Lower-case UUID text
 * sorts in the same order as Postgres sorts `uuid` values, byte by byte.
 */
export function friendshipPair(first: string, second: string): readonly [string, string] {
  const a = first.toLowerCase();
  const b = second.toLowerCase();
  if (a === b) {
    throw new RangeError('A friendship needs two different people.');
  }
  return a < b ? [a, b] : [b, a];
}

function sameUser(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}
