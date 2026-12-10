import { describe, expect, test } from 'vitest';
import { friendPageSections, showsSharingNotice, type FriendPageFacts } from './sharing';

const friend: FriendPageFacts = {
  isSelf: false,
  isFriend: true,
  blocked: false,
  sharesAttendance: true,
  sharesGrades: false,
};

describe('FRN-F-003 a friend page', () => {
  test('FRN-F-003 a friend sees the profile, friends list and shared attendance', () => {
    expect(friendPageSections(friend)).toEqual({
      profile: true,
      friendsList: true,
      attendance: true,
      grades: false,
      canRequest: false,
    });
  });

  test('FRN-F-004 grades appear only when shared', () => {
    expect(friendPageSections({ ...friend, sharesGrades: true }).grades).toBe(true);
  });

  test('FRN-F-004 turning attendance sharing off hides it at once', () => {
    expect(friendPageSections({ ...friend, sharesAttendance: false }).attendance).toBe(false);
  });

  test('FRN-F-003 someone who is not a friend sees the profile and "Add friend" only', () => {
    expect(friendPageSections({ ...friend, isFriend: false, sharesGrades: true })).toEqual({
      profile: true,
      friendsList: false,
      attendance: false,
      grades: false,
      canRequest: true,
    });
  });

  test('FRN-F-005 a block either way hides everything', () => {
    expect(friendPageSections({ ...friend, blocked: true })).toEqual({
      profile: false,
      friendsList: false,
      attendance: false,
      grades: false,
      canRequest: false,
    });
  });

  test('FRN-F-003 your own page shows everything and no request button', () => {
    expect(
      friendPageSections({ ...friend, isSelf: true, sharesAttendance: false, sharesGrades: false }),
    ).toEqual({
      profile: true,
      friendsList: true,
      attendance: true,
      grades: true,
      canRequest: false,
    });
  });
});

describe('PRV-P-009 the sharing notice at the first friend request', () => {
  test('PRV-P-009 shown on the first send', () => {
    expect(showsSharingNotice('send', { friends: 0, pendingOutgoing: 0 })).toBe(true);
  });

  test('PRV-P-009 shown on the first accept, even with requests pending', () => {
    expect(showsSharingNotice('accept', { friends: 0, pendingOutgoing: 3 })).toBe(true);
  });

  test('PRV-P-009 not shown again once a request is pending', () => {
    expect(showsSharingNotice('send', { friends: 0, pendingOutgoing: 1 })).toBe(false);
  });

  test('PRV-P-009 not shown once the person has a friend', () => {
    expect(showsSharingNotice('send', { friends: 1, pendingOutgoing: 0 })).toBe(false);
    expect(showsSharingNotice('accept', { friends: 2, pendingOutgoing: 0 })).toBe(false);
  });
});
