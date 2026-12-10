// FRN-F-003, FRN-F-004 and PRV-P-009: what a friend's page shows. Shared data is computed live by
// RPCs that run the same checks (no copies are stored), so turning a toggle off hides the data on
// the next read.

export interface FriendPageFacts {
  /** The page is the viewer's own. */
  isSelf: boolean;
  isFriend: boolean;
  /** Either person has blocked the other. */
  blocked: boolean;
  /** The page owner's `share_attendance_with_friends`. */
  sharesAttendance: boolean;
  /** The page owner's `share_grades_with_friends`. */
  sharesGrades: boolean;
}

export interface FriendPageSections {
  /** Name, avatar, programme and friend code. */
  profile: boolean;
  friendsList: boolean;
  attendance: boolean;
  grades: boolean;
  /** Show "Add friend": a visible student who isn't a friend yet. */
  canRequest: boolean;
}

const NOTHING: FriendPageSections = {
  profile: false,
  friendsList: false,
  attendance: false,
  grades: false,
  canRequest: false,
};

export function friendPageSections(facts: FriendPageFacts): FriendPageSections {
  if (facts.isSelf) {
    return { profile: true, friendsList: true, attendance: true, grades: true, canRequest: false };
  }
  if (facts.blocked) {
    return NOTHING;
  }
  if (!facts.isFriend) {
    return { ...NOTHING, profile: true, canRequest: true };
  }
  return {
    profile: true,
    friendsList: true,
    attendance: facts.sharesAttendance,
    grades: facts.sharesGrades,
    canRequest: false,
  };
}

/**
 * PRV-P-009: attendance sharing is on by default, so it's shown clearly, with a one-tap toggle,
 * when the person makes their first friend request: sending one with no friends and nothing
 * pending, or accepting one with no friends yet.
 */
export function showsSharingNotice(
  action: 'send' | 'accept',
  counts: { friends: number; pendingOutgoing: number },
): boolean {
  if (counts.friends > 0) {
    return false;
  }
  return action === 'accept' || counts.pendingOutgoing === 0;
}
