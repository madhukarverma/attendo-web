import { describe, expect, test } from 'vitest';
import {
  FRIEND_ERRORS,
  FRIEND_REQUEST_LIMITS,
  canActOnRequest,
  decideSendRequest,
  friendshipPair,
  type SendRequestFacts,
} from './requests';

const ME = '0190f3a0-0000-7000-8000-000000000001';
const THEM = '0190f3a0-0000-7000-8000-000000000002';

function facts(overrides: Partial<SendRequestFacts> = {}): SendRequestFacts {
  return {
    senderId: ME,
    target: { id: THEM, sameInstitution: true, blocked: false },
    alreadyFriends: false,
    outgoingPending: false,
    incomingPending: false,
    pendingOutgoingCount: 0,
    sentInWindow: 0,
    ...overrides,
  };
}

describe('FRN-F-002 sending a friend request', () => {
  test('FRN-F-002 limits: 20 pending, 30 sends in 24 hours', () => {
    expect(FRIEND_REQUEST_LIMITS).toEqual({
      maxPendingOutgoing: 20,
      maxSendsPerWindow: 30,
      windowHours: 24,
    });
  });

  test('FRN-F-002 a request to a visible classmate is sent', () => {
    expect(decideSendRequest(facts())).toEqual({ kind: 'sent' });
  });

  test('FRN-F-002 sending to someone who already sent you one accepts it', () => {
    expect(decideSendRequest(facts({ incomingPending: true }))).toEqual({ kind: 'accepted' });
  });

  test('FRN-F-002 accepting an incoming request is not held back by the limits', () => {
    const outcome = decideSendRequest(
      facts({ incomingPending: true, sentInWindow: 30, pendingOutgoingCount: 20 }),
    );
    expect(outcome).toEqual({ kind: 'accepted' });
  });

  test('FRN-F-002 a repeat of a pending request changes nothing', () => {
    expect(decideSendRequest(facts({ outgoingPending: true }))).toEqual({ kind: 'already_sent' });
  });

  test('FRN-F-002 a request to a friend changes nothing', () => {
    expect(decideSendRequest(facts({ alreadyFriends: true }))).toEqual({
      kind: 'already_friends',
    });
  });

  test('FRN-F-002 the 31st send in 24 hours is refused with FRN-802', () => {
    expect(decideSendRequest(facts({ sentInWindow: 29 }))).toEqual({ kind: 'sent' });
    expect(decideSendRequest(facts({ sentInWindow: 30 }))).toEqual({
      kind: 'refused',
      code: 'FRN-802',
    });
  });

  test('FRN-F-002 a 21st pending request is refused with FRN-804', () => {
    expect(decideSendRequest(facts({ pendingOutgoingCount: 19 }))).toEqual({ kind: 'sent' });
    expect(decideSendRequest(facts({ pendingOutgoingCount: 20 }))).toEqual({
      kind: 'refused',
      code: 'FRN-804',
    });
  });

  test('FRN-F-002 the daily limit is reported before the pending limit', () => {
    const outcome = decideSendRequest(facts({ sentInWindow: 30, pendingOutgoingCount: 20 }));
    expect(outcome).toEqual({ kind: 'refused', code: FRIEND_ERRORS.tooManyToday });
  });

  test('FRN-F-001 an unknown or hidden student is refused with FRN-801', () => {
    expect(decideSendRequest(facts({ target: null }))).toEqual({
      kind: 'refused',
      code: 'FRN-801',
    });
  });

  test('FRN-F-001 a hidden student is refused before any limit can hint at them', () => {
    const outcome = decideSendRequest(facts({ target: null, sentInWindow: 30 }));
    expect(outcome).toEqual({ kind: 'refused', code: 'FRN-801' });
  });

  test('FRN-F-005 a block either way is refused with FRN-803', () => {
    const blocked = { id: THEM, sameInstitution: true, blocked: true };
    expect(decideSendRequest(facts({ target: blocked }))).toEqual({
      kind: 'refused',
      code: 'FRN-803',
    });
  });

  test('FRN-F-005 a block wins over an incoming request', () => {
    const blocked = { id: THEM, sameInstitution: true, blocked: true };
    expect(decideSendRequest(facts({ target: blocked, incomingPending: true }))).toEqual({
      kind: 'refused',
      code: 'FRN-803',
    });
  });

  test('FRN-F-001 a student of another institution is refused with FRN-803', () => {
    const other = { id: THEM, sameInstitution: false, blocked: false };
    expect(decideSendRequest(facts({ target: other }))).toEqual({
      kind: 'refused',
      code: 'FRN-803',
    });
  });

  test('FRN-F-002 a request to yourself is refused with FRN-803, whatever the case', () => {
    const self = { id: ME.toUpperCase(), sameInstitution: true, blocked: false };
    expect(decideSendRequest(facts({ target: self }))).toEqual({
      kind: 'refused',
      code: 'FRN-803',
    });
  });
});

describe('FRN-F-002 answering a request', () => {
  const request = { fromUser: ME, toUser: THEM };

  test('FRN-F-002 only the recipient accepts or declines', () => {
    expect(canActOnRequest('accept', request, THEM)).toBe(true);
    expect(canActOnRequest('decline', request, THEM)).toBe(true);
    expect(canActOnRequest('accept', request, ME)).toBe(false);
    expect(canActOnRequest('decline', request, ME)).toBe(false);
  });

  test('FRN-F-002 only the sender cancels', () => {
    expect(canActOnRequest('cancel', request, ME)).toBe(true);
    expect(canActOnRequest('cancel', request, THEM)).toBe(false);
  });

  test('SEC-S-023 a third person can do nothing to the request', () => {
    const stranger = '0190f3a0-0000-7000-8000-000000000003';
    for (const action of ['accept', 'decline', 'cancel'] as const) {
      expect(canActOnRequest(action, request, stranger)).toBe(false);
    }
  });
});

describe('6.5 friendship pairs', () => {
  test('6.5 the pair is stored lowest first, whichever order it comes in', () => {
    expect(friendshipPair(THEM, ME)).toEqual([ME, THEM]);
    expect(friendshipPair(ME, THEM)).toEqual([ME, THEM]);
  });

  test('6.5 the pair is lower-cased, matching Postgres uuid text', () => {
    expect(friendshipPair(THEM.toUpperCase(), ME)).toEqual([ME, THEM]);
  });

  test('6.5 text order matches uuid byte order across digits and letters', () => {
    const digit = '9fffffff-0000-4000-8000-000000000000';
    const letter = 'a0000000-0000-4000-8000-000000000000';
    expect(friendshipPair(letter, digit)).toEqual([digit, letter]);
  });

  test('6.5 a person cannot be their own friend', () => {
    expect(() => friendshipPair(ME, ME.toUpperCase())).toThrow(RangeError);
  });
});
