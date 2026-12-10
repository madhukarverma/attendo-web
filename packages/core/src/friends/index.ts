// Friends (FRN, spec 8.11): the pure rules behind search, requests and friend pages.
export {
  FRIEND_CODE_ALPHABET,
  FRIEND_CODE_LENGTH,
  isFriendCode,
  normaliseFriendCode,
} from './friend-code';
export { FRIEND_SEARCH, parseFriendSearch, type FriendSearchQuery } from './search';
export {
  FRIEND_ERRORS,
  FRIEND_REQUEST_LIMITS,
  canActOnRequest,
  decideSendRequest,
  friendshipPair,
  type FriendErrorCode,
  type RequestAction,
  type SendRequestFacts,
  type SendRequestOutcome,
} from './requests';
export {
  friendPageSections,
  showsSharingNotice,
  type FriendPageFacts,
  type FriendPageSections,
} from './sharing';
